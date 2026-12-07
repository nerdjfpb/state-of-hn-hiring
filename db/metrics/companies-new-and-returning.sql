-- title: New and returning companies per month
-- section: Market overview
-- about: Of the companies posting in a month, how many appear in the data for the first time and how many posted in an earlier month. The data starts in January 2025, so the first months count almost every company as new; read this chart from 2026 on.
-- filters: none
-- time: month
with company_months as (
  select distinct company_key, month from role_facts where company_key is not null
),
first_seen as (
  select company_key, min(month) as first_month from company_months group by company_key
)
select to_char(c.month, 'YYYY-MM')                      as month,
       count(*)                                         as companies,
       count(*) filter (where f.first_month = c.month)  as new_companies,
       count(*) filter (where f.first_month < c.month)  as returning_companies,
       count(l.company_key)                             as also_posted_the_month_before
from company_months c
join first_seen f on f.company_key = c.company_key
left join company_months l on l.company_key = c.company_key and l.month = (c.month - interval '1 month')::date
group by c.month
order by 1;
