-- title: Roles and the technologies they name
-- section: Skill gap
-- about: One row for each role of the two newest years that names a technology: its year, kind of role, work mode, pay, technologies and company. The skill gap page checks a stack against these rows in the browser, so no visitor causes a query. A technology counts for a role when the role lists it (required or nice to have) or the post gives it as the company's stack. Pay is in US dollars a year, the middle of the range, and empty when the role states none. The company is a number that only tells one company from another (the page counts companies, it does not name them); it is empty when the post names no company.
-- filters: none
-- time: none
with newest as (
  select date_trunc('year', max(month))::date as year_start from role_facts
),
picked as (
  select f.*
  from role_facts f
  cross join newest n
  where f.month >= n.year_start - interval '1 year'
    and cardinality(f.technologies) > 0
)
select to_char(p.month, 'YYYY') as year,
       p.role_family,
       p.scope,
       p.salary_usd,
       p.technologies,
       case when p.company_key is null then null
            else (dense_rank() over (order by p.company_key))::int
       end as company
from picked p
order by p.month, p.hn_comment_id, p.position;
