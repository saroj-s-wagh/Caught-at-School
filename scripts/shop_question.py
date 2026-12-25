"""Did drug, alcohol and tobacco incidents rise more in districts with a cannabis shop, and when?

Method: a Poisson model of incident counts per student in grades 7-12, with a fixed level for every
district and every year. It also lets districts of different poverty and size follow their own path,
because shops tend to be in larger, poorer cities. 2021-22 is the comparison year: the last full
school year before legal sales began on January 10, 2023.
"""
import json, os
from pathlib import Path

import duckdb
import numpy as np
import pandas as pd
import statsmodels.api as sm

os.chdir(Path(__file__).resolve().parents[1])
con = duckdb.connect("data/caught_at_school.duckdb", read_only=True)
d = con.execute("SELECT * FROM v_balanced WHERE incidents IS NOT NULL ORDER BY district_key, school_year").df()
d = d[d.groupby("district_key").incidents.transform("sum") > 0].copy()
BASE = "2021-22"
size = np.log(d[d.school_year == "2018-19"].set_index("district_key").students_7_12)
d["log_size"] = d.district_key.map(size)
for c in ("poverty_rate", "log_size"):
    d[c + "_z"] = (d[c] - d[c].mean()) / d[c].std()
years = [y for y in sorted(d.school_year.unique()) if y != BASE]


def fit(frame, controls, pooled=False):
    X = {f"d{k}": (frame.district_key == k) * 1.0 for k in frame.district_key.unique()}
    for y in years:
        on = (frame.school_year == y) * 1.0
        X[f"y{y}"] = on
        if not pooled:
            X[f"shop_{y}"] = on * frame.has_shop
        for c in controls:
            X[f"{c}_{y}"] = on * frame[c]
    if pooled:
        X["shop_after"] = frame.after_legal_sales * 1.0 * frame.has_shop
    X = pd.DataFrame(X, index=frame.index).astype(float)
    m = sm.GLM(frame.incidents, X, family=sm.families.Poisson(), offset=np.log(frame.students_7_12))
    return m.fit(cov_type="cluster", cov_kwds={"groups": frame.district_key})


def pct(r, name):
    lo, hi = r.conf_int().loc[name]
    return [round(100 * (np.exp(v) - 1), 1) for v in (r.params[name], lo, hi)]


out = {"districts": int(d.district_key.nunique()), "with_shop": int(d[d.has_shop].district_key.nunique()), "base": BASE}
for label, controls in (("simple", []), ("adjusted", ["poverty_rate_z", "log_size_z"])):
    r = fit(d, controls)
    out[label] = {y: pct(r, f"shop_{y}") for y in years}
    after = d[d.school_year.isin([BASE, "2023-24", "2024-25", "2025-26"])]
    keep, years_all = years, years
    years = [y for y in years if y in set(after.school_year)]
    out[label + "_after"] = pct(fit(after, controls, pooled=True), "shop_after")
    years = years_all

# Does the answer depend on the largest cities? Drop each district once.
keep_years = years
after = d[d.school_year.isin([BASE, "2023-24", "2024-25", "2025-26"])]
years = ["2023-24", "2024-25", "2025-26"]
loo = [pct(fit(after[after.district_key != k], ["poverty_rate_z", "log_size_z"], pooled=True), "shop_after")[0]
       for k in after.district_key.unique()]
out["adjusted_after_leave_one_out"] = [min(loo), max(loo)]
years = keep_years

# Poverty gap: rate in the highest-poverty third divided by the lowest-poverty third, with a range from
# redrawing districts at random 2,000 times (a bootstrap).
g = d.groupby("district_key").poverty_rate.first().rank(method="first", ascending=False)
d["third"] = d.district_key.map(np.ceil(3 * g / len(g)))
rng = np.random.default_rng(1)
gap = {}
for y in sorted(d.school_year.unique()):
    draws, parts = [], [d[(d.school_year == y) & (d.third == t)][["incidents", "students_7_12"]].to_numpy(float) for t in (1, 3)]
    rate = lambda a: a[:, 0].sum() / a[:, 1].sum()
    for _ in range(2000):
        hi, lo = (p[rng.integers(0, len(p), len(p))] for p in parts)
        draws.append(rate(hi) / rate(lo))
    gap[y] = [round(v, 2) for v in (rate(parts[0]) / rate(parts[1]), *np.percentile(draws, [2.5, 97.5]))]
out["poverty_gap_ratio"] = gap
Path("results/shop_question.json").write_text(json.dumps(out, indent=1))
print(json.dumps(out, indent=1))
