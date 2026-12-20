import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.join(__dirname, "public");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

app.use(express.static(publicDir));

app.use((req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD") {
    return res.sendFile(path.join(publicDir, "index.html"));
  }
  return next();
});

app.listen(PORT, HOST, () => {
  console.log(`[EARTHOS] Serving public/ at http://${HOST}:${PORT}`);
});
