---
type: project
on_resume: true
tier: primary
---

# Modeling global life expectancy

Statistical modeling. September to December 2025.

Coauthored coursework investigating associations with life expectancy using WHO global health data distributed through Kaggle. The raw dataset had 2,938 country-year observations across 193 countries from 2000 through 2015. Dropping records with missing response or adult mortality left 2,928; removing 16 influential observations later left 2,912 for the final analysis. Other numeric missing values were median-imputed, and countries were grouped into six continents.

The analysis progressed from multiple regression to log transformations of seven skewed predictors, interaction terms, influence diagnostics, and Principal Component Regression. Interactions included schooling by development status, income composition by status, HIV by continent, and year by status. Severe multicollinearity motivated PCR: the interaction model included VIF values above 200,000 and a condition number around 1,449.

The final report gives adjusted R-squared of 0.883 and residual standard error of 3.22 years. The 0.883 figure is adjusted R-squared, not an independently measured prediction accuracy. The residual error is a fitted-model diagnostic, not held-out test error. All 19 numeric principal components were retained alongside categorical and interaction terms, so the analysis should not be described as selecting a small subset of components.

Limitations: observational associations do not establish causes. Country-year records were treated as independent rather than modeled with country effects. Median imputation and continent aggregation lose information. Formal normality and heteroscedasticity tests report small p-values despite reassuring narrative conclusions. Do not claim all assumptions passed or that the complete final design was independently verified as free of collinearity. Panel models, ridge regression, and LASSO are proposed next steps, not completed comparisons.

Tools and methods: R, regression, Principal Component Regression, ANOVA.

Sources: A Comprehensive Regression Analysis Using WHO Global Health Data: Predicting Life Expectancy, report.pdf and dataset_explanation.pdf, December 2025, MACT 4231. Resume supplies the project dates. Reported results have not been rerun from code here; team results are not assigned to individual contributors.
