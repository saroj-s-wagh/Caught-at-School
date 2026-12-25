#!/bin/bash
# Enrollment by district and grade, one page per school year (Connecticut EdSight)
cd "$(dirname "$0")/../data/raw/enrollment"
B='https://edsight.ct.gov/SASStoredProcess/guest?_program=%2FCTDOE%2FEdSight%2FRelease%2FReporting%2FPublic%2FReports%2FStoredProcesses%2FEnrollmentReport_SiteCore&_select=Submit&_school=&_district=All+Districts&_subgroup=Grade'
for y in 2009-10 2010-11 2011-12 2012-13 2013-14 2014-15 2015-16 2016-17 2017-18 2018-19 2019-20 2020-21 2021-22 2022-23 2023-24 2024-25 2025-26; do echo $y; done |
xargs -P4 -I{} sh -c "[ -s {}.html ] || { curl -sL -m 100 -c /tmp/enr{} -b /tmp/enr{} '$B&_year={}' -o {}.html; rm -f /tmp/enr{}; }"
