---
type: project
on_resume: true
tier: primary
---

# 900,000 games of Yahtzee

Simulation & statistics. September to December 2025.

Abdelmoniem coauthored a simulation study comparing dice retention and scoring choices in Yahtzee. The team simulated 900,000 games across 450 strategy combinations and described an interactive dashboard for exploring the results.

Tools and methods: Python, NumPy, Pandas, Streamlit, Plotly, ANOVA.

The team crossed five reroll rules with six category-selection rules, five risk settings and three scoring priorities. Every combination played 2,000 games, each lasting 13 turns with five dice and up to three rolls per turn. A typical score standard deviation around 35 points gives an estimated standard error of about 0.78 points for a mean over 2,000 games. This was the report's reason for choosing 2,000: enough precision to compare differences of a few points within the available simulation time. Some combinations pair incompatible heuristics. The experiment covers only the implemented rules.

High Value keeps triplets when available, otherwise fives and sixes. Straight Focus keeps dice forming consecutive sequences. For example, with 2, 3, 4, 5, 5, High Value keeps two fives and Straight Focus can keep the 2 through 5 run. Across combinations, the reported means were 165.95 points for High Value and 133.13 for Straight Focus.

The best reported combination was High Value reroll, Max Immediate category selection, Ultra Conservative risk, and Big Scores focus. Its mean was 176.18 points, median 175, and standard deviation 35.56. It reached 200 points in 25.5% of runs and 250 in 2.6%. The lowest strategy mean was 127.83; the overall mean was 151.23.

Separate one-way ANOVA effect sizes were approximately 0.797 for reroll strategy, 0.098 for risk, 0.025 for category selection, and essentially zero for scoring focus. Grouping by reroll strategy accounted for about 80% of the variation across the strategy means in this comparison. Individual game scores still varied widely. The study does not establish a globally optimal Yahtzee strategy.

The report describes a Streamlit and Plotly dashboard with strategy filters, progress reporting, adjustable simulations from 100 to 2,000 games per strategy, and CSV export. Missing notebooks do not prevent explaining the experiment, but the supplied report alone does not let this site reproduce it or verify a running dashboard.

Sources: Comprehensive Strategy Analysis of Yahtzee Through Discrete-Event Simulation, December 2025 report, results tables and dashboard section; existing resume for dates. The report's cover has inconsistent semester labels, so no semester is inferred. Results are reported, not independently rerun; individual team contributions are not specified.
