#!/bin/bash
# Rebuild everything. Downloads are skipped for files already saved in data/raw.
set -e
cd "$(dirname "$0")"
mkdir -p data/raw/{incidents,enrollment,state,geo} results
bash scripts/download_incidents.sh
bash scripts/download_enrollment.sh
bash scripts/download_state_totals.sh
[ -s data/raw/saipe_sd24_ct.txt ] || bash scripts/download_places.sh
python3 scripts/parse_edsight.py
python3 scripts/prepare_places.py
python3 scripts/run_sql.py
python3 scripts/shop_question.py
python3 scripts/export_page.py
