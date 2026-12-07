-- title: AI building blocks and libraries named in job posts
-- section: AI
-- about: Job posts that name each AI building block (AI agents, evals, RAG, MCP), LLMs in general, or a well-known AI library or provider, out of all job posts in the group. A technology counts for a post when one of its roles lists it or the post gives it as the company's stack.
-- filters: role_family, scope
-- time: period
with counted as (
  select f.period,
         coalesce(f.role_family, 'all')    as role_family,
         coalesce(f.scope, 'all')          as scope,
         technology,
         count(distinct f.hn_comment_id)   as job_posts
  from role_facts_by_period f
  cross join lateral unnest(f.technologies) as technology
  where technology in ('AI Agents', 'Evals', 'RAG', 'MCP', 'LLMs', 'LangChain', 'PyTorch', 'TensorFlow', 'Hugging Face', 'OpenAI', 'Anthropic', 'scikit-learn')
  group by f.period, cube (f.role_family, f.scope), technology
),
totals as (
  select period, coalesce(role_family, 'all') as role_family, coalesce(scope, 'all') as scope,
         count(distinct hn_comment_id) as job_posts
  from role_facts_by_period
  group by period, cube (role_family, scope)
)
select c.period, c.role_family, c.scope, c.technology, c.job_posts, t.job_posts as of_job_posts
from counted c
join totals t on t.period = c.period and t.role_family = c.role_family and t.scope = c.scope
order by 1, 2, 3, 5 desc, 4;
