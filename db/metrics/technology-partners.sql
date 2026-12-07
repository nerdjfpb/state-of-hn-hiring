-- title: What goes with each technology
-- section: Technology
-- about: For each of the 100 most requested technologies, the 12 technologies most often named for the same role. together_pct is the share of the first technology's job posts that also name the second. Pick a technology to see what is asked for with it.
-- filters: none
-- time: period
with periods as (
  select * from role_facts_by_period where period in ('all', 'last_12')
),
singles as (
  select f.period, technology, count(distinct f.hn_comment_id) as job_posts
  from periods f
  cross join lateral unnest(f.technologies) as technology
  group by f.period, technology
),
top as (
  select period, technology, job_posts,
         row_number() over (partition by period order by job_posts desc, technology) as technology_rank
  from singles
),
pairs as (
  select f.period, a.name as technology, b.name as with_technology, count(distinct f.hn_comment_id) as job_posts
  from periods f
  cross join lateral unnest(f.technologies) as a(name)
  cross join lateral unnest(f.technologies) as b(name)
  where a.name <> b.name
  group by f.period, a.name, b.name
),
ranked as (
  select p.*, t.technology_rank, t.job_posts as technology_job_posts,
         row_number() over (partition by p.period, p.technology order by p.job_posts desc, p.with_technology) as rank
  from pairs p
  join top t on t.period = p.period and t.technology = p.technology
  where t.technology_rank <= 100
)
select period, technology_rank, technology, technology_job_posts, rank, with_technology,
       job_posts as together_job_posts,
       round(100.0 * job_posts / technology_job_posts, 1) as together_pct
from ranked
where rank <= 12
order by 1, 2, 5;
