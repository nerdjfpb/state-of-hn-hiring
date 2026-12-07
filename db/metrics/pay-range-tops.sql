-- title: The highest pay figure of a role, in bands
-- section: Fun facts
-- about: Roles whose pay can be compared in US dollars a year, by the highest figure the post gives for the role: the top of a range, or the one figure when there is no range. Each band is named by where it starts (0 is under $100K, 300000 is $300K or more), with the highest figure found in it. A role that is listed again in a later month counts once in a period (same company, same title, same figure), so a company that repeats one well-paid role every month does not fill the top band alone. The pay page counts every listing.
-- filters: none
-- time: period
with tops as (
  -- "distinct" is what makes a repeated role count once. A post with no company name stands for itself.
  select distinct f.period,
         coalesce(f.company_key, f.hn_comment_id::text) as company,
         lower(r.title)                                 as title,
         greatest(r.salary_min_usd, r.salary_max_usd)   as top_usd
  from role_facts_by_period f
  join roles r on r.hn_comment_id = f.hn_comment_id and r.position = f.position
  where r.salary_min_usd is not null or r.salary_max_usd is not null
)
select period,
       case when top_usd < 100000 then 0
            else least((top_usd / 50000) * 50000, 300000)
       end            as from_usd,
       count(*)       as roles,
       max(top_usd)   as highest_usd
from tops
group by 1, 2
order by 1, 2;
