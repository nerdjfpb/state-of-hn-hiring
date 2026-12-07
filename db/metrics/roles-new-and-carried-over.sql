-- title: New and carried-over roles per month
-- section: Market overview
-- about: A role is carried over when the same company listed the same title in the month before. Titles are compared as written, so a reworded title counts as new. January 2025 has no month before it, so all its roles count as new.
-- filters: role_family, scope
-- time: month
with listed as (
  select distinct company_key, lower(title) as title, month from role_facts where company_key is not null
)
select to_char(f.month, 'YYYY-MM')                   as month,
       coalesce(f.role_family, 'all')                as role_family,
       coalesce(f.scope, 'all')                      as scope,
       count(*)                                      as roles,
       count(*) filter (where b.title is not null)   as carried_over,
       count(*) filter (where b.title is null)       as new_roles
from role_facts f
left join listed b on b.company_key = f.company_key
                  and b.title = lower(f.title)
                  and b.month = (f.month - interval '1 month')::date
group by f.month, cube (f.role_family, f.scope)
order by 1, 2, 3;
