---
type: project
on_resume: true
tier: primary
---

# Finding intersectional unfairness

Research / UCPH, TRUSTMIND, LNN LAB. April to June 2026.

Abdelmoniem reviewed five slice discovery methods and designed a benchmark with 195,665 California records from the 2018 US Census American Community Survey (156,532 training and 39,133 test records).

The ACS Income benchmark kept labels and the split fixed, added a synthetic shortcut and refit the classifier. In the stronger setting the shortcut agreed with the label with probability 90% outside the target and 10% inside it, an agreement gap (delta) of 0.8. The target combined three recorded categories: Black, female and the 25 to 35 age bin (25 inclusive, 35 excluded). The injection gave each method a known group to find.

In the original stronger run (seed 0), overall test error fell from 18.1% to 8.13%. For the 188 target records in the test partition, error rose from 11.7% to 38.3%. These figures describe the synthetic intervention, not a naturally occurring disparity.

Exhaustive enumeration and SliceLine ranked the exact target first in the stronger run. A tabular BGGN adaptation used gradient boosting to predict each group's drop in balanced accuracy. When trained and scored on the same 55 groups it ranked the target first. In leave-one-group-out evaluation, each group was scored by a model fitted on the other 54. The target ranked 22nd out of 55. These folds held out groups in the ranking model, separate from the income classifier split.

In the original weaker run at gap 0.6, enumeration ranked the target first, SliceLine at alpha 0.99 missed it in the top ten and out-of-fold BGGN ranked it ninth.

On November 30, 2026 Abdelmoniem reported a bias strength sweep. Five injection seeds at each of five gaps yielded 25 runs. Seed 0 reproduced the original results. At gaps 0.4, 0.5, 0.6, 0.7 and 0.8 respectively, mean target errors were 16.6%, 19.6%, 24.9%, 30.0% and 34.3%. Mean overall errors were 15.7%, 14.4%, 12.8%, 10.7% and 8.0%. Enumeration ranks ranged from 23 to 35, 5 to 21, 1 to 3, first and first. At gap 0.6 mean target balanced accuracy was 0.550 and AUC was 0.634.

Why did changing SliceLine's alpha recover the group? At gap 0.6, raising alpha from 0.99 to 0.999 reduced the size penalty enough to turn the target's score positive. SliceLine only returns positive scores. It went from 0 of 5 seeds at 0.99 to 5 of 5 seeds at 0.999 in the top ten (ranks 1 to 4). The miss came from scoring, not search pruning.

At gap 0.7, enumeration ranked the target first every time. SliceLine still missed all five at alpha 0.99 and found all five at 0.999. Both settings succeeded five times at gap 0.8 and never at 0.4. At 0.5 only alpha 0.999 succeeded, once. The comparison used support 30 and level 3.

For error ratio r (target over overall) and c = 39133 / 188 - 1, alpha must exceed c / (r - 1 + c). This cutoff averaged 0.9955 at gap 0.6. Tuning with a known target gives no universal setting.

BGGN's improvement from 22 to 9 did not hold across seeds. Median out-of-fold ranks were 23 at gap 0.8 and 24 at 0.6. At gaps 0.4, 0.5 and 0.7 they were 18, 17 and 15 respectively. Ranks showed no consistent trend with bias strength.

The website activity's 93.2% overall accuracy and 40% subgroup accuracy are fictional teaching numbers about age and working pattern. Sources: original benchmark and evaluation notebooks, November update note and saved delta sweep notebook.
