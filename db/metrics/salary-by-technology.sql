-- title: Pay by technology
-- section: Compensation
-- about: US dollars a year at the middle of the stated range, for roles that name each technology. The 25 technologies with the most salaries are kept in each group, and a technology needs at least 10 salaries. Pay follows the role and the company more than one technology, so read this as "roles that use X", not "what X pays".
-- filters: role_family, scope
-- time: period
with stats as (
  select f.period,
         coalesce(f.role_family, 'all')                                            as role_family,
         coalesce(f.scope, 'all')                                                  as scope,
         technology,
         count(*)                                                                  as roles_with_pay,
         round(percentile_cont(0.25) within group (order by f.salary_usd))::int   as p25_usd,
         round(percentile_cont(0.5) within group (order by f.salary_usd))::int    as median_usd,
         round(percentile_cont(0.75) within group (order by f.salary_usd))::int   as p75_usd
  from role_facts_by_period f
  cross join lateral unnest(f.technologies) as technology
  where f.salary_usd is not null
  group by f.period, cube (f.role_family, f.scope), technology
  having count(*) >= 10
),
ranked as (
  select *, row_number() over (partition by period, role_family, scope order by roles_with_pay desc, technology) as rank
  from stats
)
select period, role_family, scope, rank, technology, roles_with_pay, p25_usd, median_usd, p75_usd
from ranked
where rank <= 25
order by 1, 2, 3, 4;
