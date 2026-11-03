---
type: project
on_resume: true
tier: primary
---

# Comparing human and gorilla fibroblast gene expression

Bioinformatics coursework, BIOL 3600, Fall 2025. Abdelmoniem reanalyzed published microarray data from Karaman and colleagues (2003), rather than collecting new biological samples. Six fibroblast samples comprised three human and three gorilla samples, measured on the Affymetrix HG-U95Av2 platform.

The report describes an R and Bioconductor workflow: fit a human-versus-gorilla contrast with limma, apply empirical Bayes moderation, control multiple testing with Benjamini-Hochberg FDR below 0.05, and annotate probes using hgu95av2.db and annaffy. MA plots, volcano plots, and a heatmap of the top 50 genes support exploration. Tools include gplots for visualization.

The analytical purpose was to investigate cross-species expression differences and learn a differential-expression workflow. The source reports exceptionally large values labeled logFC, including values above 10,000, while the included code does not clearly establish log transformation. Expression scale and preprocessing need verification before interpreting those values as biological fold changes. These notes therefore do not present particular fold changes or biological discoveries as validated results.

Limitations include three samples per species, the older microarray platform, annotation assumptions, and unresolved preprocessing. Gene Ontology or pathway analysis and RNA-seq validation are suggested extensions, not demonstrated completed work. This project is distinct from the later NUDT2 knockout RNA-seq and REXO2 protein-structure work.

Source: Comparative Analysis of Gene Expression Patterns in Human and Gorilla Fibroblasts, supplied PDF, methods, results tables, code, and discussion. The resume also lists this project. Results have not been independently rerun.
