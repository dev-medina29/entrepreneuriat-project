const fs = require("node:fs");
const path = require("node:path");
const Database = require("better-sqlite3");

const dataDirectory = path.join(__dirname, "data");
fs.mkdirSync(dataDirectory, { recursive: true });

const db = new Database(path.join(dataDirectory, "toit-et-moi.sqlite"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    passwordHash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('student', 'owner', 'admin')),
    createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS sessions (
    tokenHash TEXT PRIMARY KEY,
    userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expiresAt TEXT NOT NULL,
    createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS listings (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    neighborhood TEXT NOT NULL,
    city TEXT NOT NULL,
    rent INTEGER NOT NULL CHECK (rent >= 0),
    charges INTEGER NOT NULL DEFAULT 0 CHECK (charges >= 0),
    surface INTEGER NOT NULL CHECK (surface > 0),
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    type TEXT NOT NULL CHECK (type IN ('Studio', 'Chambre', 'Colocation')),
    image TEXT NOT NULL,
    images TEXT NOT NULL DEFAULT '[]',
    availableFrom TEXT NOT NULL,
    furnished INTEGER NOT NULL DEFAULT 1,
    amenities TEXT NOT NULL DEFAULT '[]',
    description TEXT NOT NULL DEFAULT '',
    transit TEXT NOT NULL DEFAULT '[]',
    nearby TEXT NOT NULL DEFAULT '[]',
    owner TEXT NOT NULL,
    latitude REAL,
    longitude REAL,
    ownerUserId TEXT REFERENCES users(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected')),
    rating REAL NOT NULL DEFAULT 5,
    verified INTEGER NOT NULL DEFAULT 0,
    tag TEXT,
    createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL,
    city TEXT NOT NULL,
    maxRent INTEGER NOT NULL CHECK (maxRent >= 0),
    type TEXT NOT NULL DEFAULT 'Tous',
    createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    listingId TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    userId TEXT REFERENCES users(id) ON DELETE SET NULL,
    recipientUserId TEXT REFERENCES users(id) ON DELETE SET NULL,
    sender TEXT NOT NULL CHECK (sender IN ('Étudiant', 'Propriétaire')),
    text TEXT NOT NULL CHECK (length(text) BETWEEN 1 AND 1000),
    createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    listingId TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
    userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed')),
    createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (listingId, userId, status)
  );
`);

function ensureColumn(table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((entry) => entry.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn("listings", "latitude", "REAL");
ensureColumn("listings", "longitude", "REAL");
ensureColumn("listings", "ownerUserId", "TEXT REFERENCES users(id) ON DELETE SET NULL");
ensureColumn("listings", "status", "TEXT NOT NULL DEFAULT 'approved'");
ensureColumn("messages", "userId", "TEXT REFERENCES users(id) ON DELETE SET NULL");
ensureColumn("messages", "recipientUserId", "TEXT REFERENCES users(id) ON DELETE SET NULL");

const count = db.prepare("SELECT COUNT(*) AS count FROM listings").get().count;
if (count === 0) {
  const seedListings = [
    {
      id: "casa-maarif",
      title: "Chambre lumineuse près des universités",
      neighborhood: "Maârif",
      city: "Casablanca",
      rent: 2800,
      charges: 250,
      surface: 16,
      capacity: 1,
      type: "Chambre",
      image: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1000&q=85",
      images: ["https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1000&q=85"],
      latitude: 33.5899,
      longitude: -7.6114,
      availableFrom: "1er septembre",
      furnished: true,
      amenities: ["Wi-Fi", "Meublé", "Lumineux"],
      description: "Chambre meublée et calme dans un appartement partagé, à proximité des écoles et de toutes les commodités du Maârif.",
      transit: ["Tramway · 5 min", "Bus · 3 min"],
      nearby: ["Marché du Maârif · 6 min", "Épicerie · 2 min", "Faculté · 10 min"],
      owner: { name: "Salma", initials: "S" },
      rating: 4.9,
      verified: true,
      tag: "Coup de cœur"
    },
    {
      id: "rabat-agdal",
      title: "Studio calme au cœur de l’Agdal",
      neighborhood: "Agdal",
      city: "Rabat",
      rent: 4200,
      charges: 300,
      surface: 27,
      capacity: 1,
      type: "Studio",
      image: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=85",
      images: ["https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=85"],
      latitude: 34.0053,
      longitude: -6.8498,
      availableFrom: "Disponible maintenant",
      furnished: true,
      amenities: ["Balcon", "Meublé", "Cuisine équipée"],
      description: "Studio bien agencé dans une rue agréable de l’Agdal, proche du tramway, des commerces et des campus.",
      transit: ["Tramway · 4 min", "Gare Rabat-Agdal · 8 min"],
      nearby: ["Marjane Market · 3 min", "Souk de l’Agdal · 7 min", "Université · 10 min"],
      owner: { name: "Youssef", initials: "Y" },
      rating: 5,
      verified: true
    },
    {
      id: "marrakech-gueliz",
      title: "Colocation conviviale à Guéliz",
      neighborhood: "Guéliz",
      city: "Marrakech",
      rent: 2300,
      charges: 200,
      surface: 14,
      capacity: 3,
      type: "Colocation",
      image: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1000&q=85",
      images: ["https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1000&q=85"],
      latitude: 31.6342,
      longitude: -8.0089,
      availableFrom: "15 août",
      furnished: true,
      amenities: ["Colocataires étudiants", "Terrasse", "Meublé"],
      description: "Chambre disponible dans une colocation étudiante avec grand salon, terrasse et espaces communs équipés.",
      transit: ["Bus · 4 min", "Gare · 12 min"],
      nearby: ["Marché central · 6 min", "Carrefour Market · 5 min", "Écoles · 10 min"],
      owner: { name: "Imane", initials: "I" },
      rating: 4.8,
      verified: true
    },
    {
      id: "fes-atlas",
      title: "Chambre meublée proche du campus",
      neighborhood: "Route d’Imouzzer",
      city: "Fès",
      rent: 1800,
      charges: 150,
      surface: 13,
      capacity: 1,
      type: "Chambre",
      image: "https://images.unsplash.com/photo-1615874694520-474822394e73?auto=format&fit=crop&w=1000&q=85",
      images: ["https://images.unsplash.com/photo-1615874694520-474822394e73?auto=format&fit=crop&w=1000&q=85"],
      latitude: 34.0331,
      longitude: -5.0003,
      availableFrom: "1er septembre",
      furnished: true,
      amenities: ["Meublé", "Wi-Fi", "Rangements"],
      description: "Chambre meublée dans une maison partagée, à quelques minutes des facultés, du marché et des lignes de bus.",
      transit: ["Bus · 3 min", "Taxi collectif · 5 min"],
      nearby: ["Souk · 5 min", "Épicerie · 2 min", "Campus · 9 min"],
      owner: { name: "Omar", initials: "O" },
      rating: 4.7,
      verified: true
    }
  ];

  const insert = db.prepare(`
    INSERT INTO listings (
      id, title, neighborhood, city, rent, charges, surface, capacity, type, image, images,
      availableFrom, furnished, amenities, description, transit, nearby, owner,
      latitude, longitude, status, rating, verified, tag
    ) VALUES (
      @id, @title, @neighborhood, @city, @rent, @charges, @surface, @capacity, @type, @image, @images,
      @availableFrom, @furnished, @amenities, @description, @transit, @nearby, @owner,
      @latitude, @longitude, 'approved', @rating, @verified, @tag
    )
  `);
  const seedTransaction = db.transaction((rows) => {
    for (const listing of rows) {
      insert.run({
        ...listing,
        images: JSON.stringify(listing.images),
        furnished: Number(listing.furnished),
        amenities: JSON.stringify(listing.amenities),
        transit: JSON.stringify(listing.transit),
        nearby: JSON.stringify(listing.nearby),
        owner: JSON.stringify(listing.owner),
        verified: Number(listing.verified),
        tag: listing.tag || null
      });
    }
  });
  seedTransaction(seedListings);
}

function mapListing(row) {
  if (!row) return row;
  return {
    ...row,
    images: JSON.parse(row.images),
    furnished: Boolean(row.furnished),
    amenities: JSON.parse(row.amenities),
    transit: JSON.parse(row.transit),
    nearby: JSON.parse(row.nearby),
    owner: JSON.parse(row.owner),
    verified: Boolean(row.verified)
  };
}

module.exports = { db, mapListing };
