-- title: Seniority of roles, per month
-- section: Seniority and stage
-- about: Roles by the level words in the post. A role open to two levels counts in both. About half of all roles name no level and are in not_stated.
-- filters: role_family, scope
-- time: month
select to_char(month, 'YYYY-MM')                                      as month,
       coalesce(role_family, 'all')                                   as role_family,
       coalesce(scope, 'all')                                         as scope,
       count(*)                                                       as roles,
       count(*) filter (where 'intern' = any (seniority))             as intern,
       count(*) filter (where 'junior' = any (seniority))             as junior,
       count(*) filter (where 'mid' = any (seniority))                as mid,
       count(*) filter (where 'senior' = any (seniority))             as senior,
       count(*) filter (where 'staff_plus' = any (seniority))         as staff_plus,
       count(*) filter (where 'lead_manager' = any (seniority))       as lead_manager,
       count(*) filter (where cardinality(seniority) = 0)             as not_stated
from role_facts
group by month, cube (role_family, scope)
order by 1, 2, 3;
