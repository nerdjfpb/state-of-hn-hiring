-- title: This month against the same month last year
-- section: Year over year
-- about: Each month beside the same month a year earlier, so the season is the same on both sides. A thread takes posts for about 14 days. When the newer thread is younger than that (complete is false), both sides count only the posts of their first hours_compared hours, so a young thread is not compared with a finished one. For a finished thread hours_compared is empty and every post counts.
-- filters: role_family, scope
-- time: month
with month_pairs as (
  select t.month, y.month as year_before, t.opened_at, y.opened_at as opened_year_before, t.open_for, t.complete
  from thread_months t
  join thread_months y on y.month = (t.month - interval '1 year')::date
)
select to_char(p.month, 'YYYY-MM')                                                    as month,
       to_char(p.year_before, 'YYYY-MM')                                              as year_before,
       coalesce(f.role_family, 'all')                                                 as role_family,
       coalesce(f.scope, 'all')                                                       as scope,
       case when not p.complete then round(extract(epoch from p.open_for) / 3600)::int end as hours_compared,
       p.complete,
       count(distinct f.hn_comment_id) filter (where f.month = p.month)               as job_posts,
       count(distinct f.hn_comment_id) filter (where f.month = p.year_before)         as job_posts_year_before,
       count(*) filter (where f.month = p.month)                                      as roles,
       count(*) filter (where f.month = p.year_before)                                as roles_year_before,
       count(distinct f.company_key) filter (where f.month = p.month)                 as companies,
       count(distinct f.company_key) filter (where f.month = p.year_before)           as companies_year_before
from month_pairs p
join role_facts f
  on (f.month = p.month and (p.complete or f.posted_at - p.opened_at <= p.open_for))
  or (f.month = p.year_before and (p.complete or f.posted_at - p.opened_year_before <= p.open_for))
group by p.month, p.year_before, p.open_for, p.complete, cube (f.role_family, f.scope)
order by 1, 3, 4;
