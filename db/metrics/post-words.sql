-- title: Words in the job posts
-- section: Fun facts
-- about: Job posts whose text contains each word or phrase, out of all job posts of the period. This is a plain search of the post as it was written, not the model's reading of it: a post counts once however often it says the word, and a word with two meanings counts for both. Capital and small letters are the same, except for MCP and RAG, which count only in capitals. The list of words is fixed here in the query.
-- filters: none
-- time: period
with words (word, pattern, exact_case) as (
  values
    -- How a post talks about AI.
    ('agentic',                   'agentic',                                            false),
    ('AI agents',                 '\mai[ -]agents?\M',                                  false),
    ('AI-assisted',               '\mai[ -]assisted\M',                                 false),
    ('AI-native',                 '\mai[ -]native\M',                                   false),
    ('applied AI',                '\mapplied ai\M',                                     false),
    ('ChatGPT',                   'chatgpt',                                            false),
    ('Claude Code',               'claude[ -]code',                                     false),
    ('coding agents',             '\mcoding agents?\M',                                 false),
    ('Copilot',                   'copilot',                                            false),
    ('deep learning',             '\mdeep learning\M',                                  false),
    ('evals',                     '\mevals?\M',                                         false),
    ('fine-tuning',               '\mfine[ -]?tun',                                     false),
    ('generative AI',             '\mgenerative ai\M|\mgen[ -]?ai\M',                   false),
    ('LLM',                       '\mllms?\M',                                          false),
    ('machine learning',          '\mmachine learning\M',                               false),
    ('MCP',                       '\mMCP\M',                                            true),
    ('prompt engineering',        '\mprompt engineer',                                  false),
    ('RAG',                       '\mRAG\M',                                            true),
    ('vibe coding',               '\mvibe[ -]cod',                                      false),
    -- How a post talks about the job.
    ('10x',                       '\m10x\M',                                            false),
    ('competitive salary',        '\mcompetitive (salary|compensation|pay)\M',          false),
    ('cracked',                   '\mcracked\M',                                        false),
    ('fast-paced',                '\mfast[ -]paced\M',                                  false),
    ('high agency',               '\mhigh[ -]agency\M',                                 false),
    ('mission',                   '\mmission\M',                                        false),
    ('ninja',                     '\mninjas?\M',                                        false),
    ('ownership',                 '\mownership\M',                                      false),
    ('passionate',                '\mpassionate',                                       false),
    ('rockstar',                  '\mrock ?stars?\M',                                   false),
    ('small team',                '\msmall team',                                       false),
    ('startup',                   '\mstart[ -]?ups?\M',                                 false),
    ('wear many hats',            '\mmany hats\M',                                      false),
    -- The roles.
    ('backend',                   '\mback[ -]?ends?\M',                                 false),
    ('data engineer',             '\mdata engineer',                                    false),
    ('designer',                  '\mdesigners?\M',                                     false),
    ('DevOps',                    '\mdevops\M',                                         false),
    ('forward deployed',          '\mforward[ -]deployed\M',                            false),
    ('founding',                  '\mfounding\M',                                       false),
    ('frontend',                  '\mfront[ -]?ends?\M',                                false),
    ('full stack',                '\mfull[ -]?stack\M',                                 false),
    ('generalist',                '\mgeneralists?\M',                                   false),
    ('member of technical staff', '\mmember of (the )?technical staff\M',               false),
    ('ML engineer',               '\mml engineer|\mmachine learning engineer',          false),
    ('product engineer',          '\mproduct engineer',                                 false),
    -- The terms.
    ('4-day week',                '\m(4|four)[ -]day (work ?)?week',                    false),
    ('equity',                    '\mequity\M',                                         false),
    ('fully remote',              '\mfully remote\M',                                   false),
    ('hybrid',                    '\mhybrid\M',                                         false),
    ('in person',                 '\min[ -]person\M',                                   false),
    ('LeetCode',                  'leetcode',                                           false),
    ('onsite',                    '\mon[ -]?site\M',                                    false),
    ('open source',               '\mopen[ -]source',                                   false),
    ('profitable',                '\mprofitab',                                         false),
    ('relocation',                '\mrelocat',                                          false),
    ('remote-first',              '\mremote[ -]first\M',                                false),
    ('take-home',                 '\mtake[ -]?home\M',                                  false),
    ('unlimited PTO',             '\munlimited (pto|vacation|time off)\M',              false),
    -- What the company does.
    ('blockchain or crypto',      '\mblockchain|\mcrypto(currenc(y|ies))?\M|\mweb3\M',  false),
    ('robotics',                  '\mrobot(s|ics?)?\M',                                 false)
),
-- The text of the post without its HTML tags, so a word inside a link's address does not count.
plain as (
  select p.thread_month as month,
         regexp_replace(w.text_html, '<[^>]+>', ' ', 'g') as body
  from posts p
  join raw_posts w on w.hn_comment_id = p.hn_comment_id
  where p.is_job_post
),
-- Kept as its own step (materialized), so each post is searched once for each word and not once more for every time range it falls in.
found as materialized (
  select b.month,
         w.word,
         case when w.exact_case then b.body ~ w.pattern else b.body ~* w.pattern end as has_word
  from plain b
  cross join words w
)
select t.period,
       f.word,
       count(*) filter (where f.has_word) as job_posts,
       count(*)                           as of_job_posts
from metric_periods t
join found f on f.month between t.first_month and t.last_month
group by t.period, f.word
order by 1, 2;
