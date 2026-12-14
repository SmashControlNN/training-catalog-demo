import "dotenv/config";
import express from "express";
import { resolve } from "node:path";
import { pool } from "./database.mjs";

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PROJECT_STATUSES = new Set(["draft", "published", "archived"]);
const projectDetailsCache = new Map();
const PROJECT_DETAILS_CACHE_TTL_MS = 5000;

function readText(body, field, { required = false } = {}) {
  const value = body[field];
  if (value === undefined || value === null) {
    if (required) throw new HttpError(400, `${field} is required.`);
    return "";
  }
  if (typeof value !== "string") {
    throw new HttpError(400, `${field} must be a string.`);
  }
  const text = value.trim();
  if (required && !text) throw new HttpError(400, `${field} is required.`);
  return text;
}

function readIdArray(value, field) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || !value.every((id) => typeof id === "string")) {
    throw new HttpError(400, `${field} must be an array of IDs.`);
  }
  const ids = [...new Set(value)];
  if (!ids.every((id) => UUID_PATTERN.test(id))) {
    throw new HttpError(400, `${field} contains an invalid ID.`);
  }
  return ids;
}

function readStringArray(value, field, { required = false } = {}) {
  if (value === undefined) {
    if (required) throw new HttpError(400, `${field} is required.`);
    return [];
  }
  if (
    !Array.isArray(value) ||
    !value.every((item) => typeof item === "string")
  ) {
    throw new HttpError(400, `${field} must be an array of strings.`);
  }
  const values = [...new Set(value.map((item) => item.trim()).filter(Boolean))];
  if (required && !values.length) {
    throw new HttpError(400, `${field} must contain at least one value.`);
  }
  return values;
}

async function inTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

async function fetchProjectDetails(id) {
  const { rows } = await pool.query(
    `select
       p.id,
       p.title,
       pt.name as type,
       tg.name as "group",
       p.participant_description as "participantDescription",
       p.methodologist_description as "methodologistDescription",
       p.goals,
       p.audience,
       p.duration,
       p.project_manager as "projectManager",
       p.lead_methodologist as "leadMethodologist",
       p.status,
       p.created_at as "createdAt",
       p.updated_at as "updatedAt"
     from projects p
     join project_types pt on pt.id = p.type_id
     join topic_groups tg on tg.id = p.group_id
     where p.id = $1`,
    [id],
  );
  const project = rows[0];
  if (!project) return null;

  const [topics, trainers, materials] = await Promise.all([
    pool.query(
      `select t.id, t.title, tg.name as "group", t.keywords
       from project_topics link
       join topics t on t.id = link.topic_id
       join topic_groups tg on tg.id = t.group_id
       where link.project_id = $1
       order by t.title`,
      [id],
    ),
    pool.query(
      `select t.id, t.name, link.role
       from project_trainers link
       join trainers t on t.id = link.trainer_id
       where link.project_id = $1
       order by t.name, link.role`,
      [id],
    ),
    pool.query(
      `select
         m.id,
         m.title,
         mt.name as type,
         m.description,
         m.url,
         m.notes,
         m.status,
         coalesce((
           select array_agg(distinct trainer.name order by trainer.name)
           from material_trainers link
           join trainers trainer on trainer.id = link.trainer_id
           where link.material_id = m.id
         ), '{}') as authors,
         coalesce((
           select array_agg(distinct topic.title order by topic.title)
           from material_topics link
           join topics topic on topic.id = link.topic_id
           where link.material_id = m.id
         ), '{}') as topics
       from materials m
       join material_types mt on mt.id = m.type_id
       where m.project_id = $1
       order by m.title`,
      [id],
    ),
  ]);

  return {
    ...project,
    topics: topics.rows,
    trainers: trainers.rows,
    materials: materials.rows,
  };
}

async function fetchProjectDetailsFast(id) {
  const cached = projectDetailsCache.get(id);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  const { rows } = await pool.query(`
    select p.id, p.title, pt.name as type, tg.name as "group",
      p.participant_description as "participantDescription",
      p.methodologist_description as "methodologistDescription", p.goals, p.audience, p.duration,
      p.project_manager as "projectManager", p.lead_methodologist as "leadMethodologist",
      p.status, p.created_at as "createdAt", p.updated_at as "updatedAt",
      coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'group',tg2.name,'keywords',t.keywords) order by t.title)
        from project_topics link join topics t on t.id=link.topic_id join topic_groups tg2 on tg2.id=t.group_id
        where link.project_id=p.id), '[]'::jsonb) as topics,
      coalesce((select jsonb_agg(jsonb_build_object('id',tr.id,'name',tr.name,'role',link.role) order by tr.name,link.role)
        from project_trainers link join trainers tr on tr.id=link.trainer_id where link.project_id=p.id), '[]'::jsonb) as trainers,
      coalesce((select jsonb_agg(jsonb_build_object(
          'id',m.id,'title',m.title,'type',mt.name,'description',m.description,'url',m.url,'notes',m.notes,
          'status',m.status,'updatedAt',m.updated_at,
          'topics',coalesce((select jsonb_agg(t2.title order by t2.title) from material_topics ml join topics t2 on t2.id=ml.topic_id where ml.material_id=m.id),'[]'::jsonb),
          'topicIds',coalesce((select jsonb_agg(t3.id) from material_topics ml2 join topics t3 on t3.id=ml2.topic_id where ml2.material_id=m.id),'[]'::jsonb),
          'authors',coalesce((select jsonb_agg(tr2.name order by tr2.name) from material_trainers ml3 join trainers tr2 on tr2.id=ml3.trainer_id where ml3.material_id=m.id),'[]'::jsonb),
          'trainerIds',coalesce((select jsonb_agg(tr3.id) from material_trainers ml4 join trainers tr3 on tr3.id=ml4.trainer_id where ml4.material_id=m.id),'[]'::jsonb)
        ) order by m.title) from materials m join material_types mt on mt.id=m.type_id where m.project_id=p.id), '[]'::jsonb) as materials
    from projects p join project_types pt on pt.id=p.type_id join topic_groups tg on tg.id=p.group_id
    where p.id=$1`, [id]);
  const value = rows[0] ?? null;
  if (value) projectDetailsCache.set(id, { value, expiresAt: Date.now() + PROJECT_DETAILS_CACHE_TTL_MS });
  return value;
}

async function validateRelations(client, topicIds, trainerIds) {
  if (topicIds.length) {
    const { rows } = await client.query(
      "select count(*)::int as count from topics where id = any($1::uuid[])",
      [topicIds],
    );
    if (rows[0].count !== topicIds.length) {
      throw new HttpError(400, "One or more selected topics do not exist.");
    }
  }
  if (trainerIds.length) {
    const { rows } = await client.query(
      "select count(*)::int as count from trainers where id = any($1::uuid[])",
      [trainerIds],
    );
    if (rows[0].count !== trainerIds.length) {
      throw new HttpError(400, "One or more selected trainers do not exist.");
    }
  }
}

async function replaceProjectRelations(
  client,
  projectId,
  topicIds,
  authorIds,
  trainerIds,
) {
  await client.query("delete from project_topics where project_id = $1", [
    projectId,
  ]);
  await client.query(
    `delete from project_trainers
     where project_id = $1 and role in ('author', 'trainer')`,
    [projectId],
  );
  for (const topicId of topicIds) {
    await client.query(
      "insert into project_topics (project_id, topic_id) values ($1, $2)",
      [projectId, topicId],
    );
  }
  for (const authorId of authorIds) {
    await client.query(
      `insert into project_trainers (project_id, trainer_id, role)
       values ($1, $2, 'author')`,
      [projectId, authorId],
    );
  }
  for (const trainerId of trainerIds) {
    await client.query(
      `insert into project_trainers (project_id, trainer_id, role)
       values ($1, $2, 'trainer')`,
      [projectId, trainerId],
    );
  }
}

const app = express();
app.use(express.json({ limit: "100kb" }));
app.use((request, response, next) => {
  const configuredOrigins = String(process.env.CORS_ORIGIN || "*")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const requestOrigin = request.headers.origin;
  if (configuredOrigins.includes("*") || (requestOrigin && configuredOrigins.includes(requestOrigin))) {
    response.setHeader("Access-Control-Allow-Origin", configuredOrigins.includes("*") ? "*" : requestOrigin);
  }
  response.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type, If-Match, X-Firebase-ETag");
  if (request.method === "OPTIONS") {
    response.status(204).end();
    return;
  }
  next();
});

app.get("/api/health/db", async (_request, response) => {
  const { rows } = await pool.query(`
    select
      to_regclass('public.projects') as projects_table,
      to_regclass('public.catalog_project_cards') as project_cards_view
  `);

  if (!rows[0].projects_table || !rows[0].project_cards_view) {
    throw new HttpError(503, "Database schema is not installed.");
  }

  await pool.query("select 1");
  response.json({ status: "ok", schema: "ready" });
});

// One HTTP round trip for the client cache. The relation tables are fetched
// separately so many-to-many links cannot multiply project/material rows.
app.get("/api/catalog", async (_request, response) => {
  const [projects, topics, trainers, projectTopics, projectTrainers, materials, materialTopics, materialTrainers] = await Promise.all([
    pool.query(`select p.id, p.title, pt.name as type, tg.name as "group",
      p.participant_description as "participantDescription",
      p.methodologist_description as "methodologistDescription", p.goals, p.audience,
      p.duration, p.project_manager as "projectManager", p.lead_methodologist as "leadMethodologist",
      p.status, p.created_at as "createdAt", p.updated_at as "updatedAt"
      from projects p join project_types pt on pt.id = p.type_id join topic_groups tg on tg.id = p.group_id
      order by p.title`),
    pool.query(`select t.id, t.title, tg.name as "group", t.keywords,
      (select count(*)::int from project_topics pt where pt.topic_id=t.id) as projects,
      (select count(*)::int from material_topics mt where mt.topic_id=t.id) as materials
      from topics t join topic_groups tg on tg.id=t.group_id order by t.title`),
    pool.query(`select t.id, t.name,
      (select count(distinct pt.project_id)::int from project_trainers pt where pt.trainer_id=t.id) as projects,
      (select count(distinct mt.material_id)::int from material_trainers mt where mt.trainer_id=t.id) as materials
      from trainers t order by t.name`),
    pool.query(`select link.project_id, t.id, t.title, tg.name as "group", t.keywords
      from project_topics link join topics t on t.id=link.topic_id join topic_groups tg on tg.id=t.group_id`),
    pool.query(`select link.project_id, t.id, t.name, link.role from project_trainers link join trainers t on t.id=link.trainer_id`),
    pool.query(`select m.id, m.project_id, mt.name as type, m.title, m.description, m.url, m.notes,
      m.status, m.updated_at as "updatedAt" from materials m join material_types mt on mt.id=m.type_id
      order by m.title`),
    pool.query(`select link.material_id, t.id, t.title from material_topics link join topics t on t.id=link.topic_id`),
    pool.query(`select link.material_id, t.id, t.name from material_trainers link join trainers t on t.id=link.trainer_id`),
  ]);
  const topicsByProject = new Map();
  for (const row of projectTopics.rows) (topicsByProject.get(row.project_id) ?? (topicsByProject.set(row.project_id, []), topicsByProject.get(row.project_id))).push({ id: row.id, title: row.title, group: row.group, keywords: row.keywords });
  const trainersByProject = new Map();
  for (const row of projectTrainers.rows) (trainersByProject.get(row.project_id) ?? (trainersByProject.set(row.project_id, []), trainersByProject.get(row.project_id))).push({ id: row.id, name: row.name, role: row.role });
  const topicsByMaterial = new Map();
  for (const row of materialTopics.rows) (topicsByMaterial.get(row.material_id) ?? (topicsByMaterial.set(row.material_id, []), topicsByMaterial.get(row.material_id))).push(row);
  const trainersByMaterial = new Map();
  for (const row of materialTrainers.rows) (trainersByMaterial.get(row.material_id) ?? (trainersByMaterial.set(row.material_id, []), trainersByMaterial.get(row.material_id))).push(row);
  const materialsByProject = new Map();
  for (const row of materials.rows) {
    const material = {
      id: row.id, title: row.title, type: row.type, description: row.description, url: row.url,
      notes: row.notes, status: row.status, updatedAt: row.updatedAt,
      topics: (topicsByMaterial.get(row.id) ?? []).map((item) => item.title),
      topicIds: (topicsByMaterial.get(row.id) ?? []).map((item) => item.id),
      authors: (trainersByMaterial.get(row.id) ?? []).map((item) => item.name),
      trainerIds: (trainersByMaterial.get(row.id) ?? []).map((item) => item.id),
    };
    (materialsByProject.get(row.project_id) ?? (materialsByProject.set(row.project_id, []), materialsByProject.get(row.project_id))).push(material);
  }
  response.json({ format: "training-catalog", version: 1, exportedAt: new Date().toISOString(),
    projects: projects.rows.map((project) => ({ ...project, topics: topicsByProject.get(project.id) ?? [], trainers: trainersByProject.get(project.id) ?? [], materials: materialsByProject.get(project.id) ?? [] })),
    topics: topics.rows, trainers: trainers.rows });
});

// Lightweight bootstrap for the lazy-details UI: one HTTP request and one DB query.
app.get("/api/catalog-summary-fast", async (_request, response) => {
  const { rows } = await pool.query(`
    with project_cards as (
      select cards.id, cards.title, cards.type, cards."group", cards.description,
        cards.audience, cards.duration, cards.materials, cards.authors, cards.tags,
        coalesce((select array_agg(m.title order by m.title)
          from materials m where m.project_id=cards.id and m.status='active'), '{}') as "materialTitles",
        p.methodologist_description as "methodologistDescription", p.goals,
        p.project_manager as "projectManager", p.lead_methodologist as "leadMethodologist",
        p.status, p.created_at as "createdAt", p.updated_at as "updatedAt",
        concat_ws(' ', cards.title, cards.type, cards."group", cards.description,
          cards.audience, cards.duration, array_to_string(cards.authors, ' '), array_to_string(cards.tags, ' '),
          p.methodologist_description, p.goals,
          coalesce((select string_agg(concat_ws(' ', m.title, mt.name, m.description, m.url, m.notes,
            coalesce((select string_agg(t.title, ' ') from material_topics ml join topics t on t.id=ml.topic_id where ml.material_id=m.id), ''),
            coalesce((select string_agg(tr.name, ' ') from material_trainers ml join trainers tr on tr.id=ml.trainer_id where ml.material_id=m.id), '')
          ), ' ') from materials m join material_types mt on mt.id=m.type_id where m.project_id=cards.id and m.status='active'), '')
        ) as "searchText"
      from catalog_project_cards cards join projects p on p.id=cards.id
    )
    select
      coalesce((select jsonb_agg(to_jsonb(project_cards) order by project_cards.title) from project_cards), '[]'::jsonb) as projects,
      coalesce((select jsonb_agg(jsonb_build_object(
        'id', t.id, 'title', t.title, 'group', tg.name, 'keywords', t.keywords,
        'projects', (select count(*)::int from project_topics pt where pt.topic_id=t.id),
        'materials', (select count(*)::int from material_topics mt where mt.topic_id=t.id)
      ) order by t.title) from topics t join topic_groups tg on tg.id=t.group_id), '[]'::jsonb) as topics,
      coalesce((select jsonb_agg(jsonb_build_object(
        'id', t.id, 'name', t.name,
        'projects', (select count(distinct pt.project_id)::int from project_trainers pt where pt.trainer_id=t.id),
        'materials', (select count(distinct mt.material_id)::int from material_trainers mt where mt.trainer_id=t.id)
      ) order by t.name) from trainers t), '[]'::jsonb) as trainers
  `);
  response.json({ format: "training-catalog-summary", version: 1, exportedAt: new Date().toISOString(), ...rows[0] });
});

// Compatibility endpoint retained for existing clients.
app.get("/api/catalog-summary", async (_request, response) => {
  const [projects, topics, trainers] = await Promise.all([
    pool.query(`select cards.id, cards.title, cards.type, cards."group", cards.description,
      cards.audience, cards.duration, cards.materials, cards.authors, cards.tags,
      coalesce((select array_agg(m.title order by m.title) from materials m where m.project_id=cards.id and m.status='active'), '{}') as "materialTitles",
      p.methodologist_description as "methodologistDescription", p.goals,
      p.project_manager as "projectManager", p.lead_methodologist as "leadMethodologist",
      p.status, p.created_at as "createdAt", p.updated_at as "updatedAt",
      concat_ws(' ', cards.title, cards.type, cards."group", cards.description,
        cards.audience, cards.duration, array_to_string(cards.authors, ' '), array_to_string(cards.tags, ' '),
        p.methodologist_description, p.goals,
        coalesce((select string_agg(concat_ws(' ', m.title, mt.name, m.description, m.url, m.notes,
          coalesce((select string_agg(t.title, ' ') from material_topics ml join topics t on t.id=ml.topic_id where ml.material_id=m.id), ''),
          coalesce((select string_agg(tr.name, ' ') from material_trainers ml join trainers tr on tr.id=ml.trainer_id where ml.material_id=m.id), '')
        ), ' ') from materials m join material_types mt on mt.id=m.type_id where m.project_id=cards.id and m.status='active'), '')
      ) as "searchText"
      from catalog_project_cards cards join projects p on p.id=cards.id order by cards.title`),
    pool.query(`select t.id, t.title, tg.name as "group", t.keywords,
      (select count(*)::int from project_topics pt where pt.topic_id=t.id) as projects,
      (select count(*)::int from material_topics mt where mt.topic_id=t.id) as materials
      from topics t join topic_groups tg on tg.id=t.group_id order by t.title`),
    pool.query(`select t.id, t.name,
      (select count(distinct pt.project_id)::int from project_trainers pt where pt.trainer_id=t.id) as projects,
      (select count(distinct mt.material_id)::int from material_trainers mt where mt.trainer_id=t.id) as materials
      from trainers t order by t.name`),
  ]);
  response.json({ format: "training-catalog-summary", version: 1, exportedAt: new Date().toISOString(), projects: projects.rows, topics: topics.rows, trainers: trainers.rows });
});

app.get("/api/projects", async (_request, response) => {
  const { rows } = await pool.query(`
    select
      cards.id,
      cards.title,
      cards.type,
      cards."group",
      cards.description,
      cards.audience,
      cards.duration,
      cards.materials,
      coalesce((
        select array_agg(material.title order by material.title)
        from materials material
        where material.project_id = cards.id and material.status = 'active'
      ), '{}') as "materialTitles",
      cards.authors,
      cards.tags,
      p.methodologist_description as "methodologistDescription",
      p.goals,
      p.project_manager as "projectManager",
      p.lead_methodologist as "leadMethodologist",
      p.status
    from catalog_project_cards cards
    join projects p on p.id = cards.id
    order by cards.title
  `);
  response.json(rows);
});

app.get("/api/projects/:id", async (request, response) => {
  const project = await fetchProjectDetailsFast(request.params.id);
  if (!project) throw new HttpError(404, "Project not found.");
  response.json(project);
});

async function saveProject(request, response, isUpdate) {
  const body = request.body ?? {};
  const expectedUpdatedAt = body.expectedUpdatedAt;
  if (isUpdate && (typeof expectedUpdatedAt !== "string" || !expectedUpdatedAt)) {
    throw new HttpError(400, "expectedUpdatedAt is required when updating a project.");
  }
  const title = readText(body, "title", { required: true });
  const type = readText(body, "type", { required: true });
  const group = readText(body, "group", { required: true });
  const participantDescription = readText(body, "participantDescription");
  const methodologistDescription = readText(body, "methodologistDescription");
  const goals = readText(body, "goals");
  const audience = readText(body, "audience");
  const duration = readText(body, "duration");
  const projectManager = readText(body, "projectManager");
  const leadMethodologist = readText(body, "leadMethodologist");
  const status = body.status ?? "draft";
  if (typeof status !== "string" || !PROJECT_STATUSES.has(status)) {
    throw new HttpError(400, "Project status is invalid.");
  }
  const topicIds = readIdArray(body.topicIds, "topicIds");
  let authorIds = readIdArray(body.authorIds, "authorIds");
  let trainerIds = readIdArray(body.trainerIds, "trainerIds");
  const legacyAuthors =
    body.authorIds === undefined
      ? readStringArray(body.authors, "authors")
      : [];

  const projectId = await inTransaction(async (client) => {
    const references = await client.query(
      `select
         (select id from project_types where name = $1) as type_id,
         (select id from topic_groups where name = $2) as group_id`,
      [type, group],
    );
    const { type_id: typeId, group_id: groupId } = references.rows[0];
    if (!typeId || !groupId) {
      throw new HttpError(400, "Unknown project type or group.");
    }

    if (legacyAuthors.length) {
      authorIds = [];
      for (const name of legacyAuthors) {
        const trainer = await client.query(
          `insert into trainers (name)
           values ($1)
           on conflict (normalized_name) do update set name = excluded.name
           returning id`,
          [name],
        );
        authorIds.push(trainer.rows[0].id);
      }
      authorIds = [...new Set(authorIds)];
    }
    await validateRelations(client, topicIds, [
      ...new Set([...authorIds, ...trainerIds]),
    ]);

    if (isUpdate) {
      const updated = await client.query(
        `update projects
         set title = $2,
             type_id = $3,
             group_id = $4,
             participant_description = $5,
             methodologist_description = $6,
             goals = $7,
             audience = $8,
             duration = $9,
             project_manager = nullif($10, ''),
             lead_methodologist = nullif($11, ''),
             status = $12
         where id = $1 and updated_at = $13
         returning id`,
        [
          request.params.id,
          title,
          typeId,
          groupId,
          participantDescription,
          methodologistDescription,
          goals,
          audience,
          duration,
          projectManager,
          leadMethodologist,
          status,
          expectedUpdatedAt,
        ],
      );
      if (!updated.rows[0]) {
        const exists = await client.query("select id from projects where id = $1", [request.params.id]);
        throw new HttpError(exists.rows[0] ? 409 : 404, exists.rows[0] ? "Проект изменён другим пользователем. Обновите каталог и повторите правку." : "Project not found.");
      }
      await replaceProjectRelations(
        client,
        request.params.id,
        topicIds,
        authorIds,
        trainerIds,
      );
      return request.params.id;
    }

    const inserted = await client.query(
      `insert into projects
         (title, type_id, group_id, participant_description,
          methodologist_description, goals, audience, duration,
          project_manager, lead_methodologist, status)
       values ($1, $2, $3, $4, $5, $6, $7, $8, nullif($9, ''),
               nullif($10, ''), $11)
       returning id`,
      [
        title,
        typeId,
        groupId,
        participantDescription,
        methodologistDescription,
        goals,
        audience,
        duration,
        projectManager,
        leadMethodologist,
        status,
      ],
    );
    const id = inserted.rows[0].id;
    await replaceProjectRelations(client, id, topicIds, authorIds, trainerIds);
    return id;
  });

  projectDetailsCache.delete(projectId);
  const project = await fetchProjectDetailsFast(projectId);
  response.status(isUpdate ? 200 : 201).json(project);
}

app.post("/api/projects", async (request, response) => {
  await saveProject(request, response, false);
});

app.put("/api/projects/:id", async (request, response) => {
  await saveProject(request, response, true);
});

app.delete("/api/projects/:id", async (request, response) => {
  const { rows } = await pool.query(
    "delete from projects where id = $1 returning id",
    [request.params.id],
  );
  if (!rows[0]) throw new HttpError(404, "Project not found.");
  projectDetailsCache.delete(request.params.id);
  response.status(204).end();
});

async function saveMaterial(request, response, isUpdate) {
  const body = request.body ?? {};
  const expectedUpdatedAt = body.expectedUpdatedAt;
  if (isUpdate && (typeof expectedUpdatedAt !== "string" || !expectedUpdatedAt)) {
    throw new HttpError(400, "expectedUpdatedAt is required when updating a material.");
  }
  const projectId = isUpdate
    ? readText(body, "projectId", { required: true })
    : readText(request.params, "projectId", { required: true });
  const type = readText(body, "type", { required: true });
  const title = readText(body, "title", { required: true });
  const description = readText(body, "description");
  const url = readText(body, "url");
  const notes = readText(body, "notes");
  const status = body.status ?? "active";
  if (!["active", "archived"].includes(status)) {
    throw new HttpError(400, "Material status is invalid.");
  }
  const topicIds = readIdArray(body.topicIds, "topicIds");
  const trainerIds = readIdArray(body.trainerIds, "trainerIds");

  const materialId = await inTransaction(async (client) => {
    const project = await client.query(
      "select id from projects where id = $1",
      [projectId],
    );
    if (!project.rows[0]) throw new HttpError(404, "Project not found.");

    const materialType = await client.query(
      "select id from material_types where name = $1",
      [type],
    );
    if (!materialType.rows[0]) {
      throw new HttpError(400, "Unknown material type.");
    }
    await validateRelations(client, topicIds, trainerIds);

    let id = request.params.id;
    if (isUpdate) {
      const updated = await client.query(
        `update materials
         set project_id = $2, type_id = $3, title = $4, description = $5,
             url = $6, notes = $7, status = $8
         where id = $1 and updated_at = $9
         returning id`,
        [
          id,
          projectId,
          materialType.rows[0].id,
          title,
          description,
          url,
          notes,
          status,
          expectedUpdatedAt,
        ],
      );
      if (!updated.rows[0]) {
        const exists = await client.query("select id from materials where id = $1", [id]);
        throw new HttpError(exists.rows[0] ? 409 : 404, exists.rows[0] ? "Материал изменён другим пользователем. Обновите каталог и повторите правку." : "Material not found.");
      }
    } else {
      const inserted = await client.query(
        `insert into materials
           (project_id, type_id, title, description, url, notes, status)
         values ($1, $2, $3, $4, $5, $6, $7)
         returning id`,
        [
          projectId,
          materialType.rows[0].id,
          title,
          description,
          url,
          notes,
          status,
        ],
      );
      id = inserted.rows[0].id;
    }

    await client.query("delete from material_topics where material_id = $1", [
      id,
    ]);
    await client.query("delete from material_trainers where material_id = $1", [
      id,
    ]);
    for (const topicId of topicIds) {
      await client.query(
        "insert into material_topics (material_id, topic_id) values ($1, $2)",
        [id, topicId],
      );
    }
    for (const trainerId of trainerIds) {
      await client.query(
        "insert into material_trainers (material_id, trainer_id) values ($1, $2)",
        [id, trainerId],
      );
    }
    return id;
  });

  projectDetailsCache.delete(projectId);
  const project = await fetchProjectDetailsFast(projectId);
  const material = project.materials.find((item) => item.id === materialId);
  response.status(isUpdate ? 200 : 201).json(material);
}

app.post("/api/projects/:projectId/materials", async (request, response) => {
  await saveMaterial(request, response, false);
});

app.put("/api/materials/:id", async (request, response) => {
  await saveMaterial(request, response, true);
});

app.delete("/api/materials/:id", async (request, response) => {
  const projectResult = await pool.query("select project_id from materials where id = $1", [request.params.id]);
  const { rows } = await pool.query(
    "delete from materials where id = $1 returning id",
    [request.params.id],
  );
  if (!rows[0]) throw new HttpError(404, "Material not found.");
  if (projectResult.rows[0]) projectDetailsCache.delete(projectResult.rows[0].project_id);
  response.status(204).end();
});

app.get("/api/topics", async (_request, response) => {
  const { rows } = await pool.query(`
    select
      t.id,
      t.title,
      tg.name as "group",
      t.keywords,
      (select count(*)::int from project_topics pt where pt.topic_id = t.id) as projects,
      (
        select count(*)::int
        from material_topics mt
        join materials m on m.id = mt.material_id
        where mt.topic_id = t.id
      ) as materials
    from topics t
    join topic_groups tg on tg.id = t.group_id
    order by t.title
  `);
  response.json(rows);
});

app.post("/api/topics", async (request, response) => {
  const body = request.body ?? {};
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const group = typeof body.group === "string" ? body.group : "";
  const keywords = Array.isArray(body.keywords)
    ? body.keywords.filter(
        (keyword) => typeof keyword === "string" && keyword.trim(),
      )
    : [];

  if (!title) throw new HttpError(400, "Topic title is required.");
  if (!group) throw new HttpError(400, "Topic group is required.");
  if (keywords.length === 0) {
    throw new HttpError(400, "At least one keyword is required.");
  }

  const groupResult = await pool.query(
    "select id from topic_groups where name = $1",
    [group],
  );
  if (!groupResult.rows[0]) {
    throw new HttpError(400, "Unknown topic group.");
  }

  const inserted = await pool.query(
    `insert into topics (title, group_id, keywords)
     values ($1, $2, $3)
     returning id`,
    [title, groupResult.rows[0].id, keywords.map((keyword) => keyword.trim())],
  );
  const { rows } = await pool.query(
    `select
       t.id,
       t.title,
       tg.name as "group",
       t.keywords,
       (select count(*)::int from project_topics pt where pt.topic_id = t.id) as projects,
       (
         select count(*)::int
         from material_topics mt
         join materials m on m.id = mt.material_id
         where mt.topic_id = t.id
       ) as materials
     from topics t
     join topic_groups tg on tg.id = t.group_id
     where t.id = $1`,
    [inserted.rows[0].id],
  );
  response.status(201).json(rows[0]);
});

app.put("/api/topics/:id", async (request, response) => {
  const body = request.body ?? {};
  const title = readText(body, "title", { required: true });
  const group = readText(body, "group", { required: true });
  const keywords = readStringArray(body.keywords, "keywords", {
    required: true,
  });
  const groupResult = await pool.query(
    "select id from topic_groups where name = $1",
    [group],
  );
  if (!groupResult.rows[0]) {
    throw new HttpError(400, "Unknown topic group.");
  }
  const updated = await pool.query(
    `update topics set title = $2, group_id = $3, keywords = $4
     where id = $1 returning id`,
    [request.params.id, title, groupResult.rows[0].id, keywords],
  );
  if (!updated.rows[0]) throw new HttpError(404, "Topic not found.");
  const { rows } = await pool.query(
    `select
       t.id,
       t.title,
       tg.name as "group",
       t.keywords,
       (select count(*)::int from project_topics pt where pt.topic_id = t.id) as projects,
       (
         select count(*)::int
         from material_topics mt
         join materials m on m.id = mt.material_id
         where mt.topic_id = t.id
       ) as materials
     from topics t
     join topic_groups tg on tg.id = t.group_id
     where t.id = $1`,
    [request.params.id],
  );
  response.json(rows[0]);
});

app.delete("/api/topics/:id", async (request, response) => {
  const usage = await pool.query(
    `select
       exists(select 1 from project_topics where topic_id = $1) as in_project,
       exists(select 1 from material_topics where topic_id = $1) as in_material`,
    [request.params.id],
  );
  if (!usage.rows[0].in_project && !usage.rows[0].in_material) {
    const { rows } = await pool.query(
      "delete from topics where id = $1 returning id",
      [request.params.id],
    );
    if (!rows[0]) throw new HttpError(404, "Topic not found.");
    response.status(204).end();
    return;
  }
  const exists = await pool.query("select id from topics where id = $1", [
    request.params.id,
  ]);
  if (!exists.rows[0]) throw new HttpError(404, "Topic not found.");
  throw new HttpError(409, "Topic is linked to a project or material.");
});

app.get("/api/trainers", async (_request, response) => {
  const { rows } = await pool.query(`
    select
      t.id,
      t.name,
      (
        select count(distinct pt.project_id)::int
        from project_trainers pt
        where pt.trainer_id = t.id
      ) as projects,
      (
        select count(distinct mt.material_id)::int
        from material_trainers mt
        join materials m on m.id = mt.material_id
        where mt.trainer_id = t.id
      ) as materials
    from trainers t
    order by t.name
  `);
  response.json(rows);
});

async function fetchTrainer(id) {
  const { rows } = await pool.query(
    `select
       t.id,
       t.name,
       (
         select count(distinct pt.project_id)::int
         from project_trainers pt
         where pt.trainer_id = t.id
       ) as projects,
       (
         select count(distinct mt.material_id)::int
         from material_trainers mt
         join materials m on m.id = mt.material_id
         where mt.trainer_id = t.id
       ) as materials
     from trainers t
     where t.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

app.post("/api/trainers", async (request, response) => {
  const name = readText(request.body ?? {}, "name", { required: true });
  const { rows } = await pool.query(
    "insert into trainers (name) values ($1) returning id",
    [name],
  );
  response.status(201).json(await fetchTrainer(rows[0].id));
});

app.put("/api/trainers/:id", async (request, response) => {
  const name = readText(request.body ?? {}, "name", { required: true });
  const { rows } = await pool.query(
    "update trainers set name = $2 where id = $1 returning id",
    [request.params.id, name],
  );
  if (!rows[0]) throw new HttpError(404, "Trainer not found.");
  response.json(await fetchTrainer(rows[0].id));
});

app.delete("/api/trainers/:id", async (request, response) => {
  const usage = await pool.query(
    `select
       exists(select 1 from project_trainers where trainer_id = $1) as in_project,
       exists(select 1 from material_trainers where trainer_id = $1) as in_material`,
    [request.params.id],
  );
  if (!usage.rows[0].in_project && !usage.rows[0].in_material) {
    const { rows } = await pool.query(
      "delete from trainers where id = $1 returning id",
      [request.params.id],
    );
    if (!rows[0]) throw new HttpError(404, "Trainer not found.");
    response.status(204).end();
    return;
  }
  const exists = await pool.query("select id from trainers where id = $1", [
    request.params.id,
  ]);
  if (!exists.rows[0]) throw new HttpError(404, "Trainer not found.");
  throw new HttpError(409, "Trainer is linked to a project or material.");
});

app.use("/api", (_request, response) => {
  response.status(404).json({ error: "API endpoint not found." });
});

if (process.env.NODE_ENV === "production") {
  const distPath = resolve("dist");
  app.use(express.static(distPath));
  app.use((_request, response) => {
    response.sendFile(resolve(distPath, "index.html"));
  });
}

app.use((error, _request, response, _next) => {
  if (error instanceof HttpError) {
    response.status(error.status).json({ error: error.message });
    return;
  }

  if (error.code === "23505") {
    response
      .status(409)
      .json({ error: "A record with these values already exists." });
    return;
  }

  if (error.code === "23503") {
    response
      .status(409)
      .json({ error: "This record is still used by related catalog data." });
    return;
  }

  if (error.code === "22P02") {
    response.status(400).json({ error: "The request contains an invalid ID." });
    return;
  }

  console.error("API request failed", error);
  response.status(500).json({
    error:
      process.env.NODE_ENV === "production"
        ? "The request could not be completed."
        : error instanceof Error
          ? error.message
          : "The request could not be completed.",
  });
});

const port = Number(process.env.PORT || process.env.API_PORT || 3001);
const host = process.env.API_HOST || "127.0.0.1";
const server = app.listen(port, host, () => {
  console.log(`API listening on http://${host}:${port}`);
});

async function shutdown() {
  server.close();
  await pool.end();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
