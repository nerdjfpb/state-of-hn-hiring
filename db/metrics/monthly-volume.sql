-- title: Job posts, roles and companies per month
-- section: Market overview
-- about: The size of each monthly thread: job posts, the roles they list, and the different companies that posted. The newest month keeps growing until its thread is 14 days old.
-- filters: role_family, scope
-- time: month
select to_char(month, 'YYYY-MM')      as month,
       coalesce(role_family, 'all')   as role_family,
       coalesce(scope, 'all')         as scope,
       count(distinct hn_comment_id)  as job_posts,
       count(*)                       as roles,
       count(distinct company_key)    as companies
from role_facts
group by month, cube (role_family, scope)
order by 1, 2, 3;
