---
type: project
on_resume: false
tier: primary
---

# How this personal website was built

The room is the interface. When someone asks a question, the laptop searches my project notes for evidence.

## 1. Start with evidence

I turn the resume and reports into short notes, keeping methods, results, and caveats together. Alternatives considered: Indexing every PDF and TeX copy, or cutting every file into fixed-size blocks. Reason: One note per topic avoids duplicate evidence. I leave private details out and keep proposals separate from completed work.

## 2. Retrieve before answering

I use retrieval-augmented generation (RAG): find relevant notes, then ask a model to answer from them. Alternatives considered: Sending the whole collection with each question, or fine-tuning a model. Reason: Retrieval keeps the input small and makes new work easy to add. It is a concrete information-retrieval project, not just a chat API.

## 3. Choose an embedding model

Qwen3 Embedding 0.6B on Workers AI, with 1,024-dimensional vectors. Alternatives considered: A paid embedding API, or running MiniLM locally for visitor queries. Reason: The zero-cost requirement rules out paid APIs. Qwen supports longer inputs and multilingual retrieval without hosting model weights myself. Those capabilities still need testing on my content.

## 4. Keep search simple

I prepare document vectors ahead of time. At question time, I embed the query and rank every note by cosine similarity, returning four. Alternatives considered: An always-running vector database or approximate nearest-neighbor index. Reason: The collection is small enough for exact search. Fewer moving parts help me inspect the retrieval step; a larger collection may justify a database later.

## 5. Generate, then check

I originally compared Qwen3 30B and Llama 3.3 70B in three small trials. Qwen used less of the free allowance in those trials. Cloudflare retired that Qwen generation model on November 20, 2026. On December 4 I tested Gemma 4 26B locally using the existing Qwen embedding model. Switching off thinking mode let Gemma stream an answer within the existing 768-token limit.

## 6. Fit the free setup

Plain HTML, CSS, and JavaScript, with GitHub Pages and a Cloudflare Worker as the hosting plan. Alternatives considered: A Render server and periodic requests to keep it awake. Reason: Static pages and a Worker need no keep-alive job. AI still has latency and a daily quota. Native WebGL adds depth; SVG remains a fallback. A custom renderer avoids a 3D library but needs more maintenance.

## Limits and evaluation

Only curated public notes go to Cloudflare. Workers AI Free shares a daily allowance of 10,000 neurons across indexing and answers. Requests stop when it runs out.

The retrieval check uses 21 authored English questions. It counts how often the expected note ranks in the top one, three or four. Arabic retrieval is untested.

On November 17, 2026, a simulated reader supplied eight questions before seeing the notes. On the live site, the relevant note ranked first on six turns and second on one. The eighth asked for an undocumented personal detail and Ask admitted the gap. The penguin reply used the second-ranked note correctly. The Yahtzee follow-up kept the topic but described variation across strategy averages as variation in scores. Getting the right source still leaves room for a misleading answer.

In the first local Gemma trial, the Yahtzee follow-up still said “variation in scores.” I asked the model to name what was averaged and switched off thinking mode. On the repeat it identified variation across strategy means and gave the High Value and Straight Focus averages correctly. This was one conversation with revised notes.

Source: the website implementation, recorded design decisions, live answer review and local follow-up check.
