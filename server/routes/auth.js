const crypto = require("node:crypto");
const express = require("express");
const bcrypt = require("bcryptjs");
const { db } = require("../database");
const { endSession, optionalAuth, requireAuth, startSession } = require("../auth");

const router = express.Router();
const loginAttempts = new Map();
const registrationAttempts = new Map();
const loginWindowMs = 15 * 60 * 1000;
const publicUserFields = "id, name, email, role";

router.get("/me", optionalAuth, (req, res) => {
  res.json({ user: req.user || null });
});

router.post("/register", (req, res, next) => limitAttempts(registrationAttempts, 5, req, res, next), async (req, res, next) => {
  try {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const role = req.body.role;

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ message: "Le nom doit contenir entre 2 et 80 caractères." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      res.status(400).json({ message: "Saisissez une adresse e-mail valide." });
      return;
    }
    if (password.length < 12 || password.length > 128) {
      res.status(400).json({ message: "Le mot de passe doit contenir entre 12 et 128 caractères." });
      return;
    }
    if (!["student", "owner"].includes(role)) {
      res.status(400).json({ message: "Choisissez un rôle étudiant ou propriétaire." });
      return;
    }
    if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) {
      res.status(409).json({ message: "Un compte utilise déjà cette adresse e-mail." });
      return;
    }

    const user = { id: crypto.randomUUID(), name, email, passwordHash: await bcrypt.hash(password, 12), role };
    db.prepare("INSERT INTO users (id, name, email, passwordHash, role) VALUES (@id, @name, @email, @passwordHash, @role)").run(user);
    const publicUser = db.prepare(`SELECT ${publicUserFields} FROM users WHERE id = ?`).get(user.id);
    startSession(publicUser, res);
    res.status(201).json({ user: publicUser });
  } catch (error) {
    next(error);
  }
});

router.post("/login", (req, res, next) => limitAttempts(loginAttempts, 10, req, res, next), async (req, res, next) => {
  try {
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
    const validPassword = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!validPassword) {
      res.status(401).json({ message: "Adresse e-mail ou mot de passe incorrect." });
      return;
    }
    const publicUser = db.prepare(`SELECT ${publicUserFields} FROM users WHERE id = ?`).get(user.id);
    startSession(publicUser, res);
    loginAttempts.delete(req.ip);
    res.json({ user: publicUser });
  } catch (error) {
    next(error);
  }
});

router.post("/logout", (req, res) => {
  endSession(req, res);
  res.json({ message: "Vous êtes déconnecté(e)." });
});

router.post("/admin-setup", requireAuth, (req, res) => {
  const setupKey = typeof req.body.setupKey === "string" ? req.body.setupKey : "";
  const expectedKey = process.env.ADMIN_SETUP_KEY || "";
  const hasAdmin = Boolean(db.prepare("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1").get());
  if (!expectedKey) {
    res.status(503).json({ message: "Configurez ADMIN_SETUP_KEY côté serveur avant d’activer l’administration." });
    return;
  }
  const supplied = Buffer.from(setupKey);
  const expected = Buffer.from(expectedKey);
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
    res.status(403).json({ message: "La clé de configuration est incorrecte." });
    return;
  }
  if (hasAdmin) {
    res.status(409).json({ message: "Un compte administrateur est déjà configuré." });
    return;
  }
  db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(req.user.id);
  res.json({ user: { ...req.user, role: "admin" } });
});

function limitAttempts(attempts, maxAttempts, req, res, next) {
  const key = req.ip;
  const now = Date.now();
  const attempt = attempts.get(key);
  if (attempt && attempt.expiresAt > now && attempt.count >= maxAttempts) {
    res.status(429).json({ message: "Trop de tentatives. Réessayez dans quelques minutes." });
    return;
  }
  if (!attempt || attempt.expiresAt <= now) {
    attempts.set(key, { count: 1, expiresAt: now + loginWindowMs });
  } else {
    attempt.count += 1;
  }
  if (attempts.size > 2000) {
    for (const [ip, entry] of attempts) {
      if (entry.expiresAt <= now) attempts.delete(ip);
    }
  }
  next();
}

module.exports = router;
