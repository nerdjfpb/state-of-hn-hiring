-- title: Technologies that go with each AI signal
-- section: AI
-- about: The 20 technologies named most in job posts with applied AI roles, core ML roles, AI-product-only roles and roles with no AI signal.
-- filters: none
-- time: period
with counted as (
  select f.period, f.ai_signal, technology, count(distinct f.hn_comment_id) as job_posts
  from role_facts_by_period f
  cross join lateral unnest(f.technologies) as technology
  group by f.period, f.ai_signal, technology
),
totals as (
  select period, ai_signal, count(distinct hn_comment_id) as job_posts
  from role_facts_by_period
  group by period, ai_signal
),
ranked as (
  select *, row_number() over (partition by period, ai_signal order by job_posts desc, technology) as rank
  from counted
)
select r.period, r.ai_signal, r.rank, r.technology, r.job_posts, t.job_posts as of_job_posts
from ranked r
join totals t on t.period = r.period and t.ai_signal = r.ai_signal
where r.rank <= 20
order by 1, 2, 3;
