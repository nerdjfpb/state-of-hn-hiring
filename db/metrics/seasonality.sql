-- title: Slow and busy months of the year
-- section: Year over year
-- about: For each calendar month, how its thread compares with the average month of its own year, averaged over every full year since 2012 (thread sizes, no model). -10 means the month is usually 10% smaller than the average month of its year. years_below counts the years in which it was below its year's average: a month that is below in nearly every year is a real seasonal dip.
-- filters: none
-- time: none
with full_years as (
  select extract(year from thread_month)::int as year, avg(top_level_comments) as average_month
  from threads
  group by 1
  having count(*) = 12 and bool_and(fetched_at - opened_at >= interval '14 days')
)
select extract(month from t.thread_month)::int                                     as month_of_year,
       to_char(t.thread_month, 'Mon')                                              as month_name,
       round(100 * avg(t.top_level_comments / y.average_month) - 100, 1)           as against_average_month_pct,
       round(100 * min(t.top_level_comments / y.average_month) - 100, 1)           as lowest_year_pct,
       round(100 * max(t.top_level_comments / y.average_month) - 100, 1)           as highest_year_pct,
       count(*) filter (where t.top_level_comments < y.average_month)              as years_below,
       count(*)                                                                    as years
from threads t
join full_years y on y.year = extract(year from t.thread_month)::int
group by 1, 2
order by 1;
