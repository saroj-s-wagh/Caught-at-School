-- Rate = incidents per 100 students in grades 7-12. Needs at least 100 such students.
CREATE OR REPLACE VIEW v_district_year AS
SELECT d.*, y.school_year, y.end_year, y.is_covid_year, y.after_legal_sales, y.sales_start_year,
       f.incidents, f.is_hidden, e.students_total, e.students_7_12, e.students_9_12,
       CASE WHEN e.students_7_12 >= 100 THEN 100.0 * f.incidents / e.students_7_12 END AS rate
FROM fact_incident f
JOIN dim_incident_type t ON t.type_key = f.type_key AND t.incident_type = 'Drugs, Alcohol, Tobacco'
JOIN dim_district d USING (district_key)
JOIN dim_year y USING (year_key)
LEFT JOIN fact_enrollment e USING (district_key, year_key);

-- Every incident type for the state, to see whether drugs moved differently from other discipline.
CREATE OR REPLACE VIEW v_state_type_year AS
SELECT y.school_year, t.incident_type, sum(f.visible_incidents) AS visible_incidents
FROM fact_incident f JOIN dim_year y USING (year_key) JOIN dim_incident_type t USING (type_key)
GROUP BY ALL;

-- Statewide rate uses the state's own total and every student in grades 7-12.
CREATE OR REPLACE VIEW v_state_year AS
SELECT y.school_year, s.drug_incidents, sum(e.students_7_12) AS students_7_12,
       100.0 * s.drug_incidents / sum(e.students_7_12) AS rate
FROM stg.state_totals s JOIN dim_year y USING (school_year) JOIN fact_enrollment e USING (year_key)
GROUP BY y.school_year, s.drug_incidents;

-- Same districts in every comparison year, so the groups never change makeup.
-- Only districts with their own high school grades: a K-8 district is not a fair match for one with teens.
CREATE OR REPLACE VIEW v_balanced AS
SELECT * FROM v_district_year v
WHERE is_town_district AND NOT is_covid_year AND end_year >= 2017 AND students_9_12 >= 100
QUALIFY count(rate) OVER (PARTITION BY district_key) = 8;

CREATE OR REPLACE VIEW v_shop_groups AS
SELECT school_year, has_shop, count(*) AS districts,
       sum(incidents) AS incidents, sum(students_7_12) AS students_7_12,
       100.0 * sum(incidents) / sum(students_7_12) AS rate
FROM v_balanced GROUP BY school_year, has_shop;
