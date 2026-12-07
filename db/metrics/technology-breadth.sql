-- title: How many technologies a job post names
-- section: Technology
-- about: For each group of job posts: how many name at least one technology, how many technology names they give in all (each name once per post), and how many different technologies appear.
-- filters: role_family, scope
-- time: period
with named as (
  select f.period,
         coalesce(f.role_family, 'all')                  as role_family,
         coalesce(f.scope, 'all')                        as scope,
         count(distinct f.hn_comment_id)                 as posts_naming_any,
         count(distinct (f.hn_comment_id, technology))   as names_given,
         count(distinct technology)                      as technologies
  from role_facts_by_period f
  cross join lateral unnest(f.technologies) as technology
  group by f.period, cube (f.role_family, f.scope)
),
totals as (
  select period, coalesce(role_family, 'all') as role_family, coalesce(scope, 'all') as scope,
         count(distinct hn_comment_id) as job_posts
  from role_facts_by_period
  group by period, cube (role_family, scope)
)
select t.period, t.role_family, t.scope, t.job_posts,
       coalesce(n.posts_naming_any, 0) as posts_naming_any,
       coalesce(n.names_given, 0)      as names_given,
       coalesce(n.technologies, 0)     as technologies
from totals t
left join named n on n.period = t.period and n.role_family = t.role_family and n.scope = t.scope
order by 1, 2, 3;
