#!/bin/bash
# District boundaries and child poverty (U.S. Census Bureau) and licensed cannabis shops (data.ct.gov)
set -e
cd "$(dirname "$0")/../data/raw"
curl -sf https://www2.census.gov/programs-surveys/saipe/datasets/2024/2024-school-districts/sd24-ct.txt -o saipe_sd24_ct.txt
curl -sf 'https://data.ct.gov/resource/42yd-3x3d.csv?$limit=500' -o cannabis_shops.csv
mkdir -p geo && cd geo
for t in unsd elsd scsd; do
  curl -sf "https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_09_${t}_500k.zip" -o $t.zip
  mkdir -p $t && unzip -qo $t.zip -d $t && rm $t.zip
done
