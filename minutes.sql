-- Independent check. Expand visits into individual minutes in a 90-minute class.
WITH RECURSIVE clock(m) AS (
  SELECT 0 UNION ALL SELECT m+1 FROM clock WHERE m<89
),
v AS (
  SELECT DISTINCT team||seat AS k, event, start, finish
  FROM visits WHERE loaded <= :cut
),
w AS (
  SELECT k,event,COUNT(*) AS versions
  FROM v GROUP BY k,event
),
covered AS (
  SELECT k,COUNT(DISTINCT m) AS span,COUNT(m) AS total
  FROM v LEFT JOIN clock ON m>=start AND m<finish
  GROUP BY k
),
g AS (
  SELECT team||seat AS k, min(score) AS first_value, max(score) AS last_value
  FROM scores WHERE loaded <= :cut GROUP BY k
),
enrolled AS (
  SELECT team||seat AS k FROM roster
),
base AS (
  SELECT e.k,
   CASE WHEN n.bad=1 THEN NULL ELSE c.span END AS minutes,
   CASE WHEN n.bad=1 THEN NULL ELSE c.total END AS combined,
   CASE WHEN g.first_value=g.last_value THEN g.first_value END AS points,
   CASE WHEN n.bad=1 OR g.first_value<>g.last_value THEN 1 ELSE 0 END AS disputed
  FROM enrolled e
  LEFT JOIN (SELECT k, MAX(versions>1) AS bad FROM w GROUP BY k) n USING(k)
  LEFT JOIN covered c USING(k)
  LEFT JOIN g USING(k)
)
SELECT k, minutes, combined, points, disputed
FROM base ORDER BY k
