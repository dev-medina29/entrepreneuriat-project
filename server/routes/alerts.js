const express = require("express");
const { db } = require("../database");

const router = express.Router();

router.post("/", (req, res) => {
  const { email, city, maxRent, type = "Tous" } = req.body;
  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    res.status(400).json({ message: "Saisissez une adresse e-mail valide." });
    return;
  }
  if (typeof city !== "string" || !city.trim()) {
    res.status(400).json({ message: "Saisissez une ville pour votre alerte." });
    return;
  }
  if (!Number.isFinite(maxRent) || maxRent < 0) {
    res.status(400).json({ message: "Le budget maximum doit être un nombre positif." });
    return;
  }
  if (type !== "Tous" && !["Studio", "Chambre", "Colocation"].includes(type)) {
    res.status(400).json({ message: "Le type de logement n’est pas valide." });
    return;
  }
  const result = db.prepare(`
    INSERT INTO alerts (email, city, maxRent, type) VALUES (?, ?, ?, ?)
  `).run(email.trim().toLowerCase(), city.trim(), Math.round(maxRent), type);
  res.status(201).json({ id: result.lastInsertRowid, email: email.trim().toLowerCase(), city: city.trim(), maxRent, type });
});

module.exports = router;
