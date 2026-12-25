"""Write the two files the web page reads: docs/data.json and docs/districts.json."""
import csv, json, os, subprocess, tempfile
from pathlib import Path

import duckdb
import numpy as np

os.chdir(Path(__file__).resolve().parents[1])
con = duckdb.connect("data/caught_at_school.duckdb", read_only=True)
q = lambda s: con.execute(s).df()
years = [r[0] for r in con.execute("SELECT school_year FROM dim_year ORDER BY 1").fetchall()]
steady = dict(con.execute("SELECT district, trend FROM v_steady WHERE trend IS NOT NULL").fetchall())

districts = {}
for name, g in q("SELECT * FROM v_district_year ORDER BY district, school_year").groupby("district"):
    by = g.set_index("school_year")
    cell = lambda y, c: None if y not in by.index or by.loc[y, c] != by.loc[y, c] else by.loc[y, c]
    # counts: a number, "h" when the state hid it, or null when the district did not report that year
    counts = ["h" if y in by.index and by.loc[y, "is_hidden"] else (None if cell(y, "incidents") is None else int(cell(y, "incidents"))) for y in years]
    first = g.iloc[-1]
    districts[name] = {
        "name": first.short_name, "town": bool(first.is_town_district),
        "poverty": None if first.poverty_rate != first.poverty_rate else float(first.poverty_rate),
        "shops": int(first.cannabis_shops), "high": bool((g.students_9_12.iloc[-1] or 0) >= 100),
        "counts": counts, "students": [None if cell(y, "students_7_12") is None else int(cell(y, "students_7_12")) for y in years],
        "rate": [None if cell(y, "rate") is None else round(float(cell(y, "rate")), 2) for y in years],
        "trend": steady.get(name),
    }

# Similar districts: the five closest in poverty and number of students in grades 7-12.
pool = [n for n, d in districts.items() if d["town"] and d["high"] and d["poverty"] is not None and d["students"][-1]]
X = np.array([[districts[n]["poverty"], np.log(districts[n]["students"][-1])] for n in pool])
X = (X - X.mean(0)) / X.std(0)
for i, n in enumerate(pool):
    order = np.argsort(((X - X[i]) ** 2).sum(1))
    districts[n]["peers"] = [pool[j] for j in order if j != i][:5]

table = lambda f: list(csv.DictReader(open(f"results/{f}.csv")))
data = {
    "years": years,
    "covid": ["2019-20", "2020-21"],
    "state": {"counts": [int(r["drug_incidents"]) for r in table("state_rate")], "rate": [round(float(r["rate"]), 2) for r in table("state_rate")]},
    "poverty": table("rate_by_poverty_group"),
    "shops": table("rate_by_shop_group"),
    "types": table("change_by_incident_type"),
    "model": json.loads(Path("results/shop_question.json").read_text()),
    # Table 3 of the 2024-25 student discipline report to the State Board of Education
    "substances": list(csv.DictReader(open("data/substance_detail.csv"))),
    "districts": districts,
}
Path("docs/data.json").write_text(json.dumps(data, separators=(",", ":"), allow_nan=False))

# Map outlines: every town with its own high school grades, the regional high school districts, and
# the K-8 towns that are not inside a regional district (drawn in gray).
with tempfile.TemporaryDirectory() as t:
    cmd = ["npx", "--yes", "mapshaper@0.6.102", "-i", *[f"data/raw/geo/{k}/cb_2023_09_{k}_500k.shp" for k in ("scsd", "unsd", "elsd")],
           "combine-files", "-rename-layers", "scsd,unsd,elsd",
           "-target", "elsd", "-erase", "scsd", "remove-slivers",
           "-merge-layers", "target=*", "force",
           "-each", "n=NAME.replace('Regional High School','Regional School'); if(n=='Litchfield School District'||n=='Regional School District 06') n='Regional School District 20'",
           "-filter", "this.area>200000", "-dissolve", "n", "-simplify", "22%", "keep-shapes", "-clean",
           "-o", f"{t}/d.geojson", "format=geojson", "precision=0.0001"]
    subprocess.run(cmd, check=True, capture_output=True, text=True)
    geo = json.loads(Path(t, "d.geojson").read_text())
missing = [f["properties"]["n"] for f in geo["features"] if f["properties"]["n"] not in districts]
print(len(geo["features"]), "map areas; no data for:", missing)
geo["features"] = [{"type": "Feature", "properties": f["properties"], "geometry": f["geometry"]} for f in geo["features"]]
Path("docs/districts.json").write_text(json.dumps(geo, separators=(",", ":")))
for f in ("docs/data.json", "docs/districts.json"):
    print(f, round(Path(f).stat().st_size / 1000), "KB")
