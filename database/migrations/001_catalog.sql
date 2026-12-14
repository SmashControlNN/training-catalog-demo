begin;

create extension if not exists pgcrypto;

create table if not exists topic_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists project_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists material_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists trainers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  normalized_name text generated always as (lower(trim(name))) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trainers_name_not_blank check (length(trim(name)) > 0),
  constraint trainers_normalized_name_unique unique (normalized_name)
);

create table if not exists topics (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  group_id uuid not null references topic_groups(id) on update cascade on delete restrict,
  keywords text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint topics_title_not_blank check (length(trim(title)) > 0),
  constraint topics_title_group_unique unique (group_id, title)
);

create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  type_id uuid not null references project_types(id) on update cascade on delete restrict,
  group_id uuid not null references topic_groups(id) on update cascade on delete restrict,
  participant_description text not null default '',
  methodologist_description text not null default '',
  goals text not null default '',
  audience text not null default '',
  duration text not null default '',
  project_manager text,
  lead_methodologist text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_title_not_blank check (length(trim(title)) > 0)
);

create table if not exists materials (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on update cascade on delete cascade,
  type_id uuid not null references material_types(id) on update cascade on delete restrict,
  title text not null,
  description text not null default '',
  url text not null,
  notes text not null default '',
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint materials_title_not_blank check (length(trim(title)) > 0)
);

create table if not exists project_trainers (
  project_id uuid not null references projects(id) on delete cascade,
  trainer_id uuid not null references trainers(id) on delete restrict,
  role text not null default 'author' check (role in ('author', 'trainer', 'manager', 'methodologist')),
  primary key (project_id, trainer_id, role)
);

create table if not exists project_topics (
  project_id uuid not null references projects(id) on delete cascade,
  topic_id uuid not null references topics(id) on delete restrict,
  primary key (project_id, topic_id)
);

create table if not exists material_trainers (
  material_id uuid not null references materials(id) on delete cascade,
  trainer_id uuid not null references trainers(id) on delete restrict,
  primary key (material_id, trainer_id)
);

create table if not exists material_topics (
  material_id uuid not null references materials(id) on delete cascade,
  topic_id uuid not null references topics(id) on delete restrict,
  primary key (material_id, topic_id)
);

create index if not exists projects_title_search_idx on projects using gin (to_tsvector('simple', title || ' ' || participant_description || ' ' || audience));
create index if not exists projects_group_idx on projects(group_id);
create index if not exists projects_type_idx on projects(type_id);
create index if not exists topics_group_idx on topics(group_id);
create index if not exists materials_project_idx on materials(project_id);

create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trainers_set_updated_at on trainers;
create trigger trainers_set_updated_at before update on trainers for each row execute function set_updated_at();
drop trigger if exists topics_set_updated_at on topics;
create trigger topics_set_updated_at before update on topics for each row execute function set_updated_at();
drop trigger if exists projects_set_updated_at on projects;
create trigger projects_set_updated_at before update on projects for each row execute function set_updated_at();
drop trigger if exists materials_set_updated_at on materials;
create trigger materials_set_updated_at before update on materials for each row execute function set_updated_at();

create or replace view catalog_project_cards as
select
  p.id,
  p.title,
  pt.name as type,
  tg.name as "group",
  p.participant_description as description,
  p.audience,
  p.duration,
  count(distinct m.id)::int as materials,
  coalesce(array_agg(distinct tr.name) filter (where tr.id is not null), '{}') as authors,
  coalesce(array_agg(distinct topic.title) filter (where topic.id is not null), '{}') as tags,
  p.status,
  p.created_at,
  p.updated_at
from projects p
join project_types pt on pt.id = p.type_id
join topic_groups tg on tg.id = p.group_id
left join materials m on m.project_id = p.id and m.status = 'active'
left join project_trainers ptr on ptr.project_id = p.id and ptr.role in ('author', 'trainer')
left join trainers tr on tr.id = ptr.trainer_id
left join project_topics ptopic on ptopic.project_id = p.id
left join topics topic on topic.id = ptopic.topic_id
group by p.id, pt.name, tg.name;

commit;
