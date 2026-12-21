let rendered = false;
let loading = false;

export async function renderBuilt() {
  if (rendered || loading) return;
  loading = true;
  const container = document.querySelector("#built-content");
  const notice = document.querySelector("#built-status");
  const retry = document.querySelector("#built-retry");
  notice.textContent = "Loading build notes...";
  retry.hidden = true;
  let built;
  let evaluation;
  try {
    [built, evaluation] = await Promise.all(["data/built.json", "data/eval-results.json"].map(async path => {
      const response = await fetch(path, { signal: AbortSignal.timeout(12000), cache: "no-cache" });
      if (path.endsWith("eval-results.json") && response.status === 404) return {};
      if (!response.ok) throw new Error("Build notes unavailable");
      return response.json();
    }));
  } catch {
    notice.textContent = "Build notes could not load. Please try again.";
    retry.hidden = false;
    return;
  } finally { loading = false; }
  rendered = true;
  notice.textContent = "";
  const summary = document.querySelector("#built-summary");
  summary.textContent = typeof built.summary === "string" ? built.summary : "";
  summary.hidden = !summary.textContent.trim();
  for (const decision of built.decisions || []) {
    if (!decision.area || ![decision.chose, decision.rejected, decision.why].some(Boolean)) continue;
    const section = document.createElement("section");
    const heading = document.createElement("h2");
    heading.textContent = decision.area;
    const list = document.createElement("dl");
    for (const [label, value] of [["Chose", decision.chose], ["Considered", decision.rejected], ["Why", decision.why]]) {
      if (!value) continue;
      const term = document.createElement("dt");
      term.textContent = label;
      const detail = document.createElement("dd");
      detail.textContent = value;
      list.append(term, detail);
    }
    section.append(heading, list);
    container.append(section);
  }
  if (evaluation.questions > 0 && [evaluation.hit_at_1, evaluation.hit_at_3, evaluation.hit_at_4].every(value => Number.isFinite(value) && value >= 0 && value <= 1)) {
    const heading = document.createElement("h2");
    heading.textContent = "Retrieval results";
    const detail = document.createElement("p");
    detail.textContent = `${evaluation.questions} questions${evaluation.date ? `, ${evaluation.date}` : ""}`;
    const table = document.createElement("table");
    const title = document.createElement("caption");
    title.textContent = "Expected source found";
    table.append(title);
    for (const [label, rate] of [["Top 1", evaluation.hit_at_1], ["Top 3", evaluation.hit_at_3], ["Top 4", evaluation.hit_at_4]]) {
      const row = document.createElement("tr");
      const header = document.createElement("th");
      header.scope = "row";
      header.textContent = label;
      const cell = document.createElement("td");
      cell.textContent = `${Math.round(rate * 100)}%`;
      row.append(header, cell);
      table.append(row);
    }
    container.append(heading, detail, table);
    if (built.evalNote) {
      const note = document.createElement("p");
      note.textContent = built.evalNote;
      container.append(note);
    }
  }
  const review = built.answerReview;
  if (review?.turns?.length) {
    const section = document.createElement("section");
    const heading = document.createElement("h2");
    heading.textContent = review.title;
    section.append(heading);
    for (const text of [review.method, review.results, review.lesson]) {
      const paragraph = document.createElement("p");
      paragraph.textContent = text;
      section.append(paragraph);
    }
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "Read the ten questions and review notes";
    const list = document.createElement("dl");
    for (const [question, finding] of review.turns) {
      const term = document.createElement("dt");
      term.dir = "auto";
      if (/\p{Script=Arabic}/u.test(question)) term.lang = "ar";
      term.textContent = question;
      const answer = document.createElement("dd");
      answer.textContent = finding;
      list.append(term, answer);
    }
    details.append(summary, list);
    section.append(details);
    container.append(section);
  }
  if (built.visitorCheck?.findings?.length) {
    const section = document.createElement("section");
    const heading = document.createElement("h2");
    heading.textContent = "Questions in a visitor's words";
    const method = document.createElement("p");
    method.textContent = built.visitorCheck.method;
    const list = document.createElement("ul");
    for (const finding of built.visitorCheck.findings) {
      const item = document.createElement("li");
      item.textContent = finding;
      list.append(item);
    }
    section.append(heading, method, list);
    container.append(section);
  }
  const stack = (built.stack || []).filter(item => item.part && item.tool);
  if (stack.length) {
    const heading = document.createElement("h2");
    heading.textContent = "Stack";
    const list = document.createElement("dl");
    for (const item of stack) {
      const term = document.createElement("dt");
      term.textContent = item.part;
      const detail = document.createElement("dd");
      detail.textContent = item.tool;
      list.append(term, detail);
    }
    container.append(heading, list);
  }
  const limits = (built.limits || []).filter(item => typeof item === "string" && item.trim());
  if (limits.length) {
    const heading = document.createElement("h2");
    heading.textContent = "Limits";
    const list = document.createElement("ul");
    for (const value of limits) {
      const item = document.createElement("li");
      item.textContent = value;
      list.append(item);
    }
    container.append(heading, list);
  }
  if (built.repoUrl) {
    try {
      const address = new URL(built.repoUrl, location.href);
      if (address.protocol === "https:") {
        const link = document.createElement("a");
        link.href = built.repoUrl;
        link.textContent = "Source repository";
        container.append(link);
      }
    } catch { return; }
  }
}
