-- title: Remote, hybrid and onsite roles per month
-- section: Work mode and geography
-- about: How many roles offer each way of working. A role that offers two (remote or onsite) counts in both, so the three can add up to more than the number of roles.
-- filters: role_family
-- time: month
select to_char(month, 'YYYY-MM')                      as month,
       coalesce(role_family, 'all')                   as role_family,
       count(*)                                       as roles,
       count(*) filter (where offers_remote)          as remote,
       count(*) filter (where offers_hybrid)          as hybrid,
       count(*) filter (where offers_onsite)          as onsite,
       count(*) filter (where scope = 'not_stated')   as not_stated
from role_facts
group by month, cube (role_family)
order by 1, 2;
