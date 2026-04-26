import "dotenv/config";
import cors from "cors";
import express from "express";
import fs from "node:fs";
import { gmAssetsRoot } from "./config/gm.js";
import { apiRouter } from "./routes/api.js";

const app = express();
const port = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json());

if (fs.existsSync(gmAssetsRoot)) {
  app.use("/api/gm-assets", express.static(gmAssetsRoot));
} else {
  console.warn(`GM assets folder not found: ${gmAssetsRoot}`);
}

app.use("/api", apiRouter);

app.listen(port, () => {
  console.log(`Backend running on http://localhost:${port}`);
});
