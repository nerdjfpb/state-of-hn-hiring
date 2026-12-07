-- title: Pay by country
-- section: Compensation
-- about: US dollars a year at the middle of the stated range, for roles tied to a place in each country. A role with offices in two countries counts in both. Roles with no place named (most fully remote roles) are left out. Groups with fewer than 5 salaries are left out.
-- filters: role_family
-- time: period
with located as (
  select distinct f.period, f.hn_comment_id, f.position, f.role_family, f.salary_usd, l.country
  from role_facts_by_period f
  join role_locations l on l.hn_comment_id = f.hn_comment_id and l.role_position = f.position
  where l.country is not null and f.salary_usd is not null
)
select period,
       coalesce(role_family, 'all')                                            as role_family,
       country,
       count(*)                                                                as roles_with_pay,
       round(percentile_cont(0.25) within group (order by salary_usd))::int   as p25_usd,
       round(percentile_cont(0.5) within group (order by salary_usd))::int    as median_usd,
       round(percentile_cont(0.75) within group (order by salary_usd))::int   as p75_usd
from located
group by period, cube (role_family), country
having count(*) >= 5
order by 1, 2, 4 desc, 3;
