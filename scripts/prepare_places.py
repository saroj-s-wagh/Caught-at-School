"""District poverty rates and the number of cannabis shops inside each school district."""
import csv, re
from collections import Counter
from pathlib import Path

import shapefile
from shapely.geometry import Point, shape

ROOT = Path(__file__).resolve().parents[1]
RAW, OUT = ROOT / "data/raw", ROOT / "data"


def edsight_name(name):
    """The Census calls the high-school-only regions 'Regional High School District'."""
    return name.replace("Regional High School District", "Regional School District")


MERGED = {"Litchfield School District", "Regional School District 06"}


def main():
    pov = {}
    for line in (RAW / "saipe_sd24_ct.txt").read_text().splitlines():
        m = re.match(r"^09 (\d{5}) (.+?)\s{2,}\s*(\d+)\s+(\d+)\s+(\d+)", line)
        if m and "Unknown" not in m[2]:
            pov[edsight_name(m[2].strip())] = (m[1], int(m[4]), int(m[5]))
    with open(OUT / "poverty.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["district", "lea", "poverty_rate"])
        for name, (lea, kids, poor) in sorted(pov.items()):
            if name not in MERGED:
                w.writerow([name, lea, round(100 * poor / kids, 1)])

    areas = []
    for t in ("unsd", "elsd", "scsd"):
        for r in shapefile.Reader(str(RAW / f"geo/{t}/cb_2023_09_{t}_500k.shp")).iterShapeRecords():
            name = edsight_name(r.record["NAME"])
            areas.append(("Regional School District 20" if name in MERGED else name, shape(r.shape.__geo_interface__)))
    counts, missed = Counter(), []
    with open(RAW / "cannabis_shops.csv", newline="") as f:
        for s in csv.DictReader(f):
            if s["type"].startswith("Medical"):      # medical-only sites do not sell to the public
                continue
            m = re.match(r"POINT \((-?[\d.]+) (-?[\d.]+)\)", s["location"])
            hits = [n for n, g in areas if m and g.contains(Point(float(m[1]), float(m[2])))]
            counts.update(set(hits))
            if not hits:
                missed.append((s["business"], s["city"], s["location"]))
    with open(OUT / "shops_by_district.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["district", "shops"])
        w.writerows(sorted(counts.items()))
    print(len(pov), "poverty rows;", len(counts), "districts with a shop; not placed:", missed)


if __name__ == "__main__":
    main()
