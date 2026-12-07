-- title: Technologies requested together
-- section: Technology
-- about: Pairs of technologies named for the same role, counted in job posts. The 25 most common pairs are kept in each group.
-- filters: role_family, scope
-- time: period
with pairs as (
  select f.period, f.hn_comment_id, f.role_family, f.scope, a.name as technology, b.name as with_technology
  from role_facts_by_period f
  cross join lateral unnest(f.technologies) as a(name)
  cross join lateral unnest(f.technologies) as b(name)
  where a.name < b.name
),
counted as (
  select period, coalesce(role_family, 'all') as role_family, coalesce(scope, 'all') as scope,
         technology, with_technology, count(distinct hn_comment_id) as job_posts
  from pairs
  group by period, cube (role_family, scope), technology, with_technology
),
ranked as (
  select *, row_number() over (partition by period, role_family, scope order by job_posts desc, technology, with_technology) as rank
  from counted
)
select period, role_family, scope, rank, technology, with_technology, job_posts
from ranked
where rank <= 25
order by 1, 2, 3, 4;
