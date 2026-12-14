import { readFile } from "node:fs/promises";
import { pool } from "./database.mjs";

try {
  const migration = await readFile(
    new URL("../database/migrations/001_catalog.sql", import.meta.url),
    "utf8",
  );
  await pool.query(migration);
  console.log("Catalog schema migration applied.");
} finally {
  await pool.end();
}
