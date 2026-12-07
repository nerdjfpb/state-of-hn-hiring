-- title: Pay by seniority
-- section: Compensation
-- about: US dollars a year at the middle of the stated range. A role open to two levels (senior or staff) counts in both. "not_stated" is a role whose post names no level. Groups with fewer than 5 salaries are left out.
-- filters: role_family, scope
-- time: period
select f.period,
       coalesce(f.role_family, 'all')                                            as role_family,
       coalesce(f.scope, 'all')                                                  as scope,
       level                                                                     as seniority,
       count(*)                                                                  as roles_with_pay,
       round(percentile_cont(0.25) within group (order by f.salary_usd))::int   as p25_usd,
       round(percentile_cont(0.5) within group (order by f.salary_usd))::int    as median_usd,
       round(percentile_cont(0.75) within group (order by f.salary_usd))::int   as p75_usd
from role_facts_by_period f
cross join lateral unnest(case when cardinality(f.seniority) = 0 then array['not_stated'] else f.seniority end) as level
where f.salary_usd is not null
group by f.period, cube (f.role_family, f.scope), level
having count(*) >= 5
order by 1, 2, 3, 4;
