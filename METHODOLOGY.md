# Methodology

**Rate.** Drug, alcohol and tobacco incidents divided by students in grades 7–12, times 100. A district needs at least 100 such students. Most incidents happen in these grades, but the state's count covers every grade.

**Comparison group.** 80 town and regional districts that have at least 100 high school students and no hidden count in any of the eight years compared: 2016–17 to 2018–19 and 2021–22 to 2025–26. Small districts are more likely to have a hidden count, so they are under-represented.

**Poverty groups.** The 80 districts are ranked by the 2024 Census estimate of children in poverty and split into thirds. The same 2024 ranking is used for every year. The range around the gap comes from redrawing districts at random 2,000 times.

**Shop question.** A Poisson model of incident counts, with students in grades 7–12 as the base, a fixed level for every district and every year, and errors grouped by district. 2021–22 is the comparison year because it was the last full school year before legal sales. The adjusted version lets districts of different poverty and size follow their own path.

- Leaving out any single district moves the adjusted estimate only between −3% and +10%.
- In 2016–17, shop towns were already on a different path, even after adjustment. This weakens any before-and-after reading.
- "Shop town" means a shop on the state's current list. Some of those sites sold medical marijuana before 2023.

**Steady rise or fall.** Each of the last three years must be above (or below) both 2017–18 and 2018–19, and the average must move by at least 25%. A rise needs 20 or more incidents in each recent year. A fall needs 20 or more in each earlier year.

**Similar districts.** The five closest in poverty and number of students in grades 7–12.

**Mergers.** Litchfield and Regional District 06 became Regional District 20. Their earlier years are added together.

**Data checks.** Eight checks run on every build. One confirms that the gap between district counts and the state total fits the number of hidden counts. Results are in [data_quality_checks.csv](results/data_quality_checks.csv).
