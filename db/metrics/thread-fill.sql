-- title: How fast a thread fills
-- section: Year over year
-- about: The share of a thread's job posts that have arrived by the end of each day, averaged over the finished threads, with the slowest and the fastest thread. Use it to judge a thread that is still open: if 80% of posts usually arrive by day 4, a 4-day-old thread is likely to end about a quarter larger.
-- filters: none
-- time: none
with posts as (
  select distinct f.month, f.hn_comment_id, f.posted_at - t.opened_at as age
  from role_facts f
  join thread_months t on t.month = f.month
  where t.complete
),
per_thread as (
  select p.month, d.day,
         count(*) filter (where p.age <= d.day * interval '1 day')::numeric / count(*) as share
  from posts p
  cross join generate_series(1, 14) as d(day)
  group by p.month, d.day
)
select day,
       round(100 * avg(share), 1)   as arrived_pct,
       round(100 * min(share), 1)   as slowest_thread_pct,
       round(100 * max(share), 1)   as fastest_thread_pct,
       count(*)                     as threads
from per_thread
group by day
order by day;
