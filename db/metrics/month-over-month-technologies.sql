-- title: Technologies that moved most, month over month
-- section: Month over month
-- about: Against the month before: the 8 technologies whose share of job posts rose most and the 8 whose share fell most, in percentage points. A technology needs 15 job posts in one of the two months.
-- filters: none
-- time: month
with monthly as (
  select f.month, technology, count(distinct f.hn_comment_id) as job_posts
  from role_facts f
  cross join lateral unnest(f.technologies) as technology
  group by f.month, technology
),
totals as (
  select month, count(distinct hn_comment_id) as job_posts from role_facts group by month
),
changes as (
  select n.month, names.technology,
         coalesce(cur.job_posts, 0)                          as job_posts,
         coalesce(prev.job_posts, 0)                         as job_posts_before,
         100.0 * coalesce(cur.job_posts, 0) / n.job_posts    as share,
         100.0 * coalesce(prev.job_posts, 0) / b.job_posts   as share_before
  from totals n
  join totals b on b.month = (n.month - interval '1 month')::date
  cross join (select distinct technology from monthly) names
  left join monthly cur on cur.month = n.month and cur.technology = names.technology
  left join monthly prev on prev.month = b.month and prev.technology = names.technology
  where greatest(coalesce(cur.job_posts, 0), coalesce(prev.job_posts, 0)) >= 15
),
ranked as (
  select *,
         share - share_before as change_points,
         row_number() over (partition by month order by share - share_before desc, technology) as up_rank,
         row_number() over (partition by month order by share - share_before asc, technology)  as down_rank
  from changes
)
select to_char(month, 'YYYY-MM')                                  as month,
       case when change_points > 0 then 'up' else 'down' end      as direction,
       case when change_points > 0 then up_rank else down_rank end as rank,
       technology, job_posts, job_posts_before,
       round(share, 1)                                            as share_pct,
       round(share_before, 1)                                     as share_before_pct,
       round(change_points, 1)                                    as change_points
from ranked
where (up_rank <= 8 and change_points > 0) or (down_rank <= 8 and change_points < 0)
order by 1, 2 desc, 3;
