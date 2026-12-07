-- title: Companies that post again and again
-- section: Company behaviour
-- about: For every company that posted in at least 2 months: the months it was active, its job posts and roles, how many roles state pay, how many of its posts repeat an earlier post of its own word for word, and the title it listed in the most months. These are facts about the posts, not a judgement of the company.
-- filters: none
-- time: none
with company_posts as (
  select distinct f.company_key, f.company_name, f.hn_comment_id, f.month, raw.text_hash
  from role_facts f
  join raw_posts raw on raw.hn_comment_id = f.hn_comment_id
  where f.company_key is not null
),
per_company as (
  select company_key,
         max(company_name)                    as company_name,
         count(distinct month)                as months_active,
         min(month)                           as first_month,
         max(month)                           as last_month,
         count(*)                             as job_posts,
         count(*) - count(distinct text_hash) as identical_reposts
  from company_posts
  group by company_key
),
role_stats as (
  select company_key, count(*) as roles, count(*) filter (where salary_disclosed) as roles_with_pay
  from role_facts
  where company_key is not null
  group by company_key
),
titles as (
  select company_key, lower(title) as title_key, min(title) as title, count(distinct month) as months
  from role_facts
  where company_key is not null
  group by company_key, lower(title)
),
longest as (
  select distinct on (company_key) company_key, title, months
  from titles
  order by company_key, months desc, title
)
select c.company_key, c.company_name, c.months_active,
       (select count(distinct month) from role_facts) as of_months,
       to_char(c.first_month, 'YYYY-MM')              as first_month,
       to_char(c.last_month, 'YYYY-MM')               as last_month,
       c.job_posts, r.roles, r.roles_with_pay, c.identical_reposts,
       l.title                                        as longest_listed_title,
       l.months                                       as longest_listed_months
from per_company c
join role_stats r on r.company_key = c.company_key
join longest l on l.company_key = c.company_key
where c.months_active >= 2
order by c.months_active desc, c.job_posts desc, c.company_key;
