-- title: Pay and remote work by kind of AI role
-- section: AI
-- about: For applied AI roles, core ML roles, AI-product-only roles and roles with no AI signal: how many offer remote work, how many name a salary, and the median pay in US dollars a year at the middle of the stated range. A median is given when the group has at least 5 salaries.
-- filters: role_family
-- time: period
select period,
       coalesce(role_family, 'all')                                   as role_family,
       ai_signal,
       count(*)                                                       as roles,
       count(*) filter (where offers_remote)                          as remote_roles,
       count(*) filter (where salary_usd is not null)                 as roles_with_pay,
       case when count(*) filter (where salary_usd is not null) >= 5
            then round(percentile_cont(0.5) within group (order by salary_usd) filter (where salary_usd is not null))::int
       end                                                            as median_usd
from role_facts_by_period
group by period, cube (role_family), ai_signal
order by 1, 2, 3;
