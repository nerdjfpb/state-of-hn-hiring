-- title: Pay per quarter
-- section: Compensation
-- about: US dollars a year at the middle of the stated range, by the quarter the role was posted in. Quarters are used because one month has too few salaries. Groups with fewer than 5 salaries are left out.
-- filters: role_family, scope
-- time: quarter
select to_char(date_trunc('quarter', month), 'YYYY-"Q"Q')                      as quarter,
       coalesce(role_family, 'all')                                            as role_family,
       coalesce(scope, 'all')                                                  as scope,
       count(*)                                                                as roles_with_pay,
       round(percentile_cont(0.25) within group (order by salary_usd))::int   as p25_usd,
       round(percentile_cont(0.5) within group (order by salary_usd))::int    as median_usd,
       round(percentile_cont(0.75) within group (order by salary_usd))::int   as p75_usd
from role_facts
where salary_usd is not null
group by date_trunc('quarter', month), cube (role_family, scope)
having count(*) >= 5
order by 1, 2, 3;
