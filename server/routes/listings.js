const crypto = require("node:crypto");
const express = require("express");
const { db, mapListing } = require("../database");
const { optionalAuth, requireRole } = require("../auth");

const router = express.Router();
const listingTypes = ["Studio", "Chambre", "Colocation"];

router.get("/", optionalAuth, (req, res) => {
  const filters = [];
  const values = [];
  if (req.query.mine === "true") {
    if (!req.user) {
      res.status(401).json({ message: "Connectez-vous pour consulter vos annonces." });
      return;
    }
    filters.push("ownerUserId = ?");
    values.push(req.user.id);
  } else {
    filters.push("status = 'approved'");
  }

  if (req.query.city !== undefined) {
    if (typeof req.query.city !== "string" || req.query.city.length > 100) {
      res.status(400).json({ message: "La ville doit être un texte de 100 caractères maximum." });
      return;
    }
    filters.push("city LIKE ?");
    values.push(`%${req.query.city.replace(/[\\%_]/g, "\\$&")}%`);
  }
  if (req.query.type && req.query.type !== "Tous") {
    if (!listingTypes.includes(req.query.type)) {
      res.status(400).json({ message: "Le type de logement n’est pas valide." });
      return;
    }
    filters.push("type = ?");
    values.push(req.query.type);
  }
  if (req.query.maxRent !== undefined) {
    const maxRent = Number(req.query.maxRent);
    if (!Number.isFinite(maxRent) || maxRent < 0) {
      res.status(400).json({ message: "Le budget maximum doit être un nombre positif." });
      return;
    }
    filters.push("rent <= ?");
    values.push(maxRent);
  }
  if (req.query.minCapacity !== undefined) {
    const minCapacity = Number(req.query.minCapacity);
    if (!Number.isInteger(minCapacity) || minCapacity < 1) {
      res.status(400).json({ message: "La capacité minimale doit être un entier positif." });
      return;
    }
    filters.push("capacity >= ?");
    values.push(minCapacity);
  }

  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const rows = db.prepare(`SELECT * FROM listings ${where} ORDER BY createdAt DESC LIMIT 100`).all(...values);
  res.json(rows.map(mapListing));
});

router.post("/", requireRole("owner"), (req, res) => {
  const body = req.body || {};
  const requiredText = ["title", "neighborhood", "city", "availableFrom"];
  if (requiredText.some((key) => typeof body[key] !== "string" || !body[key].trim())) {
    res.status(400).json({ message: "Le titre, la ville, le quartier et la disponibilité sont obligatoires." });
    return;
  }
  if (!listingTypes.includes(body.type)) {
    res.status(400).json({ message: "Le type de logement n’est pas valide." });
    return;
  }
  if (![body.rent, body.charges ?? 0, body.surface, body.capacity].every(Number.isFinite)
    || body.rent < 0 || (body.charges ?? 0) < 0 || body.surface <= 0 || body.capacity < 1) {
    res.status(400).json({ message: "Le loyer, les charges, la surface ou la capacité ne sont pas valides." });
    return;
  }
  if (typeof body.image !== "string" || !body.image.trim()) {
    res.status(400).json({ message: "Importez une photo pour publier le logement." });
    return;
  }
  const latitude = body.latitude === undefined || body.latitude === null || body.latitude === "" ? null : Number(body.latitude);
  const longitude = body.longitude === undefined || body.longitude === null || body.longitude === "" ? null : Number(body.longitude);
  if ((latitude === null) !== (longitude === null)
    || (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90))
    || (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))) {
    res.status(400).json({ message: "Les coordonnées doivent être valides et renseignées ensemble." });
    return;
  }

  const listing = {
    id: crypto.randomUUID(),
    title: body.title.trim(),
    neighborhood: body.neighborhood.trim(),
    city: body.city.trim(),
    rent: Math.round(body.rent),
    charges: Math.round(body.charges || 0),
    surface: Math.round(body.surface),
    capacity: Math.round(body.capacity),
    type: body.type,
    image: body.image,
    images: JSON.stringify(Array.isArray(body.images) ? body.images : [body.image]),
    availableFrom: body.availableFrom.trim(),
    furnished: body.furnished === false ? 0 : 1,
    amenities: JSON.stringify(Array.isArray(body.amenities) ? body.amenities : []),
    description: typeof body.description === "string" ? body.description.trim() : "",
    transit: JSON.stringify(Array.isArray(body.transit) ? body.transit : []),
    nearby: JSON.stringify(Array.isArray(body.nearby) ? body.nearby : []),
    owner: JSON.stringify({
      name: req.user.name,
      initials: req.user.name.slice(0, 1).toUpperCase()
    }),
    latitude,
    longitude,
    ownerUserId: req.user.id,
    status: "pending",
    rating: 5,
    verified: 0,
    tag: null
  };

  db.prepare(`
    INSERT INTO listings (
      id, title, neighborhood, city, rent, charges, surface, capacity, type, image, images,
      availableFrom, furnished, amenities, description, transit, nearby, owner,
      latitude, longitude, ownerUserId, status, rating, verified, tag
    ) VALUES (
      @id, @title, @neighborhood, @city, @rent, @charges, @surface, @capacity, @type, @image, @images,
      @availableFrom, @furnished, @amenities, @description, @transit, @nearby, @owner,
      @latitude, @longitude, @ownerUserId, @status, @rating, @verified, @tag
    )
  `).run(listing);

  res.status(201).json(mapListing(db.prepare("SELECT * FROM listings WHERE id = ?").get(listing.id)));
});

module.exports = router;
