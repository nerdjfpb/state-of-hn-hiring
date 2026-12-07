-- title: Visa sponsorship per month
-- section: Work mode and geography
-- about: Roles whose post says visa sponsorship is offered, says it is not, or says nothing. Most posts say nothing.
-- filters: role_family, scope
-- time: month
select to_char(month, 'YYYY-MM')                                  as month,
       coalesce(role_family, 'all')                               as role_family,
       coalesce(scope, 'all')                                     as scope,
       count(*)                                                   as roles,
       count(*) filter (where visa_sponsorship = 'yes')           as sponsors,
       count(*) filter (where visa_sponsorship = 'no')            as does_not_sponsor,
       count(*) filter (where visa_sponsorship = 'not_stated')    as not_stated
from role_facts
group by month, cube (role_family, scope)
order by 1, 2, 3;
