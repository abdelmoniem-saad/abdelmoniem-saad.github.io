---
type: project
on_resume: false
tier: supplementary
---

# Dimensionality reduction on Parkinson's voice measurements

Coauthored MACT 4233 coursework, Spring 2025. This R analysis compares Principal Component Analysis (PCA) and classical Multidimensional Scaling (MDS) on numeric voice biomarkers from a Parkinson's dataset. Numeric features were standardized and records with missing values omitted.

PCA represents directions of high variance and provides feature loadings for interpretation. Classical MDS instead seeks a representation that preserves pairwise distances. The report's ordinary PCA needed 13 components for 80.2% cumulative variance. After BACON outlier filtering, four components accounted for 80.6%. The report calls this robust PCA, but its described procedure is filtering followed by PCA, not a demonstrated robust low-rank decomposition algorithm. Removing observations also changes the analyzed data, so the reduction is not an equal-data guarantee.

The detailed MDS results give goodness of fit 0.3089 in two dimensions and approximately 0.895 in 16 dimensions. Other prose incorrectly associates a value above 0.89 with a two-dimensional view. These notes follow the numerical results: the two-dimensional visualization did not preserve almost 90% of the distance structure.

This is an exploratory comparison of representations, not a clinically validated Parkinson's detector. No diagnosis, sensitivity, or patient-level prediction accuracy was established by these results. The separate PCA research listed on the resume is not assumed to be this same assignment.

Source: Comparative Analysis of Dimensionality Reduction Techniques, supplied PDF, PCA cumulative-variance results and MDS goodness-of-fit results. Reported results have not been independently rerun.
