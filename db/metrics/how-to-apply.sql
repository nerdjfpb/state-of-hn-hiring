-- title: How a job post asks you to apply
-- section: Fun facts
-- about: Job posts by the way to apply they give: an email address (direct_email), a link to a form or a careers page (application_link), both, or neither (not_stated). The model reads this from each post.
-- filters: none
-- time: period
select t.period,
       p.contact_type,
       count(*) as job_posts
from metric_periods t
join posts p on p.thread_month between t.first_month and t.last_month
where p.is_job_post
group by t.period, p.contact_type
order by 1, 2;
