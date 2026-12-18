---
type: project
on_resume: false
tier: primary
---

# Tuned In: working memory load from multimodal physiological signals

DSCI 4411, Fall 2026. This team data mining project used an existing PhysioNet dataset to ask whether body and brain signals could distinguish two levels of working memory load in a music experiment. Participants matched a letter either to the previous letter (1-back) or to the letter three places earlier (3-back). The project analyzed recordings from five of eleven participants, with 32 task blocks each and 160 blocks in total.

The team compared logistic regression, support vector machines and random forests using five leave-one-person-out folds. Each test fold contained one person's blocks. Features were normalized within participant across the recorded sessions. These are offline results, with no real-time deployment claim.

Combining body signals and brain measurements from functional near-infrared spectroscopy (fNIRS) gave an RBF support vector machine 61.9% balanced accuracy for classifying task load. The guessing baseline was 50%. It classified 49 of 80 easy blocks and 50 of 80 hard blocks correctly. The best body-only and brain-only models each also scored 61.9%. Combining the signals gave no gain on this measure.

A separate random forest using task behavior reached 90.6% balanced accuracy. Accuracy, missed responses and reaction times directly reflect task performance. This reference cannot be described as performance from physiological sensors. The report flags five zero accuracy values retained after an answer-key mismatch, a caveat for behavioral comparisons.

For a different question, classifying the music session, combined signals gave 66.3% balanced accuracy with a random forest. Body signals alone reached 68.1% with logistic regression. Calming music always came first and vexing music second. Practice and fatigue could also distinguish the sessions, so the analysis cannot isolate a causal effect of music. The team also used a Bayesian network and Apriori association rules.

Sources: DSCI 4411 report, classification code and saved score tables. Individual implementation roles were not listed.
