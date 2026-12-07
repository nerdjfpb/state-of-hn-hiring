-- title: Pay by remote scope
-- section: Compensation
-- about: US dollars a year at the middle of the stated range, for remote roles open worldwide, remote roles limited to a region, and onsite or hybrid roles. Groups with fewer than 5 salaries are left out.
-- filters: role_family
-- time: period
select period,
       coalesce(role_family, 'all')                                            as role_family,
       scope                                                                   as work_scope,
       count(*)                                                                as roles_with_pay,
       round(percentile_cont(0.25) within group (order by salary_usd))::int   as p25_usd,
       round(percentile_cont(0.5) within group (order by salary_usd))::int    as median_usd,
       round(percentile_cont(0.75) within group (order by salary_usd))::int   as p75_usd
from role_facts_by_period
where salary_usd is not null
group by period, cube (role_family), scope
having count(*) >= 5
order by 1, 2, 3;
