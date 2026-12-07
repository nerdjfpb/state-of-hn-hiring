-- title: Most requested technologies
-- section: Technology
-- about: Job posts that name each technology, out of all job posts in the group. A technology counts for a role when the role lists it (required or nice to have) or the post gives it as the company's stack. The top 30 are kept in each group.
-- filters: role_family, scope
-- time: period
with counted as (
  select f.period,
         coalesce(f.role_family, 'all')    as role_family,
         coalesce(f.scope, 'all')          as scope,
         technology,
         count(distinct f.hn_comment_id)   as job_posts,
         count(*)                          as roles
  from role_facts_by_period f
  cross join lateral unnest(f.technologies) as technology
  group by f.period, cube (f.role_family, f.scope), technology
),
totals as (
  select period, coalesce(role_family, 'all') as role_family, coalesce(scope, 'all') as scope,
         count(distinct hn_comment_id) as job_posts, count(*) as roles
  from role_facts_by_period
  group by period, cube (role_family, scope)
),
ranked as (
  select *, row_number() over (partition by period, role_family, scope order by job_posts desc, technology) as rank
  from counted
)
select r.period, r.role_family, r.scope, r.rank, r.technology,
       r.job_posts, t.job_posts as of_job_posts, r.roles, t.roles as of_roles
from ranked r
join totals t on t.period = r.period and t.role_family = r.role_family and t.scope = r.scope
where r.rank <= 30
order by 1, 2, 3, 4;
