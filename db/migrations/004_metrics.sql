-- Step 8: what the metric queries in db/metrics read from.
--
-- Three views and one small table. A view is a saved query: it stores no rows and
-- always shows the current data, so the rules below are written once and every
-- chart query uses the same ones.

-- One row per role of a job post, with the fields of its post beside it.
create view role_facts as
select
  r.hn_comment_id,
  r.position,
  p.thread_month                as month,
  raw.posted_at,
  p.company_key,
  p.company_name,
  r.title,
  r.role_family,
  -- The "remote scope" filter of the dashboard. Every role is in exactly one group.
  -- A role that offers remote and onsite counts as remote: the filter asks "can this be done remotely?".
  case
    when 'remote' = any (r.work_modes) and r.remote_scope = 'worldwide'  then 'remote_worldwide'
    when 'remote' = any (r.work_modes) and r.remote_scope = 'restricted' then 'remote_restricted'
    when 'remote' = any (r.work_modes)                                   then 'remote_region_not_stated'
    when cardinality(r.work_modes) > 0                                   then 'onsite_or_hybrid'
    else 'not_stated'
  end                           as scope,
  'remote' = any (r.work_modes) as offers_remote,
  'hybrid' = any (r.work_modes) as offers_hybrid,
  'onsite' = any (r.work_modes) as offers_onsite,
  r.remote_regions,
  r.seniority,
  r.employment_types,
  r.visa_sponsorship,
  r.salary_disclosed,
  -- One pay figure per role, in US dollars a year: the middle of the range, or the one end that is given.
  coalesce((r.salary_min_usd + r.salary_max_usd) / 2, r.salary_min_usd, r.salary_max_usd) as salary_usd,
  r.equity_mentioned,
  r.ai_signal,
  p.ai_tool_use,
  p.funding_stage,
  p.industry,
  -- The role's own technologies and the stack the post gives for the whole company.
  array(
    select distinct name
    from unnest(r.stack_required || r.stack_nice_to_have || p.company_stack) as name
    order by name
  )                             as technologies
from roles r
join posts p on p.hn_comment_id = r.hn_comment_id
left join raw_posts raw on raw.hn_comment_id = r.hn_comment_id
where p.is_job_post;

-- The time ranges of the ranking charts: all months, each calendar year, and the newest 12 and 6 months.
create view metric_periods as
with months as (select distinct thread_month as month from posts),
     newest as (select max(month) as month from months)
select 'all' as period, min(month) as first_month, max(month) as last_month from months
union all
select to_char(month, 'YYYY'), min(month), max(month) from months group by to_char(month, 'YYYY')
union all
select 'last_12', (month - interval '11 months')::date, month from newest
union all
select 'last_6', (month - interval '5 months')::date, month from newest;

-- Every role once for each period it falls in, so a ranking chart can group by period.
create view role_facts_by_period as
select p.period, f.*
from metric_periods p
join role_facts f on f.month between p.first_month and p.last_month;

-- One row per monthly thread in the data: when it opened and how long it had been open at the last ingest.
-- HN closes a thread to new comments after 14 days, so a thread that old is complete.
create view thread_months as
with ingest as (select max(last_seen_at) as as_of from raw_posts)
select
  r.thread_month                                              as month,
  min(r.posted_at)                                            as opened_at,
  least(interval '14 days', ingest.as_of - min(r.posted_at))  as open_for,
  ingest.as_of - min(r.posted_at) >= interval '14 days'       as complete
from raw_posts r
cross join ingest
group by r.thread_month, ingest.as_of;

-- The size of every "Who is hiring?" thread since 2011, filled by `pnpm threads:fetch`.
-- No model is involved: it is the number of top-level comments HN reports for the thread.
create table threads (
  thread_id          bigint      primary key,
  thread_month       date        not null unique,
  title              text        not null,
  opened_at          timestamptz not null,
  top_level_comments integer     not null,  -- includes deleted and dead comments
  fetched_at         timestamptz not null default now()
);
