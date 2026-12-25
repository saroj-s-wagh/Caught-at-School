-- Each check returns one line. "status" must be PASS before results are used.
CREATE OR REPLACE TABLE data_quality_checks AS
SELECT '17 school years loaded' AS check_name, count(*)::VARCHAR AS result,
       CASE WHEN count(*) = 17 THEN 'PASS' ELSE 'FAIL' END AS status FROM dim_year
UNION ALL
SELECT 'One row per district, year and type', count(*)::VARCHAR || ' duplicates',
       CASE WHEN count(*) = 0 THEN 'PASS' ELSE 'FAIL' END
FROM (SELECT 1 FROM fact_incident GROUP BY district_key, year_key, type_key HAVING count(*) > 1)
UNION ALL
SELECT 'District sums never exceed the state total', count(*)::VARCHAR || ' years over',
       CASE WHEN count(*) = 0 THEN 'PASS' ELSE 'FAIL' END
FROM v_state_type_year v JOIN stg.state_totals s USING (school_year)
WHERE v.incident_type = 'Drugs, Alcohol, Tobacco' AND v.visible_incidents > s.drug_incidents
UNION ALL
SELECT 'Visible counts cover at least 95% of the state total (Covid years left out)',
       round(min(100.0 * v.visible_incidents / s.drug_incidents), 1)::VARCHAR || '% lowest year',
       CASE WHEN min(1.0 * v.visible_incidents / s.drug_incidents) >= 0.95 THEN 'PASS' ELSE 'FAIL' END
FROM v_state_type_year v JOIN stg.state_totals s USING (school_year) JOIN dim_year y USING (school_year)
WHERE v.incident_type = 'Drugs, Alcohol, Tobacco' AND NOT y.is_covid_year
UNION ALL
SELECT 'State enrollment is realistic (450,000 to 600,000 students)',
       min(n)::VARCHAR || ' to ' || max(n)::VARCHAR,
       CASE WHEN min(n) >= 450000 AND max(n) <= 600000 THEN 'PASS' ELSE 'FAIL' END
FROM (SELECT sum(students_total) AS n FROM fact_enrollment GROUP BY year_key)
UNION ALL
SELECT 'The gap to the state total fits the hidden counts (1 to 5 each)',
       count(*) FILTER (NOT ok)::VARCHAR || ' years do not fit',
       CASE WHEN bool_and(ok) THEN 'PASS' ELSE 'FAIL' END
FROM (SELECT s.school_year,
             s.drug_incidents - v.visible_incidents
                 BETWEEN count(*) FILTER (i.count_text = '*') AND 5 * count(*) FILTER (i.count_text = '*') AS ok
      FROM stg.state_totals s
      JOIN v_state_type_year v ON v.school_year = s.school_year AND v.incident_type = 'Drugs, Alcohol, Tobacco'
      JOIN stg.incidents i ON i.school_year = s.school_year AND i.incident_type = 'Drugs, Alcohol, Tobacco'
      GROUP BY s.school_year, s.drug_incidents, v.visible_incidents)
UNION ALL
SELECT 'Every district-year with incidents has enrollment', count(*)::VARCHAR || ' missing',
       CASE WHEN count(*) = 0 THEN 'PASS' ELSE 'FAIL' END
FROM fact_incident f ANTI JOIN fact_enrollment e USING (district_key, year_key)
UNION ALL
SELECT 'Every town district has a poverty rate', count(*) FILTER (poverty_rate IS NULL)::VARCHAR || ' missing',
       CASE WHEN count(*) FILTER (poverty_rate IS NULL) = 0 THEN 'PASS' ELSE 'FAIL' END
FROM dim_district WHERE is_town_district;
