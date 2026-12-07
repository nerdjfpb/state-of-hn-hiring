-- title: Roles that state their pay, per month
-- section: Compensation
-- about: How many roles give a salary figure, and how many of those can be compared in US dollars a year (hourly and daily rates cannot). Equity is counted when the post mentions it for the role.
-- filters: role_family, scope
-- time: month
select to_char(month, 'YYYY-MM')                        as month,
       coalesce(role_family, 'all')                     as role_family,
       coalesce(scope, 'all')                           as scope,
       count(*)                                         as roles,
       count(*) filter (where salary_disclosed)         as with_pay,
       count(salary_usd)                                as with_yearly_usd,
       count(*) filter (where equity_mentioned)         as mention_equity
from role_facts
group by month, cube (role_family, scope)
order by 1, 2, 3;
