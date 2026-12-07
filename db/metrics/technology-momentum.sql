-- title: Technology momentum
-- section: Technology
-- about: For each technology over the newest 12 months: its share of job posts in the newest 6 months against the 6 months before (growth), how many of its roles are remote, and the median pay of its roles. Momentum is growth times median pay in units of $100,000, so a technology that grows and pays well ranks first. A technology needs 30 job posts in the 12 months, because growth worked out from fewer posts is mostly chance. The same rows feed the side-by-side comparison of two technologies.
-- filters: role_family, scope
-- time: none
with bounds as (
  select max(month) as newest from role_facts
),
recent_roles as (  -- the newest 12 months, where "recent" marks the newest 6 of them
  select f.*, f.month > (b.newest - interval '6 months')::date as recent
  from role_facts f
  cross join bounds b
  where f.month > (b.newest - interval '12 months')::date
),
totals as (
  select coalesce(role_family, 'all') as role_family, coalesce(scope, 'all') as scope,
         count(distinct hn_comment_id) filter (where recent)      as recent_posts,
         count(distinct hn_comment_id) filter (where not recent)  as earlier_posts
  from recent_roles
  group by cube (role_family, scope)
),
stats as (
  select coalesce(f.role_family, 'all')                                          as role_family,
         coalesce(f.scope, 'all')                                                as scope,
         technology,
         count(distinct f.hn_comment_id)                                         as job_posts,
         count(distinct f.hn_comment_id) filter (where f.recent)                 as recent_posts,
         count(distinct f.hn_comment_id) filter (where not f.recent)             as earlier_posts,
         count(*)                                                                as roles,
         count(*) filter (where f.offers_remote)                                 as remote_roles,
         count(*) filter (where f.scope = 'remote_worldwide')                    as worldwide_roles,
         count(f.salary_usd)                                                     as roles_with_pay,
         round(percentile_cont(0.5) within group (order by f.salary_usd))::int   as median_usd
  from recent_roles f
  cross join lateral unnest(f.technologies) as technology
  group by cube (f.role_family, f.scope), technology
  having count(distinct f.hn_comment_id) >= 30
),
shares as (
  select s.*,
         100.0 * s.recent_posts / nullif(t.recent_posts, 0)    as recent_share,
         100.0 * s.earlier_posts / nullif(t.earlier_posts, 0)  as earlier_share
  from stats s
  join totals t on t.role_family = s.role_family and t.scope = s.scope
)
select role_family, scope, technology, job_posts,
       round(recent_share, 2)                                              as recent_share_pct,
       round(earlier_share, 2)                                             as earlier_share_pct,
       round(100.0 * (recent_share / nullif(earlier_share, 0) - 1), 1)     as growth_pct,
       round(100.0 * remote_roles / roles, 1)                              as remote_roles_pct,
       round(100.0 * worldwide_roles / roles, 1)                           as worldwide_remote_roles_pct,
       roles_with_pay,
       case when roles_with_pay >= 5 then median_usd end                   as median_usd,
       case when roles_with_pay >= 5
            then round((recent_share / nullif(earlier_share, 0) - 1) * median_usd / 1000.0, 1)
       end                                                                 as momentum
from shares
order by 1, 2, job_posts desc, technology;
