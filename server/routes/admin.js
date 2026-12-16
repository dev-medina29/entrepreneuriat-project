const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const { db, mapListing } = require("../database");
const { requireRole } = require("../auth");

const router = express.Router();
const listingStatuses = ["pending", "approved", "rejected"];
const reportStatuses = ["open", "reviewed", "dismissed"];

router.use(requireRole("admin"));

router.get("/listings", (req, res) => {
  const status = req.query.status || "pending";
  if (status !== "all" && !listingStatuses.includes(status)) {
    res.status(400).json({ message: "Filtre de modération invalide." });
    return;
  }
  const rows = status === "all"
    ? db.prepare("SELECT * FROM listings ORDER BY createdAt DESC LIMIT 200").all()
    : db.prepare("SELECT * FROM listings WHERE status = ? ORDER BY createdAt DESC LIMIT 200").all(status);
  res.json(rows.map(mapListing));
});

router.patch("/listings/:id", (req, res) => {
  const { status } = req.body || {};
  if (!listingStatuses.includes(status)) {
    res.status(400).json({ message: "Statut de publication invalide." });
    return;
  }
  const result = db.prepare("UPDATE listings SET status = ?, verified = ? WHERE id = ?")
    .run(status, Number(status === "approved"), req.params.id);
  if (!result.changes) {
    res.status(404).json({ message: "Cette annonce n’existe pas." });
    return;
  }
  res.json(mapListing(db.prepare("SELECT * FROM listings WHERE id = ?").get(req.params.id)));
});

router.delete("/listings/:id", (req, res) => {
  const listing = db.prepare("SELECT image, images FROM listings WHERE id = ?").get(req.params.id);
  if (!listing) {
    res.status(404).json({ message: "Cette annonce n’existe pas." });
    return;
  }
  db.prepare("DELETE FROM listings WHERE id = ?").run(req.params.id);
  const images = new Set([listing.image, ...JSON.parse(listing.images)]);
  for (const image of images) {
    if (typeof image !== "string" || !image.startsWith("/uploads/")) continue;
    const filePath = path.join(__dirname, "..", "uploads", path.basename(image));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
  res.json({ message: "Annonce supprimée." });
});

router.get("/reports", (req, res) => {
  const status = req.query.status || "open";
  if (status !== "all" && !reportStatuses.includes(status)) {
    res.status(400).json({ message: "Filtre de signalement invalide." });
    return;
  }
  const rows = status === "all"
    ? db.prepare(`
      SELECT reports.*, listings.title AS listingTitle, listings.city, users.name AS reporter
      FROM reports JOIN listings ON listings.id = reports.listingId
      JOIN users ON users.id = reports.userId ORDER BY reports.createdAt DESC LIMIT 200
    `).all()
    : db.prepare(`
      SELECT reports.*, listings.title AS listingTitle, listings.city, users.name AS reporter
      FROM reports JOIN listings ON listings.id = reports.listingId
      JOIN users ON users.id = reports.userId
      WHERE reports.status = ? ORDER BY reports.createdAt DESC LIMIT 200
    `).all(status);
  res.json(rows);
});

router.patch("/reports/:id", (req, res) => {
  const { status } = req.body || {};
  if (!reportStatuses.includes(status)) {
    res.status(400).json({ message: "Statut de signalement invalide." });
    return;
  }
  const result = db.prepare("UPDATE reports SET status = ? WHERE id = ?").run(status, req.params.id);
  if (!result.changes) {
    res.status(404).json({ message: "Ce signalement n’existe pas." });
    return;
  }
  res.json(db.prepare("SELECT * FROM reports WHERE id = ?").get(req.params.id));
});

module.exports = router;
