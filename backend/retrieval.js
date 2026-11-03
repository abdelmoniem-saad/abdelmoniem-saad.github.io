import knowledge from "./knowledge.js";

function normalizeVector(vector, dimensions) {
  if (!Array.isArray(vector) || vector.length !== dimensions || !vector.length) {
    throw new Error("Embedding dimensions do not match");
  }
  if (!vector.every(Number.isFinite)) {
    throw new Error("Embedding values must be finite numbers");
  }
  const magnitude = Math.hypot(...vector);
  if (!Number.isFinite(magnitude) || magnitude === 0) {
    throw new Error("Embedding magnitude is invalid");
  }
  return vector.map(value => value / magnitude);
}

export function rankChunks(index, queryVector, k = 4) {
  if (!Number.isInteger(k) || k < 1) {
    throw new Error("k must be a positive integer");
  }
  if (!Array.isArray(index.chunks) || !Number.isInteger(index.dimensions)) {
    throw new Error("Index is invalid");
  }
  if (index.chunks.length === 0) {
    return [];
  }
  const normalizedQuery = normalizeVector(queryVector, index.dimensions);
  return index.chunks.map(chunk => {
    const vector = normalizeVector(chunk.embedding, index.dimensions);
    const score = vector.reduce((sum, value, position) => sum + value * normalizedQuery[position], 0);
    return { text: chunk.text, metadata: chunk.metadata, score };
  }).sort((left, right) => right.score - left.score).slice(0, k);
}

export async function retrieveChunks(query, ai, k = 4, index = knowledge) {
  if (typeof query !== "string" || !query.trim() || new TextEncoder().encode(query).length > 6000) {
    throw new Error("Query must contain text within the 6000-byte limit");
  }
  if (!Number.isInteger(k) || k < 1) {
    throw new Error("k must be a positive integer");
  }
  if (index.model !== "@cf/qwen/qwen3-embedding-0.6b" || typeof index.queryInstruction !== "string" || !index.queryInstruction.trim()) {
    throw new Error("Index model or query instruction is invalid");
  }
  if (!Array.isArray(index.chunks)) {
    throw new Error("Index chunks are invalid");
  }
  if (index.chunks.length === 0) {
    return [];
  }
  const result = await ai.run(index.model, {
    queries: [query],
    instruction: index.queryInstruction
  });
  if (!Array.isArray(result?.data) || result.data.length !== 1) {
    throw new Error("Embedding response count does not match the input");
  }
  return rankChunks(index, result.data[0], k);
}
