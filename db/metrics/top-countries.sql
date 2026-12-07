-- title: Countries with the most roles
-- section: Work mode and geography
-- about: Roles tied to a place in each country. A role with offices in two countries counts in both. Roles with no place named (most fully remote roles) are in of_roles only.
-- filters: role_family, scope
-- time: period
with located as (
  select distinct f.period, f.hn_comment_id, f.position, f.role_family, f.scope, l.country
  from role_facts_by_period f
  join role_locations l on l.hn_comment_id = f.hn_comment_id and l.role_position = f.position
  where l.country is not null
),
counted as (
  select period, coalesce(role_family, 'all') as role_family, coalesce(scope, 'all') as scope, country, count(*) as roles
  from located
  group by period, cube (role_family, scope), country
),
totals as (
  select period, coalesce(role_family, 'all') as role_family, coalesce(scope, 'all') as scope, count(*) as roles
  from role_facts_by_period
  group by period, cube (role_family, scope)
),
ranked as (
  select *, row_number() over (partition by period, role_family, scope order by roles desc, country) as rank
  from counted
)
select r.period, r.role_family, r.scope, r.rank, r.country, r.roles, t.roles as of_roles
from ranked r
join totals t on t.period = r.period and t.role_family = r.role_family and t.scope = r.scope
where r.rank <= 20
order by 1, 2, 3, 4;
