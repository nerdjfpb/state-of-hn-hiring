-- title: Company hiring timeline
-- section: Company behaviour
-- about: One row per company and month it posted in, for companies active in at least 3 months: job posts, roles, how the roles can be worked, how many state pay, and the technologies named that month (up to 20, in alphabetical order). A month with no row is a month the company did not post. Company names are in "Companies that post again and again".
-- filters: none
-- time: month
with active as (
  select company_key
  from role_facts
  where company_key is not null
  group by company_key
  having count(distinct month) >= 3
),
stacks as (
  select f.company_key, f.month, array_agg(distinct name order by name) as technologies
  from role_facts f
  cross join lateral unnest(f.technologies) as name
  where f.company_key in (select company_key from active)
  group by f.company_key, f.month
)
select f.company_key,
       to_char(f.month, 'YYYY-MM')                    as month,
       count(distinct f.hn_comment_id)                as job_posts,
       count(*)                                       as roles,
       count(*) filter (where f.offers_remote)        as remote_roles,
       count(*) filter (where f.offers_hybrid)        as hybrid_roles,
       count(*) filter (where f.offers_onsite)        as onsite_roles,
       count(*) filter (where f.salary_disclosed)     as roles_with_pay,
       coalesce((max(s.technologies))[1:20], '{}')    as technologies
from role_facts f
left join stacks s on s.company_key = f.company_key and s.month = f.month
where f.company_key in (select company_key from active)
group by f.company_key, f.month
order by 1, 2;
