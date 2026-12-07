-- title: Technologies requested together, by company stage
-- section: Technology
-- about: The 15 most common technology pairs for each funding stage, over all months. Most job posts state no stage, so the groups are small.
-- filters: none
-- time: none
with pairs as (
  select f.funding_stage, f.hn_comment_id, a.name as technology, b.name as with_technology
  from role_facts f
  cross join lateral unnest(f.technologies) as a(name)
  cross join lateral unnest(f.technologies) as b(name)
  where a.name < b.name and f.funding_stage <> 'not_stated'
),
counted as (
  select funding_stage, technology, with_technology, count(distinct hn_comment_id) as job_posts
  from pairs
  group by funding_stage, technology, with_technology
),
totals as (
  select funding_stage, count(distinct hn_comment_id) as job_posts
  from role_facts
  where funding_stage <> 'not_stated'
  group by funding_stage
),
ranked as (
  select *, row_number() over (partition by funding_stage order by job_posts desc, technology, with_technology) as rank
  from counted
)
select r.funding_stage, r.rank, r.technology, r.with_technology, r.job_posts, t.job_posts as of_job_posts
from ranked r
join totals t on t.funding_stage = r.funding_stage
where r.rank <= 15
order by 1, 2;
