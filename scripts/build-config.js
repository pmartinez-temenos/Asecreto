const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const sourcePath = path.join(root, "config.json");
const outputPath = path.join(root, "config-cript.json");
const seed = "amigo-secreto-static-data-obfuscation-v1";

if (!fs.existsSync(sourcePath)) {
  console.error("No existe config.json en la raíz del proyecto.");
  process.exit(1);
}

const source = fs.readFileSync(sourcePath);
const parsed = JSON.parse(source.toString("utf8"));
const key = crypto.createHash("sha256").update(seed).digest();
const iv = crypto.randomBytes(12);
const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
const ciphertext = Buffer.concat([cipher.update(JSON.stringify(parsed)), cipher.final(), cipher.getAuthTag()]);

fs.writeFileSync(outputPath, JSON.stringify({
  algorithm: "AES-256-GCM",
  iv: iv.toString("base64"),
  ciphertext: ciphertext.toString("base64")
}) + "\n");

console.log("Generado config-cript.json.");
