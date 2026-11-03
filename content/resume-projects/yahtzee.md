---
type: project
on_resume: true
tier: primary
---

# 900,000 games of Yahtzee

Simulation & statistics. September to December 2025.

Simulated 900,000 games across 450 strategy combinations and built an interactive dashboard for strategy exploration. ANOVA and eta-squared analysis identified reroll decisions as accounting for 80% of performance variance.

Tools and methods: Python, NumPy, Pandas, Streamlit, Plotly, ANOVA.

The supplied coauthored report describes a factorial experiment: five reroll rules, six category-selection rules, five risk settings, and three scoring focuses produced 450 combinations. Each played 2,000 games, giving 900,000 simulated games. Games followed 13 turns with five dice and up to three rolls per turn. Some combinations pair incompatible heuristics, so this is a comparison of the implemented rules rather than a search over every possible strategy.

The best reported combination was High Value reroll, Max Immediate category selection, Ultra Conservative risk, and Big Scores focus. Its mean was 176.18 points, median 175, and standard deviation 35.56. It reached 200 points in 25.5% of runs and 250 in 2.6%. The lowest strategy mean was 127.83; the overall mean was 151.23.

ANOVA effect sizes were approximately 0.797 for reroll strategy, 0.098 for risk, 0.025 for category selection, and essentially zero for scoring focus. These quantify this particular experimental setup, not all sources of skill in Yahtzee. They do not prove the winning heuristic is globally optimal.

The report describes a Streamlit and Plotly dashboard with strategy filters, progress reporting, adjustable simulations from 100 to 2,000 games per strategy, and CSV export. Missing notebooks do not prevent explaining the experiment, but the supplied report alone does not let this site reproduce it or verify a running dashboard.

Sources: Comprehensive Strategy Analysis of Yahtzee Through Discrete-Event Simulation, December 2025 report, results tables and dashboard section; existing resume for dates. The report's cover has inconsistent semester labels, so no semester is inferred. Results are reported, not independently rerun; individual team contributions are not specified.
