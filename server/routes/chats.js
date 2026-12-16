const express = require("express");
const { db } = require("../database");
const { requireAuth } = require("../auth");

const router = express.Router();

router.get("/inbox", requireAuth, (req, res) => {
  if (!["student", "owner"].includes(req.user.role)) {
    res.status(403).json({ message: "La messagerie est réservée aux étudiants et aux propriétaires." });
    return;
  }
  const conversations = req.user.role === "owner"
    ? db.prepare(`
      SELECT DISTINCT listings.id AS listingId, listings.title AS listingTitle,
        listings.city, messages.userId AS partnerId, users.name AS partnerName
      FROM messages
      JOIN listings ON listings.id = messages.listingId
      JOIN users ON users.id = messages.userId
      WHERE listings.ownerUserId = ? AND messages.recipientUserId = ? AND messages.userId != ?
      ORDER BY messages.id DESC LIMIT 100
    `).all(req.user.id, req.user.id, req.user.id)
    : db.prepare(`
      SELECT DISTINCT listings.id AS listingId, listings.title AS listingTitle,
        listings.city, listings.ownerUserId AS partnerId, users.name AS partnerName
      FROM messages
      JOIN listings ON listings.id = messages.listingId
      LEFT JOIN users ON users.id = listings.ownerUserId
      WHERE messages.userId = ?
      ORDER BY messages.id DESC LIMIT 100
    `).all(req.user.id);

  const getLastMessage = db.prepare(`
    SELECT text AS lastMessage, createdAt
    FROM messages
    WHERE listingId = ? AND (
      (userId = ? AND recipientUserId = ?)
      OR (userId = ? AND recipientUserId = ?)
    )
    ORDER BY id DESC LIMIT 1
  `);
  const unique = new Map();
  for (const conversation of conversations) {
    const key = `${conversation.listingId}:${conversation.partnerId || "unassigned"}`;
    if (!unique.has(key)) {
      const lastMessage = conversation.partnerId
        ? getLastMessage.get(conversation.listingId, req.user.id, conversation.partnerId, conversation.partnerId, req.user.id)
        : db.prepare(`
          SELECT text AS lastMessage, createdAt FROM messages
          WHERE listingId = ? AND userId = ? ORDER BY id DESC LIMIT 1
        `).get(conversation.listingId, req.user.id);
      unique.set(key, { ...conversation, ...lastMessage });
    }
  }
  res.json([...unique.values()]);
});

router.get("/:listingId/messages", requireAuth, (req, res) => {
  const listing = db.prepare("SELECT id, ownerUserId, status FROM listings WHERE id = ?").get(req.params.listingId);
  if (!listing || (req.user.role === "student" && listing.status !== "approved")) {
    res.status(404).json({ message: "Cette annonce n’existe pas." });
    return;
  }
  if (!["student", "owner"].includes(req.user.role)
    || (req.user.role === "owner" && listing.ownerUserId !== req.user.id)) {
    res.status(403).json({ message: "Vous n’avez pas accès à cette conversation." });
    return;
  }

  let rows;
  if (req.user.role === "owner" && req.query.partnerId) {
    rows = db.prepare(`
      SELECT messages.id, messages.listingId, messages.sender, messages.text,
        messages.createdAt, messages.userId, users.name AS senderName
      FROM messages LEFT JOIN users ON users.id = messages.userId
      WHERE messages.listingId = ? AND (
        (messages.userId = ? AND messages.recipientUserId = ?)
        OR (messages.userId = ? AND messages.recipientUserId = ?)
      )
      ORDER BY messages.id ASC LIMIT 200
    `).all(listing.id, req.query.partnerId, req.user.id, req.user.id, req.query.partnerId);
  } else {
    rows = db.prepare(`
      SELECT messages.id, messages.listingId, messages.sender, messages.text,
        messages.createdAt, messages.userId, users.name AS senderName
      FROM messages LEFT JOIN users ON users.id = messages.userId
      WHERE messages.listingId = ? AND (messages.userId = ? OR messages.recipientUserId = ?)
      ORDER BY messages.id ASC LIMIT 200
    `).all(listing.id, req.user.id, req.user.id);
  }
  res.json(rows);
});

router.post("/:listingId/messages", requireAuth, (req, res) => {
  const listing = db.prepare("SELECT id, ownerUserId, status FROM listings WHERE id = ?").get(req.params.listingId);
  if (!listing || (req.user.role === "student" && listing.status !== "approved")) {
    res.status(404).json({ message: "Cette annonce n’existe pas." });
    return;
  }
  if (!["student", "owner"].includes(req.user.role)) {
    res.status(403).json({ message: "La messagerie est réservée aux étudiants et aux propriétaires." });
    return;
  }

  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!text || text.length > 1000) {
    res.status(400).json({ message: "Le message doit contenir entre 1 et 1 000 caractères." });
    return;
  }

  const sender = req.user.role === "owner" ? "Propriétaire" : "Étudiant";
  let recipientUserId = listing.ownerUserId;
  if (req.user.role === "student" && !listing.ownerUserId) {
    res.status(409).json({ message: "Cette annonce de démonstration n’est pas encore liée à un compte propriétaire." });
    return;
  }
  if (req.user.role === "owner") {
    recipientUserId = typeof req.body.partnerId === "string" ? req.body.partnerId : "";
    if (listing.ownerUserId !== req.user.id || !db.prepare(`
      SELECT 1 FROM messages
      WHERE listingId = ? AND userId = ? AND recipientUserId = ?
      LIMIT 1
    `).get(listing.id, recipientUserId, req.user.id)) {
      res.status(403).json({ message: "Choisissez un étudiant ayant déjà contacté votre annonce." });
      return;
    }
  } else if (listing.ownerUserId === req.user.id) {
    res.status(400).json({ message: "Vous ne pouvez pas contacter votre propre annonce." });
    return;
  }

  const result = db.prepare(`
    INSERT INTO messages (listingId, userId, recipientUserId, sender, text)
    VALUES (?, ?, ?, ?, ?)
  `).run(listing.id, req.user.id, recipientUserId, sender, text);
  const message = db.prepare(`
    SELECT messages.id, messages.listingId, messages.sender, messages.text,
      messages.createdAt, messages.userId, users.name AS senderName
    FROM messages JOIN users ON users.id = messages.userId
    WHERE messages.id = ?
  `).get(result.lastInsertRowid);
  res.status(201).json(message);
});

module.exports = router;
