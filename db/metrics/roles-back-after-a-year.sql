-- title: Roles listed again a year later
-- section: Year over year
-- about: The roles themselves: the same company listing the same title in the same month one year apart, with the HN comment of each year so both posts can be opened. A role that never closed, or one that opens every year.
-- filters: none
-- time: month
with listed as (
  select company_key,
         max(company_name)   as company_name,
         lower(title)        as title_key,
         min(title)          as title,
         month,
         min(hn_comment_id)  as hn_comment_id
  from role_facts
  where company_key is not null
  group by company_key, lower(title), month
)
select to_char(n.month, 'YYYY-MM')   as month,
       to_char(b.month, 'YYYY-MM')   as year_before,
       n.company_name,
       n.title,
       b.hn_comment_id               as post_year_before,
       n.hn_comment_id               as post
from listed n
join listed b on b.company_key = n.company_key
             and b.title_key = n.title_key
             and b.month = (n.month - interval '1 year')::date
order by 1, 3, 4;
