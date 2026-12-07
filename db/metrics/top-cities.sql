-- title: Cities with the most roles
-- section: Work mode and geography
-- about: Roles tied to each city, as the posts name it. Nearby cities are not grouped: Palo Alto and San Francisco are separate, and "Bay Area" is its own entry when a post writes it that way.
-- filters: role_family, scope
-- time: period
with located as (
  select distinct f.period, f.hn_comment_id, f.position, f.role_family, f.scope, l.city, l.country
  from role_facts_by_period f
  join role_locations l on l.hn_comment_id = f.hn_comment_id and l.role_position = f.position
  where l.city is not null
),
counted as (
  select period, coalesce(role_family, 'all') as role_family, coalesce(scope, 'all') as scope, city, country, count(*) as roles
  from located
  group by period, cube (role_family, scope), city, country
),
totals as (
  select period, coalesce(role_family, 'all') as role_family, coalesce(scope, 'all') as scope, count(*) as roles
  from role_facts_by_period
  group by period, cube (role_family, scope)
),
ranked as (
  select *, row_number() over (partition by period, role_family, scope order by roles desc, city, country) as rank
  from counted
)
select r.period, r.role_family, r.scope, r.rank, r.city, r.country, r.roles, t.roles as of_roles
from ranked r
join totals t on t.period = r.period and t.role_family = r.role_family and t.scope = r.scope
where r.rank <= 25
order by 1, 2, 3, 4;
