---
type: project
on_resume: false
tier: primary
---

# How this personal website was built

I am building this student project with AI coding assistance. The room is the interface; Ask retrieves evidence. These are my choices and the alternatives.

## 1. Start with evidence

I turn the resume and reports into short notes, keeping methods, results, and caveats together. Alternatives considered: Indexing every PDF and TeX copy, or cutting every file into fixed-size blocks. Reason: One note per topic avoids duplicate evidence. I leave private details out and keep proposals separate from completed work.

## 2. Retrieve before answering

I use retrieval-augmented generation (RAG): find relevant notes, then ask a model to answer from them. Alternatives considered: Sending the whole collection with each question, or fine-tuning a model. Reason: Retrieval keeps the input small and makes new work easy to add. It is a concrete information-retrieval project, not just a chat API.

## 3. Choose an embedding model

Qwen3 Embedding 0.6B on Workers AI, with 1,024-dimensional vectors. Alternatives considered: A paid embedding API, or running MiniLM locally for visitor queries. Reason: The zero-cost requirement rules out paid APIs. Qwen supports longer inputs and multilingual retrieval without hosting model weights myself. Those capabilities still need testing on my content.

## 4. Keep search simple

I prepare document vectors ahead of time. At question time, I embed the query and rank every note by cosine similarity, returning four. Alternatives considered: An always-running vector database or approximate nearest-neighbor index. Reason: The collection is small enough for exact search. Fewer moving parts help me inspect the retrieval step; a larger collection may justify a database later.

## 5. Generate, then check

Qwen3 30B A3B FP8 receives the selected notes and streams an answer. I ask it to admit missing information. Alternatives considered: Llama 3.3 70B, compared in three small trial cases. Reason: Qwen used less of the free allowance with no observed answer-quality disadvantage in those cases. That is a smoke check, not a general model ranking. I test source retrieval separately below.

## 6. Fit the free setup

Plain HTML, CSS, and JavaScript, with GitHub Pages and a Cloudflare Worker as the hosting plan. Alternatives considered: A Render server and periodic requests to keep it awake. Reason: Static pages and a Worker need no keep-alive job. AI still has latency and a daily quota. Native WebGL adds depth; SVG remains a fallback. A custom renderer avoids a 3D library but needs more maintenance.

## Limits and evaluation

Only curated notes are searchable. Missing figures, notebooks, and unverified report claims are not silently filled in. Workers AI Free shares 10,000 neurons per day across indexing and answers. Exhausting the allowance stops AI requests; there is no paid fallback. Public notes are processed by Cloudflare. Prompt instructions do not make private information safe to publish. Retrieving the right source does not guarantee a correct answer. This small evaluation is authored from the same collection, not an independent benchmark.

Each question names one expected source. Hit rate measures whether that source appears among the first 1, 3, or 4 results. It does not measure answer accuracy, citation quality, or refusal behavior. These are English questions; Arabic retrieval has not been evaluated here.

Source: the implemented local website and recorded design decisions, summarized with AI assistance at Abdelmoniem's request on November 2, 2026. The first person in this build explanation is editorial copy for the owner, not the chat assistant claiming to be him.
