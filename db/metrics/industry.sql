-- title: Hiring by industry
-- section: Seniority and stage
-- about: Job posts, roles and companies by what the company does, as the post describes it. Every job post has exactly one industry.
-- filters: role_family, scope
-- time: period
select period,
       coalesce(role_family, 'all')     as role_family,
       coalesce(scope, 'all')           as scope,
       industry,
       count(distinct hn_comment_id)    as job_posts,
       count(*)                         as roles,
       count(distinct company_key)      as companies
from role_facts_by_period
group by period, cube (role_family, scope), industry
order by 1, 2, 3, job_posts desc, industry;
