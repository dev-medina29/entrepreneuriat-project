const crypto = require("node:crypto");
const { db } = require("./database");

const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1000;

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function readSessionToken(req) {
  const cookies = req.headers.cookie || "";
  const entry = cookies.split(";").map((value) => value.trim()).find((value) => value.startsWith("sid="));
  return entry ? entry.slice(4) : null;
}

function optionalAuth(req, _res, next) {
  try {
    const token = readSessionToken(req);
    if (token) {
      const session = db.prepare(`
        SELECT users.id, users.name, users.email, users.role, sessions.expiresAt
        FROM sessions JOIN users ON users.id = sessions.userId
        WHERE sessions.tokenHash = ?
      `).get(hashToken(token));
      if (session && new Date(session.expiresAt).getTime() > Date.now()) {
        req.user = { id: session.id, name: session.name, email: session.email, role: session.role };
      } else if (session) {
        db.prepare("DELETE FROM sessions WHERE tokenHash = ?").run(hashToken(token));
      }
    }
    next();
  } catch (error) {
    next(error);
  }
}

function requireAuth(req, res, next) {
  optionalAuth(req, res, (error) => {
    if (error) {
      next(error);
      return;
    }
    if (!req.user) {
      res.status(401).json({ message: "Connectez-vous pour continuer." });
      return;
    }
    next();
  });
}

function requireRole(...roles) {
  return (req, res, next) => {
    requireAuth(req, res, (error) => {
      if (error) {
        next(error);
        return;
      }
      if (!roles.includes(req.user.role)) {
        res.status(403).json({ message: "Vous n’avez pas l’autorisation d’effectuer cette action." });
        return;
      }
      next();
    });
  };
}

function startSession(user, res) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + sessionLifetimeMs).toISOString();
  db.prepare("INSERT INTO sessions (tokenHash, userId, expiresAt) VALUES (?, ?, ?)")
    .run(hashToken(token), user.id, expiresAt);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `sid=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800${secure}`);
}

function endSession(req, res) {
  const token = readSessionToken(req);
  if (token) db.prepare("DELETE FROM sessions WHERE tokenHash = ?").run(hashToken(token));
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`);
}

module.exports = { endSession, hashToken, optionalAuth, requireAuth, requireRole, startSession };
