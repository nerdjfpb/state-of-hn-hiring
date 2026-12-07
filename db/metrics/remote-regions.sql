-- title: Regions that restricted remote roles are open to
-- section: Work mode and geography
-- about: For remote roles limited to a country or region, the places they name. A role open to two regions counts in both. Regions are country codes or names such as EUROPE and LATAM.
-- filters: role_family
-- time: period
with regions as (
  select period, coalesce(role_family, 'all') as role_family, region, count(*) as roles
  from role_facts_by_period
  cross join lateral unnest(remote_regions) as region
  where scope = 'remote_restricted'
  group by period, cube (role_family), region
),
totals as (
  select period, coalesce(role_family, 'all') as role_family, count(*) as roles
  from role_facts_by_period
  where scope = 'remote_restricted'
  group by period, cube (role_family)
),
ranked as (
  select *, row_number() over (partition by period, role_family order by roles desc, region) as rank
  from regions
)
select r.period, r.role_family, r.rank, r.region, r.roles, t.roles as of_roles
from ranked r
join totals t on t.period = r.period and t.role_family = r.role_family
where r.rank <= 15
order by 1, 2, 3;
