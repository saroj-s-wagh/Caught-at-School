-- F1: rate by poverty group. Three equal-sized groups of districts, same districts every year.
CREATE OR REPLACE VIEW v_poverty_group AS
WITH g AS (SELECT district_key, ntile(3) OVER (ORDER BY poverty_rate DESC, district_key) AS grp
           FROM (SELECT DISTINCT district_key, poverty_rate FROM v_balanced))
SELECT school_year, ['Highest poverty','Middle','Lowest poverty'][grp] AS poverty_group, count(*) AS districts,
       min(poverty_rate) AS poverty_from, max(poverty_rate) AS poverty_to, count(*) FILTER (has_shop) AS with_shop,
       sum(incidents) AS incidents, sum(students_7_12) AS students_7_12,
       round(100.0 * sum(incidents) / sum(students_7_12), 2) AS rate
FROM v_balanced JOIN g USING (district_key) GROUP BY school_year, grp;
COPY (FROM v_poverty_group ORDER BY poverty_group, school_year) TO 'results/rate_by_poverty_group.csv' (HEADER);

-- F2: rate in districts with and without a cannabis shop today.
COPY (FROM v_shop_groups ORDER BY has_shop, school_year) TO 'results/rate_by_shop_group.csv' (HEADER);

-- F3: did drugs move differently from other incident types?
COPY (SELECT incident_type,
             max(incidents) FILTER (school_year = '2018-19') AS incidents_2018_19,
             max(incidents) FILTER (school_year = '2025-26') AS incidents_2025_26,
             round(100.0 * max(incidents) FILTER (school_year = '2025-26')
                 / max(incidents) FILTER (school_year = '2018-19') - 100, 1) AS percent_change
      FROM stg.state_type_totals GROUP BY incident_type ORDER BY percent_change DESC)
  TO 'results/change_by_incident_type.csv' (HEADER);

-- F4: statewide rate.
COPY (FROM v_state_year ORDER BY school_year) TO 'results/state_rate.csv' (HEADER);

-- F5: steady risers. Before = 2017-18 and 2018-19. Now = the last three years.
-- "Steady" means every one of the last three years was above every "before" year, and the
-- average is at least 25% higher. Needs 20+ incidents a year now, so small counts do not qualify.
CREATE OR REPLACE VIEW v_steady AS
WITH s AS (
  SELECT district_key, district, short_name, has_shop, poverty_rate,
         avg(rate) FILTER (end_year IN (2018, 2019)) AS rate_before, max(rate) FILTER (end_year IN (2018, 2019)) AS top_before,
         min(rate) FILTER (end_year IN (2018, 2019)) AS low_before,
         count(rate) FILTER (end_year IN (2018, 2019)) AS n_before,
         avg(rate) FILTER (end_year >= 2024) AS rate_now, min(rate) FILTER (end_year >= 2024) AS low_now,
         max(rate) FILTER (end_year >= 2024) AS top_now, count(rate) FILTER (end_year >= 2024) AS n_now,
         min(incidents) FILTER (end_year >= 2024) AS least_now, min(incidents) FILTER (end_year IN (2018, 2019)) AS least_before
  FROM v_district_year GROUP BY ALL)
SELECT *, 100 * (rate_now / rate_before - 1) AS percent_change,
       CASE WHEN n_before = 2 AND n_now = 3 AND least_now >= 20 AND low_now > top_before AND rate_now >= 1.25 * rate_before THEN 'steady rise'
            WHEN n_before = 2 AND n_now = 3 AND least_before >= 20 AND top_now < low_before AND rate_now <= 0.75 * rate_before THEN 'steady fall'
       END AS trend
FROM s WHERE rate_before > 0;
COPY (SELECT district, round(rate_before,2) rate_before, round(rate_now,2) rate_now, round(percent_change) percent_change, trend, has_shop
      FROM v_steady WHERE trend IS NOT NULL ORDER BY percent_change DESC, district) TO 'results/steady_risers_and_fallers.csv' (HEADER);
