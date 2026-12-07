-- title: Hiring, pay and remote work by company stage
-- section: Seniority and stage
-- about: Job posts, roles and companies for each funding stage the posts state, with the number of remote roles and the median pay (US dollars a year, shown when at least 5 roles give a salary). Most posts state no stage.
-- filters: role_family, scope
-- time: period
select period,
       coalesce(role_family, 'all')        as role_family,
       coalesce(scope, 'all')              as scope,
       funding_stage,
       count(distinct hn_comment_id)       as job_posts,
       count(*)                            as roles,
       count(distinct company_key)         as companies,
       count(*) filter (where offers_remote) as remote_roles,
       count(salary_usd)                   as roles_with_pay,
       case when count(salary_usd) >= 5
            then round(percentile_cont(0.5) within group (order by salary_usd))::int
       end                                 as median_usd
from role_facts_by_period
group by period, cube (role_family, scope), funding_stage
order by 1, 2, 3, 4;
