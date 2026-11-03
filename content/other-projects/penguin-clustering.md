---
type: project
on_resume: false
tier: supplementary
---

# Penguin clustering: distances, linkage, and k-means

Coauthored MACT 4233 coursework, Spring 2025, implemented in R. Four scaled penguin measurements, bill length, bill depth, flipper length, and body mass, were clustered without species labels. Known species were used afterward for a comparison with the clusters, not as training targets.

The report compares 50 configurations: 25 hierarchical combinations and 25 k-means runs. Hierarchical options include Euclidean, Manhattan, maximum, Canberra, and Mahalanobis distances with single, complete, average, centroid, or Ward linkage. K-means variants include Hartigan-Wong, Lloyd, and MacQueen, exploring two through five clusters. An elbow analysis motivated three clusters, consistent with the three species.

At three clusters, maximum distance with complete linkage reported a between-cluster to total sum-of-squares ratio of 0.7150 and a species-mapping misclassification rate of 0.0180. Euclidean distance with Ward linkage reported 0.7123 and 0.0329. The three-cluster Lloyd run reported 0.7217 and 0.0778. A larger separation ratio did not automatically give the closest species match.

The table's R-squared label means explained dispersion, not supervised prediction accuracy. Errors are computed by mapping clusters to species within the same dataset, not on held-out examples. More clusters can improve these metrics while splitting natural species groups; some five-cluster rows have lower error than the highlighted three-cluster result. Therefore the 1.8% figure should not be called the lowest error across all 50 runs. Outlier handling was not explicitly performed.

Source: Comparative Analysis of Clustering Algorithms, supplied PDF, methods, 50-run table, and discussion. Results have not been rerun and individual team contributions are not specified.
