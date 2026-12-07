-- title: Where remote roles can be done from
-- section: Work mode and geography
-- about: Of the roles that offer remote work: open worldwide, limited to a country or region, or with no region named in the post.
-- filters: role_family
-- time: month
select to_char(month, 'YYYY-MM')                                    as month,
       coalesce(role_family, 'all')                                 as role_family,
       count(*)                                                     as remote_roles,
       count(*) filter (where scope = 'remote_worldwide')           as worldwide,
       count(*) filter (where scope = 'remote_restricted')          as restricted,
       count(*) filter (where scope = 'remote_region_not_stated')   as region_not_stated
from role_facts
where offers_remote
group by month, cube (role_family)
order by 1, 2;
