-- 001_init.sql
-- The five application tables: raw_posts, posts, roles, qa_cache, parse_flags.
--
-- Enum-like text columns (role_family, seniority, work_mode, ...) have no CHECK
-- constraints yet. Their allowed values are fixed by the Zod extraction schema,
-- and the constraints are added in a later migration once that schema settles.

-- One row per top-level comment in a "Who is hiring?" thread, exactly as fetched.
create table raw_posts (
  hn_comment_id   bigint      primary key,
  thread_id       bigint      not null,
  thread_month    date        not null,               -- first day of the thread's month
  author          text        not null,
  posted_at       timestamptz not null,
  text_html       text        not null,               -- comment body as HN serves it (HTML)
  text_hash       text        not null,               -- sha256 of text_html; changes when the comment is edited
  is_deleted      boolean     not null default false, -- no longer present in the latest fetch of its thread
  first_seen_at   timestamptz not null default now(),
  last_seen_at    timestamptz not null default now(),
  text_changed_at timestamptz                         -- last time the text changed after the first ingest
);

create index raw_posts_thread_month_idx on raw_posts (thread_month);
create index raw_posts_thread_id_idx    on raw_posts (thread_id);

-- One row per extracted comment: the company-level fields.
create table posts (
  hn_comment_id       bigint      primary key references raw_posts (hn_comment_id) on delete cascade,
  extraction_version  text        not null,           -- prompt + schema version, for selective re-parsing
  extraction_model    text        not null,
  extracted_at        timestamptz not null default now(),
  extracted_text_hash text        not null,           -- raw_posts.text_hash this extraction was made from
  is_job_post         boolean     not null,           -- false for questions, meta comments and other non-jobs
  company_name_raw    text,
  company_name        text,                           -- canonical name, set by normalisation
  company_url         text,
  company_description text,
  industry            text,
  funding_stage       text,
  yc_batch            text,
  contact_type        text                            -- direct founder/hiring-manager email vs ATS or form link
);

create index posts_company_name_idx on posts (company_name);

-- One row per role inside a post. A single comment often lists several roles.
create table roles (
  id                  bigint   generated always as identity primary key,
  hn_comment_id       bigint   not null references posts (hn_comment_id) on delete cascade,
  position            smallint not null,              -- order of the role within the post, from 0
  title               text,
  role_family         text,
  seniority           text,
  employment_type     text,
  years_experience    smallint,
  work_mode           text,                           -- remote / hybrid / onsite
  remote_scope        text,                           -- worldwide, US/EU-only, ...
  timezone_constraint text,
  city                text,
  country             text,
  region              text,
  visa_sponsorship    text,                           -- yes / no / not stated
  salary_disclosed    boolean  not null default false,
  salary_min          numeric,
  salary_max          numeric,
  salary_currency     text,                           -- as written in the post
  salary_period       text,                           -- year / month / day / hour
  salary_min_usd      numeric,                        -- yearly USD, set by normalisation
  salary_max_usd      numeric,
  equity_mentioned    boolean  not null default false,
  stack_required      text[]   not null default '{}', -- normalised technology names
  stack_nice_to_have  text[]   not null default '{}',
  ai_signal           text,
  unique (hn_comment_id, position)
);

create index roles_role_family_idx    on roles (role_family);
create index roles_stack_required_idx on roles using gin (stack_required);

-- Cached answers for the Q&A chat, keyed by a hash of the normalised question.
create table qa_cache (
  question_hash text        primary key,
  question      text        not null,
  answer        jsonb       not null,
  model         text        not null,
  created_at    timestamptz not null default now(),
  hit_count     integer     not null default 0,
  last_hit_at   timestamptz
);

-- "Flag bad parse" reports from job cards.
create table parse_flags (
  id            bigint      generated always as identity primary key,
  hn_comment_id bigint      not null references raw_posts (hn_comment_id) on delete cascade,
  note          text,
  created_at    timestamptz not null default now(),
  resolved_at   timestamptz
);

create index parse_flags_comment_idx on parse_flags (hn_comment_id);
