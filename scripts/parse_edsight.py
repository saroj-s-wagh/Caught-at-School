"""Turn the saved EdSight pages into three tidy CSV files in data."""
import csv, html, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data"
OUT.mkdir(parents=True, exist_ok=True)


def rows(page):
    """Yield every table row on a page as a list of clean text cells."""
    text = page.read_text(errors="ignore")
    for tr in re.findall(r"<tr.*?</tr>", text, re.S | re.I):
        cells = re.findall(r"<t[dh].*?</t[dh]>", tr, re.S | re.I)
        yield [html.unescape(re.sub("<.*?>", "", c)).replace("\xa0", " ").strip() for c in cells]


def district_table(folder, value_name, out_name):
    """One line per district, year and column. '*' marks a count the state hides."""
    out = []
    for page in sorted((ROOT / "data/raw" / folder).glob("*.html")):
        header, found = None, 0
        for r in rows(page):
            if r and r[0] == "District" and len(r) > 5:
                header = r
            elif header and len(r) == len(header) and r[0]:
                found += 1
                for name, value in zip(header[1:], r[1:]):
                    out.append([r[0], page.stem, name, value.replace(",", "")])
        if found < 100:
            sys.exit(f"{page} has only {found} districts: download it again")
    with open(OUT / out_name, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["district", "school_year", value_name, "count_text"])
        w.writerows(out)
    print(out_name, len(out), "rows")


def state_totals():
    """Statewide totals, used to check the district sums."""
    out = []
    for page in sorted((ROOT / "data/raw/state").glob("*.html")):
        header = None
        for r in rows(page):
            if r and r[0] == "State" and len(r) > 5:
                header = r
            elif header and r and r[0] == "State of Connecticut" and len(r) == len(header):
                out += [[page.stem, t, v.replace(",", "")] for t, v in zip(header[1:], r[1:])]
                break
        else:
            sys.exit(f"{page}: no state total found, download it again")
    with open(OUT / "state_totals.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["school_year", "incident_type", "incidents"])
        w.writerows(out)
    print("state_totals.csv", len(out), "rows")


if __name__ == "__main__":
    district_table("incidents", "incident_type", "incidents.csv")
    district_table("enrollment", "grade", "enrollment.csv")
    state_totals()
