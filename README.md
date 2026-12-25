# Caught at School

**Where are Connecticut students getting caught with drugs, alcohol or vapes, and why did some towns pull away from the rest?**

This project follows drug, alcohol and tobacco incidents in Connecticut's public school districts over 17 school years (2009–10 to 2025–26). It uses only public data.

**[Open the interactive page](https://saroj-s-wagh.github.io/Caught-at-School/)**

![Line chart: incidents per 100 students in grades 7–12. The highest-poverty districts rose from 1.1 in 2016–17 to 4.1 in 2025–26, while the lowest-poverty districts went from 1.6 to 1.3](docs/preview.png)

## Main findings

| | 2016–17 | 2018–19 | 2025–26 |
| --- | --- | --- | --- |
| Highest-poverty third of districts | 1.1 | 2.5 | 4.1 |
| Lowest-poverty third of districts | 1.6 | 2.0 | 1.3 |

*Incidents per 100 students in grades 7–12. The same 80 districts in every year.*

1. **A gap opened.** Students in the highest-poverty districts are now caught about 3 times as often (likely range 2.3 to 4.2 times).
2. **The data doesn't show that cannabis shops caused it.** Shop towns rose more, but after adjusting for poverty and district size the difference since legal sales began is about 4%, with a range from 27% less to 47% more. That range is wide, so an effect can't be ruled out either.
3. **One-year jumps are mostly noise.** The project lists a district as rising only when the rise lasts three years.

## What's inside

| Folder | What it holds |
| --- | --- |
| [`docs/`](docs) | The interactive page: a map, seven charts and a table |
| [`results/`](results) | Result tables and data checks |
| [`sql/`](sql) | Star schema, analysis views, data checks and findings (DuckDB) |
| [`scripts/`](scripts) | Download, cleaning, the shop test and the page export (Python) |
| [`data/`](data) | Clean tables, ready to load |

## Run it

**Rebuild the database and results** from the clean tables (under a minute):

```
pip install -r requirements.txt
python scripts/run_sql.py
python scripts/shop_question.py
```

**Rebuild everything**, including the downloads and the page:

```
bash run_all.sh
```

This also needs Node.js, for the map outlines. The downloads take a few minutes because the state's site is slow.

## Limits

- Caught isn't the same as using. A school that looks harder, or records more, will look worse.
- Poverty lines up with the gap. That doesn't prove it's the cause.
- The state hides counts under 5. They stay hidden here and are never guessed.
- 2019–20 and 2020–21 are left out of comparisons because of Covid.
- The state's shop list has no opening dates, so the test uses January 10, 2023, when legal sales began.

See [METHODOLOGY.md](METHODOLOGY.md) for details.

## Sources

- Connecticut State Department of Education, EdSight: [incidents](https://public-edsight.ct.gov/students/suspension-rates/incidents) and [enrollment](https://public-edsight.ct.gov/students/enrollment-dashboard/enrollment-report-legacy)
- Connecticut State Board of Education, 2024–25 student discipline report, Table 3 (vapes, tobacco and marijuana)
- [Licensed cannabis retail locations](https://data.ct.gov/d/42yd-3x3d), data.ct.gov
- U.S. Census Bureau: 2024 child poverty by school district (SAIPE) and 2023 district boundaries
