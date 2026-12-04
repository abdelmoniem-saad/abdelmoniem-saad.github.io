---
type: project
on_resume: true
tier: primary
---

# Modeling global life expectancy

Statistical modeling. September to December 2025.

Coauthored coursework investigating associations with life expectancy using WHO global health data distributed through Kaggle. The raw dataset had 2,938 country-year observations across 193 countries from 2000 through 2015. Dropping records with missing response or adult mortality left 2,928; removing 16 influential observations later left 2,912 for the final analysis. Other numeric missing values were median-imputed, and countries were grouped into six continents.

The analysis progressed from multiple regression to log transformations of seven skewed predictors, interaction terms, influence diagnostics, and Principal Component Regression. The team used interactions to allow different schooling and income-composition slopes by development status, HIV slopes by continent, and time trends by status. Adding the four interactions improved fit over the additive model in the report's F-test (F = 10.37, p < 0.001). Severe multicollinearity motivated PCR: the interaction model included VIF values above 200,000 and a condition number around 1,449.

The final report gives adjusted R-squared of 0.883 and residual standard error of 3.22 years. These describe fit to the observations used for the model. Estimating error for an unseen country would require a separate evaluation on countries held out of fitting. All 19 numeric principal components were retained alongside categorical and interaction terms. Keeping every component preserves the information in the standardized numeric predictors, but each component combines measurements. Its coefficient is harder to interpret in the original units of schooling, income or another individual predictor.

Limitations: observational associations do not establish causes. Country-year records were treated as independent rather than modeled with country effects. Median imputation and continent aggregation lose information. Formal normality and heteroscedasticity tests report small p-values despite reassuring narrative conclusions. Do not claim all assumptions passed or that the complete final design was independently verified as free of collinearity. Panel models, ridge regression, and LASSO are proposed next steps, not completed comparisons.

Tools and methods: R, regression, Principal Component Regression, ANOVA.

Sources: A Comprehensive Regression Analysis Using WHO Global Health Data: Predicting Life Expectancy, report.pdf and dataset_explanation.pdf, December 2025, MACT 4231. Resume supplies the project dates. Reported results have not been rerun from code here; team results are not assigned to individual contributors.
