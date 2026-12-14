import "dotenv/config";
import pg from "pg";

const requiredEnvironment = ["DB_HOST", "DB_NAME", "DB_USER", "DB_PASSWORD"];
const missingEnvironment = requiredEnvironment.filter(
  (key) => !process.env[key],
);

if (missingEnvironment.length > 0) {
  throw new Error(
    `Missing database environment variables: ${missingEnvironment.join(", ")}`,
  );
}

const { Pool } = pg;

export const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : false,
});

pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL pool error", error);
});
