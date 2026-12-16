const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const multer = require("multer");
const { requireRole } = require("../auth");

const router = express.Router();
const uploadDirectory = path.join(__dirname, "..", "uploads");
fs.mkdirSync(uploadDirectory, { recursive: true });

const allowedTypes = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"]
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDirectory,
    filename: (_req, file, callback) => callback(null, `${crypto.randomUUID()}${allowedTypes.get(file.mimetype)}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!allowedTypes.has(file.mimetype)) {
      callback(new Error("Format refusé. Choisissez une image JPEG, PNG ou WebP."));
      return;
    }
    callback(null, true);
  }
});

router.post("/", requireRole("owner"), (req, res, next) => {
  upload.single("image")(req, res, (error) => {
    if (error) {
      res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ message: error.message });
      return;
    }
    next();
  });
}, (req, res) => {
  if (!req.file) {
    res.status(400).json({ message: "Sélectionnez une image à importer." });
    return;
  }
  res.status(201).json({ url: `/uploads/${req.file.filename}` });
});

module.exports = router;
