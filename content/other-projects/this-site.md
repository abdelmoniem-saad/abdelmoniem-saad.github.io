---
type: project
on_resume: false
tier: primary
---

# How this personal website was built

The laptop searches one index of public notes. Our thesis studied federated RAG across separate providers. This site does not use the thesis router.

## 1. Start with evidence

I turn the resume and reports into short notes, keeping methods, results, and caveats together. Alternatives considered: Indexing every PDF and TeX copy, or cutting every file into fixed-size blocks. Reason: One note per topic avoids duplicate evidence. I leave private details out and keep proposals separate from completed work.

## 2. Retrieve before answering

I use retrieval-augmented generation (RAG): find relevant notes, then ask a model to answer from them. Alternatives considered: Sending the whole collection with each question, or fine-tuning a model. Reason: Retrieval keeps the input small and makes new work easy to add. It is a concrete information-retrieval project, not just a chat API.

## 3. Choose an embedding model

Qwen3 Embedding 0.6B on Workers AI produces 1,024-dimensional vectors. I considered a paid embedding API and local MiniLM. Qwen supports longer inputs and multilingual retrieval without hosting model weights myself.

## 4. Keep search simple

I prepare document vectors ahead of time. At question time, I embed the query and rank every note by cosine similarity, returning four. Alternatives considered: An always-running vector database or approximate nearest-neighbor index. Reason: The collection is small enough for exact search. Fewer moving parts help me inspect the retrieval step; a larger collection may justify a database later.

## 5. Generate, then check

I originally compared Qwen3 30B and Llama 3.3 70B in three small trials. Qwen used less of the free allowance in those trials. Cloudflare retired that Qwen generation model on November 20, 2026. On December 4 I tested Gemma 4 26B locally using the existing Qwen embedding model. Switching off thinking mode let Gemma stream an answer within the existing 768-token limit.

## 6. Fit the free setup

Plain HTML, CSS, and JavaScript, with GitHub Pages and a Cloudflare Worker as the hosting plan. Alternatives considered: A Render server and periodic requests to keep it awake. Reason: Static pages and a Worker need no keep-alive job. AI still has latency and a daily quota. Native WebGL adds depth; SVG remains a fallback. A custom renderer avoids a 3D library but needs more maintenance.

## Limits and evaluation

Only public notes go to Cloudflare. When the daily free AI allowance runs out, Ask stops answering. The room, projects and photographs stay available. Indexing and answers share 10,000 neurons per day.

The retrieval check uses 34 English questions. It counts how often the expected note ranks first, in the top three or in the top four.

On November 17, 2026 a simulated reader supplied eight questions. In the live test the relevant note ranked first six times and second once. Ask acknowledged an undocumented personal detail. The penguin reply used the second note correctly, but a Yahtzee follow-up blurred variation across strategy averages with variation in scores.

With revised notes, explicit averaging instructions and thinking off, Gemma distinguished strategy means and gave both reroll averages correctly.

On December 21, 2026 a separate Gemma request generated ten questions from titles and topic instructions, including three in Egyptian Arabic. In the first local trial all nine source-based turns retrieved the necessary notes in the top four. Eight of ten replies passed a review for accuracy and relevance. One Arabic follow-up confused slice rankings and a Yahtzee follow-up repeated itself. This small check shares a model with Ask.

Source: the website implementation, recorded design decisions, live answer review and local follow-up check.
