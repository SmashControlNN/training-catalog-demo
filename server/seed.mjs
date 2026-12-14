import { readFile } from "node:fs/promises";
import { pool } from "./database.mjs";

try {
  const seed = await readFile(
    new URL("../database/seed/001_demo.sql", import.meta.url),
    "utf8",
  );
  await pool.query(seed);
  console.log("Demo catalog data seeded.");
} finally {
  await pool.end();
}
