-- title: Pay by role family
-- section: Compensation
-- about: US dollars a year, taken at the middle of each role's stated range. The median is the middle role; a quarter of roles pay less than p25 and a quarter pay more than p75. Groups with fewer than 5 salaries are left out. The role_family "all" row is every role together.
-- filters: scope
-- time: period
select period,
       coalesce(scope, 'all')                                                  as scope,
       coalesce(role_family, 'all')                                            as role_family,
       count(*)                                                                as roles_with_pay,
       round(percentile_cont(0.25) within group (order by salary_usd))::int   as p25_usd,
       round(percentile_cont(0.5) within group (order by salary_usd))::int    as median_usd,
       round(percentile_cont(0.75) within group (order by salary_usd))::int   as p75_usd
from role_facts_by_period
where salary_usd is not null
group by period, cube (scope, role_family)
having count(*) >= 5
order by 1, 2, 3;
