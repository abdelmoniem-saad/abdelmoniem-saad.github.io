---
type: project
on_resume: false
tier: primary
---

# AUC senior thesis and graduation project

Abdelmoniem Saad's Data Science capstone at the American University in Cairo is titled Fairness in Federated Retrieval-Augmented Generation (RAG). His team studied which sources a chatbot overlooks. They designed a router that remembers when it has skipped a useful collection. Exposure disparity fell by 79% on the fixed test split. The effect on citation support remains uncertain.

Abdelmoniem worked with Basmala K. Abdelmagid and Mariam Aref under the supervision of Dr. Noha Youssef and the Central Bank of Egypt (CBE). Senior Project I (DSCI 4416, Fall 2026) was the first semester of the thesis. The defense materials describe the team's results without assigning individual tasks.

## Federated RAG routing results and citation support

For their thesis, Abdelmoniem's team studied a router that chooses four of sixteen independent collections (providers) to search for each question. A provider that keeps coming fifth never gets searched. They defined fairness as matching each provider's share of contacts to its share of relevant evidence across questions. The fairness measure concerns providers, not groups of users.

FeB4RAG supplied 790 requests with saved top ten results per provider, each graded from 0 to 3 by a language model. A provider's gain is the sum of those grades. The team used 443 requests for training, 110 for tuning and 237 for testing, with 948 test contacts. Evidence coverage counts shared documents once.

A frozen FLAN-T5-Large encoder produced question vectors and provider profiles based on 32 training passages each. Two neural networks used those features and provider identity. The binary scorer predicted whether any result was relevant. The graded scorer predicted gain divided by 30. Both learned from the same 7,088 question-provider pairs. The team also adapted ReSLLM and RAGRoute as comparisons.

The target for each provider was four times its share of predicted relevance, capped at one. The router added lambda times the prior exposure deficit to normalized relevance and picked the top four. After each question the deficit increased by the target and decreased by one if contacted, with a floor of zero. Development tuning chose lambda 0.2 under a two percentage point coverage loss limit. On five test orders the graded scorer stayed within that limit every time. The binary scorer crossed it twice.

On the fixed test split, the graded router cut exposure disparity by 79% from 0.214 to 0.045. Disparity is half the sum of absolute gaps between contact shares and evidence shares. DBpedia went from 13 to 58 searches and MS MARCO from 167 to 109. Worst-provider recall rose from 8.4% (DBpedia) to 24.9% (Signal-1M). DBpedia itself reached 35.9%.

Evidence coverage went from 49.2% to 48.5%. The paired change was minus 0.65 percentage points (95% interval minus 1.7 to plus 0.4, 2,000 paired resamples). Both fairness measures improved on five additional splits. Mean coverage rose 0.23 points across those splits. Coverage equivalence was not established.

An early judge accepted all 119 cited claims in a pilot. In the main study Qwen3-8B answered 90 paired questions where routes differed, once per policy. The generator saw one short passage per provider. Only one provider changed in 57 pairs.

Did the sources better support the answers? Across 300 cited sentences, MiniCheck estimated a drop of 2.1 percentage points in citation support and GPT-OSS a rise of 0.8. Both 95% intervals included zero. The effect remains uncertain. Human review was still pending.

The team planned to test another federation, run the original 13-provider RAGRoute configuration and have two people review the answers in Senior Project II (DSCI 4417). These were plans at the first defense. The website's Ask uses one index of notes, separate from the thesis experiment.

Sources: Fall 2026 progress presentation, defense script and accompanying lessons.
