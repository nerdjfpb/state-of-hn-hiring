-- 002_extractions.sql
-- The raw answers of the extraction model, kept exactly as they came back.
--
-- The posts and roles tables are filled from here by normalisation. Keeping the
-- raw answer means a change to normalisation, or to those two tables, never
-- needs a second paid run of the model.

-- One row per batch sent to the Message Batches API.
create table extraction_batches (
  batch_id        text        primary key,            -- the API's batch ID
  model           text        not null,
  effort          text        not null,
  prompt_version  text        not null,
  schema_version  text        not null,
  cache           text,                               -- '5m' or '1h' when the shared prompt was sent as cacheable
  request_count   integer     not null,
  status          text        not null,               -- in_progress / canceling / ended, as the API reports it
  created_at      timestamptz not null default now(),
  ended_at        timestamptz,
  collected_at    timestamptz                         -- when its results were saved to extractions
);

-- One row per post per setup (model, effort, prompt, schema). A new prompt
-- version adds rows beside the old ones, so two versions can be compared.
create table extractions (
  hn_comment_id         bigint      not null references raw_posts (hn_comment_id) on delete cascade,
  model                 text        not null,
  effort                text        not null,
  prompt_version        text        not null,
  schema_version        text        not null,
  extracted_text_hash   text        not null,         -- raw_posts.text_hash the request was made from
  batch_id              text        references extraction_batches (batch_id), -- null for a request sent live
  status                text        not null,         -- sent / ok / invalid / failed
  output                jsonb,                        -- the model's JSON; null when it gave none
  error                 text,                         -- why the output is invalid or missing
  stop_reason           text,
  input_tokens          integer     not null default 0, -- input that was not read from or written to the cache
  output_tokens         integer     not null default 0, -- thinking included
  thinking_tokens       integer     not null default 0,
  cache_read_tokens     integer     not null default 0,
  cache_write_5m_tokens integer     not null default 0,
  cache_write_1h_tokens integer     not null default 0,
  cost_usd              numeric(12, 6),               -- at list price, with the batch discount when it came from a batch
  sent_at               timestamptz not null default now(),
  finished_at           timestamptz,
  primary key (hn_comment_id, model, effort, prompt_version, schema_version)
);

create index extractions_batch_idx  on extractions (batch_id);
create index extractions_status_idx on extractions (status);
