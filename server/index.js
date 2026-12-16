const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const { db } = require("./database");
const listingsRouter = require("./routes/listings");
const alertsRouter = require("./routes/alerts");
const uploadsRouter = require("./routes/uploads");
const chatsRouter = require("./routes/chats");
const authRouter = require("./routes/auth");
const reportsRouter = require("./routes/reports");
const adminRouter = require("./routes/admin");

const app = express();
const port = process.env.PORT || 5000;
const clientDirectory = path.join(__dirname, "..", "client", "dist");
const clientIndex = path.join(clientDirectory, "index.html");

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use("/api/listings", listingsRouter);
app.use("/api/alerts", alertsRouter);
app.use("/api/uploads", uploadsRouter);
app.use("/api/chats", chatsRouter);
app.use("/api/auth", authRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/admin", adminRouter);
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", database: "SQLite", databaseFile: "server/data/toit-et-moi.sqlite" });
});

if (process.env.NODE_ENV === "production" && fs.existsSync(clientDirectory)) {
  app.use(express.static(clientDirectory, { index: false, maxAge: "1h" }));
}

app.get("/", (req, res) => {
  if (process.env.NODE_ENV === "production") {
    if (!fs.existsSync(clientIndex)) {
      res.status(503).send("Le site web n’est pas encore compilé. Lancez npm run build.");
      return;
    }
    res.sendFile(clientIndex);
    return;
  }
  const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
  res.redirect(302, `${clientUrl}${req.originalUrl}`);
});

app.get("*", (req, res) => {
  if (req.path.startsWith("/api/")) {
    res.status(404).json({ message: "Route API introuvable." });
    return;
  }
  if (process.env.NODE_ENV === "production" && fs.existsSync(clientIndex)) {
    res.sendFile(clientIndex);
    return;
  }
  const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
  res.redirect(302, `${clientUrl}${req.originalUrl}`);
});

app.use((error, _req, res, _next) => {
  console.error(error);
  const status = error.status
    || (error.code === "SQLITE_CONSTRAINT_CHECK" || error.code === "SQLITE_CONSTRAINT_NOTNULL" ? 400 : 500);
  res.status(status).json({ message: error.message || "Une erreur est survenue." });
});

const server = app.listen(port, () => console.log(`API disponible sur http://localhost:${port}`));

function closeDatabase() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on("SIGINT", closeDatabase);
process.on("SIGTERM", closeDatabase);
