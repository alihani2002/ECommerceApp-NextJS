import { getDb } from "../src/lib/db";

async function main() {
  console.log("Connecting to PostgreSQL database...");
  const pool = await getDb();
  const res = await pool.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_name;
  `);
  console.log("Connected & schema initialized! Tables:", res.rows.map((r) => r.table_name).join(", "));
  await pool.end();
}

main().catch((err) => {
  console.error("Database connection error:", err);
  process.exit(1);
});
