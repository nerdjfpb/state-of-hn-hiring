-- title: Years of experience a role asks for
-- section: Fun facts
-- about: Roles by the least number of years of experience their post asks for. "5+ years" and "at least 5 years" both count as 5, and ten or more are one group. Most roles name no number: they are the row where `years` is empty.
-- filters: none
-- time: period
select f.period,
       -- least() skips an empty value, so a role with no number must be kept empty by hand: without this line it would land in the group of ten.
       case when r.years_experience_min is not null then least(r.years_experience_min, 10)::int end as years,
       count(*) as roles
from role_facts_by_period f
join roles r on r.hn_comment_id = f.hn_comment_id and r.position = f.position
group by 1, 2
order by 1, 2 nulls last;
