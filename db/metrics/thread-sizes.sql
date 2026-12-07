-- title: Thread size since 2011
-- section: Year over year
-- about: The number of top-level comments in every "Who is hiring?" thread since 2011, as HN reports it. No model is involved. It includes deleted comments and the few that are not job posts, so it runs a little above the job-post counts of 2025 and 2026. complete is false while the thread is still open.
-- filters: none
-- time: month
select to_char(thread_month, 'YYYY-MM')                    as month,
       top_level_comments,
       fetched_at - opened_at >= interval '14 days'        as complete
from threads
order by 1;
