const express = require("express");
const { db } = require("../database");
const { requireAuth } = require("../auth");

const router = express.Router();
const reasons = ["Annonce trompeuse", "Prix incorrect", "Logement indisponible", "Contenu inapproprié", "Autre"];

router.post("/", requireAuth, (req, res) => {
  const { listingId, reason, details = "" } = req.body || {};
  if (typeof listingId !== "string" || !db.prepare("SELECT 1 FROM listings WHERE id = ? AND status = 'approved'").get(listingId)) {
    res.status(404).json({ message: "Cette annonce n’est pas disponible." });
    return;
  }
  if (!reasons.includes(reason) || typeof details !== "string" || details.length > 1000) {
    res.status(400).json({ message: "Choisissez un motif valide et limitez les détails à 1 000 caractères." });
    return;
  }
  try {
    const result = db.prepare(`
      INSERT INTO reports (listingId, userId, reason, details) VALUES (?, ?, ?, ?)
    `).run(listingId, req.user.id, reason, details.trim());
    res.status(201).json(db.prepare("SELECT * FROM reports WHERE id = ?").get(result.lastInsertRowid));
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      res.status(409).json({ message: "Vous avez déjà signalé cette annonce." });
      return;
    }
    throw error;
  }
});

module.exports = router;
