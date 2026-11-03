---
type: project
on_resume: true
tier: primary
---

# Language detection with tries

Natural language processing. February to May 2025.

Implemented an interpretable, lightweight language detection system using Trie data structures. Combined application development with a comparative survey of existing NLP approaches.

Tools and methods: C++.

LangWitch is a coauthored C++ language detector for English, French, German, Spanish, and Italian. It loads approximately 10,000 common words per language into separate tries. Text normalization handles case and punctuation, with optional accent handling. Tokens are looked up across the dictionaries; language matches are aggregated into scores, with ties and ambiguous words exposed rather than hidden.

The reports describe Levenshtein-distance fuzzy matching for misspelled words and a word-match matrix showing which languages match each token. That matrix is an explanation of dictionary evidence, not a classification confusion matrix from a labeled benchmark. Exact trie lookup is O(k) for a word of length k; fuzzy matching adds work, so the entire detector cannot be assigned that same bound without qualification.

The project explores interpretability and lightweight implementation compared with statistical n-gram approaches. More than 20 illustrative sentences were tested, including short greetings, misspellings, and accented words. Examples also expose failures: out-of-vocabulary words, shared words such as pizza, short inputs, and noisy text can produce ambiguity or errors. There is no aggregate validated accuracy or controlled speed comparison in the supplied reports. Do not claim it outperforms neural or n-gram detectors.

Sources: Langwitch Trie-Based Language Detection NLP, paper.pdf and report.pdf, methodology and example results; existing resume for project dates. Missing implementation files mean behavior is described from the reports rather than rerun here. Individual contributions within the team are not itemized.
