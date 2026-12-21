import knowledge from "./knowledge.js";

const common = new Set("a an and are as at be by can could did do does for from had has have he her him his how i in is it its me of on or our she that the their them there these they this those to was we were what when where which who why will with would you your".split(" "));
const smallNumbers = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const tens = "zero ten twenty thirty forty fifty sixty seventy eighty ninety".split(" ");

function terms(text) {
  const normalized = text.toLowerCase()
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .replace(/\b(?:one|a) hundred per\s*cent\b/g, "100%")
    .replace(/\b(?:([a-z]+)[ -])?([a-z]+)\s+per\s*cent\b/g, (phrase, prefix, word) => {
      const unit = smallNumbers.indexOf(word);
      const decade = tens.indexOf(prefix);
      if (unit >= 0 && unit < 10 && decade >= 2) return (10 * decade + unit) + "%";
      const value = unit >= 0 ? unit : tens.indexOf(word) * 10;
      return value < 0 ? phrase : (prefix ? prefix + " " : "") + value + "%";
    })
    .replace(/(\d)\s*(?:per\s*cent\b|%)/g, "$1%")
    .replace(/(\.\d*?[1-9])0+\b/g, "$1");
  const tokens = normalized.match(/\p{L}[\p{L}\d]*|\d+(?:\.\d+)?%?/gu) || [];
  return new Set(tokens.filter(word => !common.has(word)).map(word => word
    .replace(/^([a-z]{3,}[^siu])s$/, "$1")
    .replace(/^([a-z]{6,})(?:ing|ed)$/, "$1")
    .replace(/^([a-z]{3,}ic)al$/, "$1")));
}

const subjects = new Set("site laptop rag internship minor scholarship club degree gpa contact phone email detector langwitch cilantro athlon aaib census".split(" "));
const generic = new Set("model game mean learning personal built project finding using reliable research simulation dataset language".split(" "));
const followUpTerms = terms("more much many long further better best personally example percent percentage result method decision model score error limitation responsibility responsibilities contribution compare difference approach approaches sample code tool data dataset project experiment team implementation accuracy strategy learned learn");
for (const chunk of knowledge.chunks) {
  const title = chunk.text.split("\n", 1)[0];
  for (const word of terms(title)) {
    if (!generic.has(word)) subjects.add(word);
  }
}

export function needsContext(message) {
  if (!/\p{Script=Latin}/u.test(message)) return true;
  const comparison = /\b(?:compare|comparing|compared|unlike|difference|different|similar|versus|vs)\b/i.test(message);
  if (comparison && /\b(?:it|that|those|them|this one|previous|earlier)\b/i.test(message)) return true;
  const words = [...terms(message)];
  if (words.some(word => subjects.has(word)) || /\bwhat (?:time|day|date) is it\b/i.test(message)) return false;
  return !words.length || /\b(?:it|its|they|them|their|this|that|these|those|both|same|other|former|latter|earlier|above|there)\b/i.test(message)
    || /^(?:and|but|so|then|what about|how about|tell me more|go deeper|why|which one|any)\b/i.test(message.trim())
    || (words.length <= 5 && words.some(word => /^\d/.test(word) || followUpTerms.has(word)));
}

const passageClues = [
  [/\b(?:why|reason)\b/i, /\b(?:reason|because|enough|precision|instead)\b/i],
  [/\b(?:compare|difference|results?|outcome|reveal|mattered|score|accuracy|hold up|happened)\b/i, /\d%|\d\.\d+|\branked\b/i],
  [/\b(?:difference|outcome|reveal|mattered|impact|effect)\b/i, /\b(?:variation|effect|accounted|fell|rose)\b/i],
  [/\b(?:example|actual|fictional|illustration)\b/i, /\b(?:fictional|teaching|illustrative)\b/i],
  [/\b(?:optimal|always|guarantee|verified)\b/i, /\b(?:does not|cannot|unverified|limitation|not verified)\b/i],
  [/\b(?:finished|completed|done|status)\b/i, /\b(?:progress|completion|completed|ongoing)\b/i],
  [/\b(?:time|long|duration)\b/i, /\b(?:hours?|weeks?|minutes?|months?|years?)\b/i]
];

export function noteExcerpt(text, question, query) {
  const current = terms(question);
  const context = terms(query);
  const title = terms(text.split("\n", 1)[0]);
  const focus = [...current].at(-1);
  const clues = passageClues.filter(([request]) => request.test(question));
  const paragraphs = text.replace(/^#+[^\n]*\n/gm, "").split(/\n\s*\n/);
  let best = "";
  let highest = -1;
  for (const paragraph of paragraphs) {
    const prose = paragraph.trim().replace(/\s+/g, " ").replace(/(?:^| )(?:Sources?:|Do not claim).*$/i, "");
    if (!prose) continue;
    const leadingName = prose.match(/^([A-Z]{3,})[, ]/)?.[1].toLowerCase();
    const sentences = prose.split(/(?<=[.!?])\s+/);
    const scores = sentences.map((sentence, index) => {
      let score = index === 0 && current.has(leadingName) ? 4 : 0;
      for (const [, evidence] of clues) {
        if (evidence.test(sentence)) score += 2.5;
      }
      for (const word of terms(sentence)) {
        if (!current.has(word)) {
          if (context.has(word)) score += 0.5;
        } else if (title.has(word)) score += 0.25;
        else if (/^\d/.test(word)) score += 12;
        else score += word === focus ? 2.25 : 2;
      }
      return score;
    });
    for (const [index, sentence] of sentences.entries()) {
      const neighbors = [index - 1, index + 1].filter(i => sentences[i]).sort((a, b) => scores[b] - scores[a]);
      let excerpt = sentence;
      let score = scores[index];
      for (const i of neighbors) {
        if (sentences[i].length + excerpt.length >= 260) continue;
        excerpt = i < index ? sentences[i] + " " + excerpt : excerpt + " " + sentences[i];
        score += scores[i] / 3;
      }
      if (score <= highest) continue;
      highest = score;
      best = excerpt;
    }
  }
  return best.length > 260 ? best.slice(0, 257).replace(/\s+\S*$/, "") + "..." : best;
}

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
