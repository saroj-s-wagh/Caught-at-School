-- Star schema: one fact table for incidents, one for enrollment, and three dimensions.
CREATE OR REPLACE TABLE dim_year AS
SELECT row_number() OVER (ORDER BY school_year) AS year_key,
       school_year,
       left(school_year, 4)::INT + 1                AS end_year,
       school_year IN ('2019-20', '2020-21')        AS is_covid_year,
       left(school_year, 4)::INT >= 2023            AS after_legal_sales,  -- first full school year after Jan 10, 2023
       school_year = '2022-23'                      AS sales_start_year
FROM (SELECT DISTINCT school_year FROM stg.incidents);

-- Litchfield and Regional District 06 merged into Regional District 20 in 2024.
-- Their earlier years are added together so the trend line does not break.
CREATE OR REPLACE TABLE map_district AS
SELECT DISTINCT district AS source_name,
       CASE WHEN district IN ('Litchfield School District', 'Regional School District 06')
            THEN 'Regional School District 20' ELSE district END AS district
FROM (SELECT district FROM stg.incidents UNION SELECT district FROM stg.enrollment);

CREATE OR REPLACE TABLE dim_district AS
SELECT row_number() OVER (ORDER BY m.district) AS district_key,
       m.district,
       replace(m.district, ' School District', '') AS short_name,
       p.lea, p.poverty_rate,
       coalesce(s.shops, 0) AS cannabis_shops,
       coalesce(s.shops, 0) > 0 AS has_shop,
       p.lea IS NOT NULL AS is_town_district       -- charter and special-purpose districts have no census area
FROM (SELECT DISTINCT district FROM map_district) m
LEFT JOIN stg.poverty p USING (district)
LEFT JOIN stg.shops   s USING (district);

CREATE OR REPLACE TABLE dim_incident_type AS
SELECT row_number() OVER (ORDER BY incident_type) AS type_key, incident_type
FROM (SELECT DISTINCT incident_type FROM stg.incidents);

-- is_hidden: the state printed '*' (fewer than 5). The count is left NULL, never guessed.
CREATE OR REPLACE TABLE fact_incident AS
SELECT d.district_key, y.year_key, t.type_key,
       CASE WHEN bool_or(i.count_text = '*') THEN NULL ELSE sum(try_cast(i.count_text AS INT)) END AS incidents,
       bool_or(i.count_text = '*') AS is_hidden,
       coalesce(sum(try_cast(i.count_text AS INT)), 0) AS visible_incidents
FROM stg.incidents i
JOIN map_district m ON m.source_name = i.district
JOIN dim_district d ON d.district = m.district
JOIN dim_year y USING (school_year)
JOIN dim_incident_type t USING (incident_type)
GROUP BY ALL;

CREATE OR REPLACE TABLE fact_enrollment AS
SELECT d.district_key, y.year_key,
       sum(try_cast(e.count_text AS INT)) FILTER (e.grade = 'Total') AS students_total,
       coalesce(sum(try_cast(e.count_text AS INT)) FILTER
           (e.grade IN ('Grade 7','Grade 8','Grade 9','Grade 10','Grade 11','Grade 12')), 0) AS students_7_12,
       coalesce(sum(try_cast(e.count_text AS INT)) FILTER
           (e.grade IN ('Grade 9','Grade 10','Grade 11','Grade 12')), 0) AS students_9_12
FROM stg.enrollment e
JOIN map_district m ON m.source_name = e.district
JOIN dim_district d ON d.district = m.district
JOIN dim_year y USING (school_year)
GROUP BY ALL;
