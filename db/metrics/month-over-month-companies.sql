-- title: Companies that appeared and dropped, month over month
-- section: Month over month
-- about: Against the month before: companies that posted this month and not last month (appeared), last month and not this month (dropped), and in both (stayed). The examples are the up to 10 companies of each group with the most active months. A month whose thread is still open has too many "dropped" companies: some have not posted yet.
-- filters: none
-- time: month
with company_months as (
  select distinct company_key, company_name, month from role_facts where company_key is not null
),
activity as (
  select company_key, count(*) as months_active from company_months group by company_key
),
month_pairs as (
  select distinct month, (month - interval '1 month')::date as month_before
  from company_months
  where (month - interval '1 month')::date in (select month from company_months)
),
moves as (
  select p.month, c.company_key, c.company_name, 'appeared' as change
  from month_pairs p
  join company_months c on c.month = p.month
  where not exists (select 1 from company_months b where b.company_key = c.company_key and b.month = p.month_before)
  union all
  select p.month, c.company_key, c.company_name, 'dropped'
  from month_pairs p
  join company_months c on c.month = p.month_before
  where not exists (select 1 from company_months n where n.company_key = c.company_key and n.month = p.month)
  union all
  select p.month, c.company_key, c.company_name, 'stayed'
  from month_pairs p
  join company_months c on c.month = p.month
  where exists (select 1 from company_months b where b.company_key = c.company_key and b.month = p.month_before)
),
ranked as (
  select m.*, row_number() over (partition by m.month, m.change order by a.months_active desc, m.company_name) as rank
  from moves m
  join activity a on a.company_key = m.company_key
)
select to_char(month, 'YYYY-MM')                                      as month,
       change,
       count(*)                                                       as companies,
       array_agg(company_name order by rank) filter (where rank <= 10) as examples
from ranked
group by month, change
order by 1, 2;
