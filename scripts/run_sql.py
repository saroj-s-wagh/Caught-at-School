"""Build the database, run the checks and stop if any check fails."""
import os, sys
from pathlib import Path

import duckdb

os.chdir(Path(__file__).resolve().parents[1])
Path("results").mkdir(parents=True, exist_ok=True)
con = duckdb.connect("data/caught_at_school.duckdb")
for f in sorted(Path("sql").glob("*.sql")):
    con.execute(f.read_text())
    print("ran", f)
con.execute("COPY data_quality_checks TO 'results/data_quality_checks.csv' (HEADER)")
bad = 0
for name, result, status in con.execute("FROM data_quality_checks").fetchall():
    print(f"{status}  {name}: {result}")
    bad += status != "PASS"
sys.exit(1 if bad else 0)
