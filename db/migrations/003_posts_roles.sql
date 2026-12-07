-- 003_posts_roles.sql
-- The cleaned tables, rebuilt to match extraction schema 0.4.0.
--
-- posts and roles from 001 were never filled, so they are dropped and created
-- again. Both are derived data: `pnpm normalize --write` empties them and fills
-- them again from the extractions table, so a rebuild loses nothing.
--
-- The allowed values of the enum-like columns are the lists in
-- src/lib/extraction/schema.ts. A new value there needs a new migration here.

drop table roles;
drop table posts;

-- One row per post with a valid extraction: the company-level fields.
create table posts (
  hn_comment_id       bigint      primary key references raw_posts (hn_comment_id) on delete cascade,
  thread_month        date        not null,           -- copied from raw_posts, so a chart by month needs no join
  is_job_post         boolean     not null,           -- false for questions, meta comments and job seekers
  company_name_raw    text,                           -- as the model returned it
  company_name        text,                           -- one spelling for every post of the company
  company_key         text,                           -- the same for every post of a company; null with no name or a placeholder name ("Stealth")
  company_url         text,                           -- as the model returned it
  company_domain      text,                           -- the company's own site ("stripe.com"); null for a job board link or no link
  company_description text,
  industry            text        not null,
  funding_stage       text        not null,
  yc_batch            text,
  profitable_stated   boolean     not null,
  contact_type        text        not null,
  ai_tool_use         text        not null,
  company_stack       text[]      not null default '{}', -- cleaned technology names
  technologies        text[]      not null default '{}', -- every technology the post names: the company stack and each role's stack
  role_count          smallint    not null,
  -- Where the row came from.
  extraction_model    text        not null,
  extraction_effort   text        not null,
  prompt_version      text        not null,
  schema_version      text        not null,
  extracted_text_hash text        not null,           -- raw_posts.text_hash the extraction was made from
  normalized_at       timestamptz not null default now(),
  constraint posts_industry_check check (industry in (
    'ai_ml', 'developer_tools', 'fintech', 'healthcare_bio', 'security', 'ecommerce_retail', 'education', 'climate_energy',
    'industrial_robotics_hardware', 'real_estate_construction', 'media_gaming_entertainment', 'consumer', 'enterprise_saas',
    'logistics_transportation', 'government_defense_legal', 'agency_consulting', 'other', 'not_stated')),
  constraint posts_funding_stage_check check (funding_stage in (
    'bootstrapped', 'pre_seed', 'seed', 'series_a', 'series_b', 'series_c', 'series_d_plus', 'public', 'not_stated')),
  constraint posts_contact_type_check check (contact_type in ('direct_email', 'application_link', 'both', 'not_stated')),
  constraint posts_ai_tool_use_check check (ai_tool_use in ('required', 'mentioned', 'not_stated'))
);

create index posts_thread_month_idx on posts (thread_month);
create index posts_company_key_idx  on posts (company_key);
create index posts_technologies_idx on posts using gin (technologies);

-- One row per role inside a post. A role is named by its post and its place in it,
-- so the same role keeps the same key when the tables are rebuilt.
create table roles (
  hn_comment_id        bigint   not null references posts (hn_comment_id) on delete cascade,
  position             smallint not null,             -- order within the post, from 0, after identical roles are merged
  title                text     not null,
  role_family          text     not null,
  seniority            text[]   not null default '{}', -- every level the post writes; empty = none written
  employment_types     text[]   not null,
  years_experience_min smallint,
  work_modes           text[]   not null default '{}', -- remote / hybrid / onsite; a role can offer several
  remote_scope         text,                           -- set only when remote is offered
  remote_regions       text[]   not null default '{}', -- country codes and region names
  timezone_requirement text,                           -- free text, as the post puts it
  visa_sponsorship     text     not null,
  salary_min           numeric,                        -- as written in the post
  salary_max           numeric,
  salary_currency      text,
  salary_period        text,
  salary_min_usd       integer,                        -- US dollars a year; set for yearly and monthly pay in a known currency
  salary_max_usd       integer,
  salary_disclosed     boolean  generated always as (salary_min is not null or salary_max is not null) stored,
  equity_mentioned     boolean  not null,
  bonus_mentioned      boolean  not null,
  stack_required       text[]   not null default '{}', -- cleaned technology names
  stack_nice_to_have   text[]   not null default '{}',
  nice_to_have_skills  text[]   not null default '{}', -- free text
  ai_signal            text     not null,
  primary key (hn_comment_id, position),
  constraint roles_role_family_check check (role_family in (
    'software_general', 'backend', 'frontend', 'full_stack', 'mobile', 'ai_ml', 'data', 'devops_infra', 'security',
    'engineering_management', 'design', 'product', 'sales_marketing', 'other')),
  constraint roles_seniority_check check (seniority <@ array['intern', 'junior', 'mid', 'senior', 'staff_plus', 'lead_manager']),
  constraint roles_employment_types_check check (
    employment_types <@ array['full_time', 'part_time', 'contract', 'internship'] and cardinality(employment_types) > 0),
  constraint roles_work_modes_check check (work_modes <@ array['remote', 'hybrid', 'onsite']),
  constraint roles_remote_scope_check check (remote_scope in ('worldwide', 'restricted', 'not_stated')),
  constraint roles_visa_sponsorship_check check (visa_sponsorship in ('yes', 'no', 'not_stated')),
  constraint roles_salary_period_check check (salary_period in ('year', 'month', 'day', 'hour')),
  constraint roles_ai_signal_check check (ai_signal in ('applied_ai', 'core_ml', 'ai_product_only', 'none'))
);

create index roles_role_family_idx    on roles (role_family);
create index roles_stack_required_idx on roles using gin (stack_required);

-- One row per office or city a role is tied to. A role often names several.
create table role_locations (
  hn_comment_id bigint   not null,
  role_position smallint not null,
  position      smallint not null,                    -- order within the role, from 0
  city          text,                                 -- one spelling per city
  country       text,                                 -- two-letter code
  primary key (hn_comment_id, role_position, position),
  foreign key (hn_comment_id, role_position) references roles (hn_comment_id, position) on delete cascade
);

create index role_locations_country_idx on role_locations (country);
create index role_locations_city_idx    on role_locations (city);
