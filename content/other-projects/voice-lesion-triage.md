---
type: project
on_resume: false
tier: primary
---

# Voice-based lesion triage

Advanced machine learning, CSCE 4604, Fall 2026. This two-person research project asked whether audio alone could rank recording sessions from the Saarbruecken Voice Database. Each session had three sustained vowels, /a/, /i/ and /u/. The model used no age, sex or diagnosis at inference.

Positive labels included malignant, premalignant and other tumour-associated diagnoses, including some outside the larynx. Negative sessions came from people with other voice disorders. There was no healthy control group. This was a retrospective ranking experiment with no clinical validation. A score between 0 and 1 is uncalibrated and cannot establish a diagnosis or an individual's risk.

Abdelmoniem extracted and cached frozen and contextual XLSR-53 audio features on a GPU. He implemented the PyTorch models, including fusion, losses, temporal attention, the auxiliary head and last-block adaptation. He exported the selected model and built the audio demo with reload checks. His teammate handled the data audit, speaker splits, reference pipeline and evaluation. The two demo examples came from development data.

Development used 1,066 sessions from 792 speakers. Only 31 sessions from 22 speakers were positive. Splits kept each speaker together. Two repeats of three outer folds measured performance. Three inner folds selected the checkpoint and threshold. The team chose the model by pooled out-of-fold session average precision (AP), a ranking measure emphasizing rare positives.

The winning development model averaged frozen convolutional features over time, joined 512 features per vowel into 1,536 inputs, then used two 50-unit hidden layers. It used weighted binary cross-entropy and 75 updates. Its pooled AP was 0.075 versus at most 0.034 for each contextual model. The mean of its six separate fold APs was 0.113. Contextual score scales shifted between refits, hurting pooled ranking.

The final holdout contained 252 sessions from 199 speakers, with just seven positive sessions from six speakers. The team had seen this holdout at an earlier milestone and froze the final settings before reusing it. It was a single-database check, not an independent external test.

At a fixed cutoff of 0.5 the model flagged zero of seven positive sessions. At 0.0125, chosen on development data, it flagged six of seven with 61% specificity. The retrained Paterson recording-only reference using /a/ flagged four of seven with 66% specificity. Specificity measures the share of negative sessions correctly left unflagged. Specificity at 0.5 was not reported.

Final session AP was 0.066 for the three-vowel model versus 0.074 for the reference. The paired difference was -0.008 with a 95% speaker bootstrap interval from -0.116 to 0.062. Speaker AUROC was 0.82 versus 0.69, also with a paired interval including zero. Neither comparison establishes superiority. More positive speakers, external testing and calibration were proposed next steps.

Sources: final revised poster and CSCE 4604 final presentation, slides 2 to 17.
