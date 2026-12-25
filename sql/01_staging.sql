-- Load the raw tables exactly as published. Counts stay as text here because '*' means "hidden".
CREATE SCHEMA IF NOT EXISTS stg;
CREATE OR REPLACE TABLE stg.incidents  AS SELECT * FROM read_csv('data/incidents.csv',  all_varchar = true);
CREATE OR REPLACE TABLE stg.enrollment AS SELECT * 
    FROM read_csv('data/enrollment.csv', all_varchar = true, quote = '"')
    WHERE district <> 'Total';   -- the page ends with a state total line, which would double every sum
CREATE OR REPLACE TABLE stg.state_type_totals AS
    SELECT school_year, incident_type, incidents::INT AS incidents
    FROM read_csv('data/state_totals.csv', all_varchar = true, quote = '"');
CREATE OR REPLACE TABLE stg.state_totals AS
    SELECT school_year, incidents AS drug_incidents
    FROM stg.state_type_totals WHERE incident_type = 'Drugs, Alcohol, Tobacco';
CREATE OR REPLACE TABLE stg.poverty AS SELECT * FROM read_csv('data/poverty.csv', types = {'lea': 'VARCHAR'});
CREATE OR REPLACE TABLE stg.shops   AS SELECT * FROM read_csv('data/shops_by_district.csv');
