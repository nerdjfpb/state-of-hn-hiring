-- title: AI work in roles, per month
-- section: AI
-- about: Each role is one of four: applied AI (builds with LLMs, agents or AI APIs), core ML (trains models or builds ML infrastructure), AI product only (the company sells AI but this role is not AI work), or none. Use the role family filter to see which kinds of role carry each signal.
-- filters: role_family, scope
-- time: month
select to_char(month, 'YYYY-MM')                                as month,
       coalesce(role_family, 'all')                             as role_family,
       coalesce(scope, 'all')                                   as scope,
       count(*)                                                 as roles,
       count(*) filter (where ai_signal = 'applied_ai')         as applied_ai,
       count(*) filter (where ai_signal = 'core_ml')            as core_ml,
       count(*) filter (where ai_signal = 'ai_product_only')    as ai_product_only,
       count(*) filter (where ai_signal = 'none')               as no_ai
from role_facts
group by month, cube (role_family, scope)
order by 1, 2, 3;
