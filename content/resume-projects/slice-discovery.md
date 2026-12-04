---
type: project
on_resume: true
tier: primary
---

# Finding intersectional unfairness

Research / UCPH, TRUSTMIND, LNN LAB. April to June 2026.

Abdelmoniem reviewed five approaches to slice discovery and designed a benchmark using 200,000 US Census records. The research question was whether a method could recover a known intersectional subgroup whose model predictions had become worse, even as overall predictions improved.

The ACS Income benchmark kept the income labels and train/test split fixed. It added a synthetic shortcut feature that usually agreed with the label for other records and usually disagreed for the target group, then refit the classifier. In the stronger setting the agreement probabilities were 90% and 10%, a difference of 0.8. The target was the intersection of three recorded categories: Black, female, and the 25 to 35 age bin. The deliberate injection provides a known answer against which to check each method.

In the stronger run, overall test error fell from 18.1% to 8.13%. For the 188 target records in the test partition, error rose from 11.7% to 38.3%. These percentages describe errors on the income prediction task after a synthetic intervention. They do not establish a naturally occurring disparity in Census data.

Exhaustive enumeration and SliceLine each ranked the exact target first in the stronger run. A tabular BGGN adaptation used gradient boosting to predict each group's drop in balanced accuracy. When trained and scored on the same 55 groups it ranked the target first. In leave-one-group-out evaluation, each group's score came from a model fitted on the other 54. The target ranked 22nd out of 55. This out-of-fold ranking tests scoring a group whose measured drop was withheld. These folds refer to groups in the ranking model, distinct from the income classifier's train/test split.

The weaker run used the same split with an agreement difference of 0.6. Enumeration still ranked the exact target first, SliceLine missed it in the first ten, and BGGN recovered it within ten but outside the first five. Someone inspecting only five results would find the target with enumeration alone in the weaker run.

The website activity uses a separate fictional group defined by age and working pattern. Its 93.2% overall accuracy and 40% subgroup accuracy are teaching numbers. The research used the Census benchmark and reports error rates above. Sources: supplied resume, injection verification and evaluation tables, and comparison notebook. These are saved project results. Personal reactions and individual ownership of each implementation are undocumented.
