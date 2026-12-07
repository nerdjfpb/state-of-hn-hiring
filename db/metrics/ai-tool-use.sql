-- title: Job posts that talk about using AI tools at work
-- section: AI
-- about: Job posts that ask the candidate to work with AI tools such as coding assistants (required), or say the team uses or welcomes them (mentioned). A company that sells an AI product does not count by that alone.
-- filters: role_family, scope
-- time: month
select to_char(month, 'YYYY-MM')                                               as month,
       coalesce(role_family, 'all')                                            as role_family,
       coalesce(scope, 'all')                                                  as scope,
       count(distinct hn_comment_id)                                           as job_posts,
       count(distinct hn_comment_id) filter (where ai_tool_use = 'required')   as required,
       count(distinct hn_comment_id) filter (where ai_tool_use = 'mentioned')  as mentioned
from role_facts
group by month, cube (role_family, scope)
order by 1, 2, 3;
