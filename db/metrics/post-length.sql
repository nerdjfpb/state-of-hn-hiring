-- title: Length of a job post, with the pay and without
-- section: Fun facts
-- about: The length of a job post in words: the median, the shortest and the longest. The posts that state the pay of at least one role are counted apart from the posts that state none. A word is anything between two spaces, so a link counts as one word; HTML tags are not counted.
-- filters: none
-- time: period
with lengths as (
  -- The text of the post without its HTML tags (the same rule as in post-words.sql).
  select p.thread_month as month,
         exists (select 1 from roles r where r.hn_comment_id = p.hn_comment_id and r.salary_disclosed) as shows_pay,
         array_length(regexp_split_to_array(trim(regexp_replace(w.text_html, '<[^>]+>', ' ', 'g')), '\s+'), 1) as words
  from posts p
  join raw_posts w on w.hn_comment_id = p.hn_comment_id
  where p.is_job_post
)
select t.period,
       l.shows_pay,
       count(*)                                                        as job_posts,
       round(percentile_cont(0.5) within group (order by l.words))::int as median_words,
       min(l.words)                                                    as shortest_words,
       max(l.words)                                                    as longest_words
from metric_periods t
join lengths l on l.month between t.first_month and t.last_month
group by t.period, l.shows_pay
order by 1, 2;
