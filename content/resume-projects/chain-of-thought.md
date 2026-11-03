---
type: project
on_resume: true
tier: primary
---

# How reliable is a model's reasoning?

LLM evaluation. September to December 2025.

Abdelmoniem's project investigated whether observable features of model answers could predict a weak proxy for reasoning reliability. The supplied material includes a proposal, data preparation, baseline comparisons, two design versions, an application report, and a consolidated paper. Later reports add results beyond the resume summary.

Data preparation reduced the GTA corpus from 430,788 records to 303,696, chiefly by removing missing reference answers or reasoning. The target was TF-IDF cosine similarity between a model answer and a reference answer. This is lexical agreement, not a human judgment of logical correctness. The corpus spans 33 sources and is dominated by DeepSeek R1 outputs.

Thirty interpretable features covered length, mathematical content, logic markers, alignment, cohesion, and semantics. The expanded representation had 4,539 numeric features including embeddings and categorical information. Phase 3 describes an 80/20 split, incremental scaling, and NumPy memory-mapped arrays to manage memory.

The baseline table reports random forest regression R-squared 0.824376 and MSE 0.009425. These measure prediction of the lexical similarity target, not accuracy at detecting correct reasoning. MLP and decision tree classifiers both reached macro F1 of 0.71 on score bins. Requested quantile bins collapsed from five to four because of repeated scores. These are report results, not independently rerun experiments.

The revised Phase 4 design proposed a neural network with 256- and 128-unit hidden layers. Phase 5 instead describes a scikit-learn MLPRegressor with one 256-unit hidden layer, ReLU activation, and predictions clipped to 0 through 1. It reports a Flask application with prediction and feedback endpoints and a retraining loop. The supplied collection contains reports, not the application or notebooks, so live deployment and reproducibility are not verified. A proposal is not evidence that every proposed component was implemented.

Limitations: reference similarity can reward superficial wording; dominant model families and skewed labels limit generalization. Reports disagree about aspects of validation and model design. Phase 5's input list mentions the TF-IDF-derived label, which needs a feature audit for potential target leakage. Do not claim that leakage is confirmed, that source-held-out validation is verified, or that this system independently proves reasoning correctness.

Tools and methods: Python, scikit-learn, TF-IDF, feature engineering, random forests, neural networks, NumPy memmap, Flask.

Sources: Interpretable Reliability Assessment for Chain-of-Thought Reasoning in Large Language Models, phase1.pdf through phase5.pdf (including phase4-1.pdf and phase4-2.pdf), and research.pdf. Dataset and metrics are from Phases 2 and 3; implementation scope is from Phase 5. Individual contributions within the project are not itemized in these notes.
