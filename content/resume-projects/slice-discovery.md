---
type: project
on_resume: true
tier: primary
---

# Finding intersectional unfairness

Research / UCPH, TRUSTMIND, LNN LAB. April to June 2026.

Abdelmoniem reviewed five slice discovery methods and designed a benchmark with 195,665 California records from the 2018 US Census American Community Survey (156,532 training and 39,133 test records).

The ACS Income benchmark kept labels and the split fixed, added a synthetic shortcut and refit the classifier. The target was 188 Black women aged 25 through 34 in the test set. At an agreement gap (delta) of 0.8, shortcut agreement with the label was 90% outside that group and 10% inside. This planted a known failure for each method to find.

In the original single run (seed 0, gap 0.8), overall test error fell from 18.1% to 8.13%. Target error rose from 11.7% before intervention to 38.3% at gap 0.8. This disparity was synthetic.

Exhaustive enumeration and SliceLine ranked the exact target first in the stronger run. A tabular BGGN adaptation used gradient boosting to predict each group's drop in balanced accuracy. When trained and scored on the same 55 groups it ranked the target first. In leave-one-group-out evaluation, each group was scored by a model fitted on the other 54. The target ranked 22nd out of 55. These folds held out groups in the ranking model, separate from the income classifier split.

In the original weaker run at gap 0.6, enumeration ranked the target first, SliceLine at alpha 0.99 missed it in the top ten and out-of-fold BGGN ranked it ninth.

On November 30, 2026 Abdelmoniem reported a bias strength sweep. Across 25 runs, as the gap widened from 0.4 to 0.8 the small group's mean error rose from 16.6% to 34.3% while overall error fell from 15.7% to 8.0%. Seed 0 reproduced the original results.

Five-seed means and exhaustive enumeration ranks by gap:
Gap 0.4: target 16.6%, overall 15.7%, ranks 23 to 35.
Gap 0.5: target 19.6%, overall 14.4%, ranks 5 to 21.
Gap 0.6: target 24.9%, overall 12.8%, ranks 1 to 3. Mean target balanced accuracy 0.550, AUC 0.634.
Gap 0.7: target 30.0%, overall 10.7%, first every time.
Gap 0.8: target 34.3%, overall 8.0%, first every time.

Why did changing SliceLine's alpha recover the group? At gap 0.6, raising alpha from 0.99 to 0.999 reduced the size penalty enough to turn the target's score positive. SliceLine only returns positive scores. It went from 0 of 5 seeds at 0.99 to 5 of 5 seeds at 0.999 in the top ten (ranks 1 to 4). The miss came from scoring, not search pruning.

At gap 0.7, enumeration ranked the target first every time. SliceLine still missed all five at alpha 0.99 and found all five at 0.999. Both settings succeeded five times at gap 0.8 and never at 0.4. At 0.5 only alpha 0.999 succeeded, once. The comparison used support 30 and level 3.

For error ratio r (target over overall) and c = 39133 / 188 - 1, alpha must exceed c / (r - 1 + c). This cutoff averaged 0.9955 at gap 0.6. Tuning with a known target gives no universal setting.

BGGN's improvement from 22 to 9 did not hold across seeds. Median out-of-fold ranks were 23 at gap 0.8 and 24 at 0.6. At gaps 0.4, 0.5 and 0.7 they were 18, 17 and 15 respectively. Ranks showed no consistent trend with bias strength.

The website activity's 93.2% overall accuracy and 40% subgroup accuracy are fictional teaching numbers about age and working pattern. Sources: original benchmark and evaluation notebooks, November update note and saved delta sweep notebook.
