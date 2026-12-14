import { pool } from "./database.mjs";

try {
  const { rows } = await pool.query(`
    select current_database() as database,
           current_setting('server_version') as version
  `);
  const { rows: references } = await pool.query(
    `select
       exists(select 1 from project_types where name = $1) as training_type,
       exists(select 1 from topic_groups where name = $2) as leadership_group`,
    ["Тренинг", "Лидерство"],
  );
  console.log(
    `Connected to database "${rows[0].database}" (PostgreSQL ${rows[0].version}).`,
  );
  console.log(
    `Reference data: training_type=${references[0].training_type}, leadership_group=${references[0].leadership_group}.`,
  );
} finally {
  await pool.end();
}
