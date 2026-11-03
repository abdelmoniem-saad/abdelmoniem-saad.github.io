---
type: project
on_resume: false
tier: supplementary
---

# Penguin species classification: FLDA and multinomial regression

Coauthored MACT 4233 coursework, Spring 2025. The classification analysis compares Fisher's Linear Discriminant Analysis (FLDA) with multinomial logistic regression on Adelie, Chinstrap, and Gentoo penguins. Four morphological measurements were used: bill length, bill depth, flipper length, and body mass. Missing records were omitted and numeric inputs scaled. The implementation language was R.

FLDA had a reported internal error of 1.20% and leave-one-out cross-validation error of 1.50%. Multinomial regression had zero internal error but a higher leave-one-out error of 2.10%. The comparison illustrates why a perfect fit to the training sample is not proof of better generalization. Leave-one-out validation reuses this dataset through repeated splits; it is not testing on a new external dataset.

The report examined distributional assumptions and noted unequal class covariance matrices, a limitation for FLDA. These metrics are as reported, with no notebook supplied for independent rerunning. The beginning of the PDF contains clustering background that does not match its later classification analysis. These notes use the classification methods and results, without treating that background as an additional classification experiment. The separate clustering project has its own source entry.

Source: Comparative Analysis of Classification Algorithms, supplied PDF, classification methods, error-rate comparison, and discussion. Team findings are not attributed as individual contributions.
