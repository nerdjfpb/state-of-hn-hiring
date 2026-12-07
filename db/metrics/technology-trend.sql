-- title: Technologies month by month
-- section: Technology
-- about: Job posts naming each of the 40 most requested technologies, per month, out of all job posts in the group. A month with no post for a technology has no row: read a missing row as zero.
-- filters: role_family, scope
-- time: month
with top as (
  select technology
  from role_facts
  cross join lateral unnest(technologies) as technology
  group by technology
  order by count(distinct hn_comment_id) desc, technology
  limit 40
),
counted as (
  select f.month,
         coalesce(f.role_family, 'all')    as role_family,
         coalesce(f.scope, 'all')          as scope,
         technology,
         count(distinct f.hn_comment_id)   as job_posts
  from role_facts f
  cross join lateral unnest(f.technologies) as technology
  where technology in (select technology from top)
  group by f.month, cube (f.role_family, f.scope), technology
),
totals as (
  select month, coalesce(role_family, 'all') as role_family, coalesce(scope, 'all') as scope,
         count(distinct hn_comment_id) as job_posts
  from role_facts
  group by month, cube (role_family, scope)
)
select to_char(c.month, 'YYYY-MM') as month, c.role_family, c.scope, c.technology,
       c.job_posts, t.job_posts as of_job_posts
from counted c
join totals t on t.month = c.month and t.role_family = c.role_family and t.scope = c.scope
order by 1, 2, 3, 4;
