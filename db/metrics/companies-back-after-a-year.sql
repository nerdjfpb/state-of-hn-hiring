-- title: Who is back a year later
-- section: Year over year
-- about: Of the companies that posted in a month, how many posted again in the same month a year later, and how many at any time in the 12 months after. The same for roles: a role is "still listed" when the same company lists the same title in the same month a year later. Titles are compared as written, so this is a lower limit. complete is false while the newer thread is still open.
-- filters: none
-- time: month
with company_months as (
  select distinct company_key, month from role_facts where company_key is not null
),
titles as (
  select distinct company_key, lower(title) as title, month from role_facts where company_key is not null
),
month_pairs as (
  select t.month, y.month as year_before, t.complete
  from thread_months t
  join thread_months y on y.month = (t.month - interval '1 year')::date
),
companies as (
  select p.month,
         count(*) as companies_year_before,
         count(*) filter (where exists (
           select 1 from company_months s where s.company_key = b.company_key and s.month = p.month)) as back_same_month,
         count(*) filter (where exists (
           select 1 from company_months s where s.company_key = b.company_key and s.month > p.year_before and s.month <= p.month)) as back_within_12_months
  from month_pairs p
  join company_months b on b.month = p.year_before
  group by p.month
),
roles as (
  select p.month,
         count(*) as roles_year_before,
         count(*) filter (where exists (
           select 1 from titles s where s.company_key = b.company_key and s.title = b.title and s.month = p.month)) as roles_still_listed
  from month_pairs p
  join titles b on b.month = p.year_before
  group by p.month
)
select to_char(p.month, 'YYYY-MM')                                          as month,
       to_char(p.year_before, 'YYYY-MM')                                    as year_before,
       p.complete,
       c.companies_year_before,
       c.back_same_month,
       round(100.0 * c.back_same_month / c.companies_year_before, 1)        as back_same_month_pct,
       c.back_within_12_months,
       round(100.0 * c.back_within_12_months / c.companies_year_before, 1)  as back_within_12_months_pct,
       r.roles_year_before,
       r.roles_still_listed,
       round(100.0 * r.roles_still_listed / r.roles_year_before, 1)         as roles_still_listed_pct
from month_pairs p
join companies c on c.month = p.month
join roles r on r.month = p.month
order by 1;
