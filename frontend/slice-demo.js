export function mountSliceDemo(container) {
  const groups = [
    { age: "Under 30", work: "Full-time", count: 450, correct: 432 },
    { age: "30 and over", work: "Full-time", count: 450, correct: 432 },
    { age: "Under 30", work: "Part-time", count: 50, correct: 20 },
    { age: "30 and over", work: "Part-time", count: 50, correct: 48 }
  ];
  const demo = document.createElement("section");
  demo.className = "slice-demo";
  const eyebrow = document.createElement("p");
  eyebrow.className = "demo-eyebrow";
  eyebrow.textContent = "Try it / A fictional example";
  const title = document.createElement("h3");
  title.textContent = "93% correct. Good for everyone?";
  const instruction = document.createElement("p");
  instruction.textContent = "A model made 1,000 predictions. Its overall score looks strong. Choose an age group and working pattern to look for a hidden weak spot.";
  const filters = document.createElement("div");
  filters.className = "slice-filters";
  const selects = [];
  for (const [name, values] of [["Age group", ["Any age", "Under 30", "30 and over"]], ["Working pattern", ["Any pattern", "Full-time", "Part-time"]]]) {
    const label = document.createElement("label");
    const text = document.createElement("span");
    text.textContent = name;
    const select = document.createElement("select");
    for (const [index, value] of values.entries()) {
      const option = document.createElement("option");
      option.value = index ? value : "";
      option.textContent = value;
      select.append(option);
    }
    label.append(text, select);
    filters.append(label);
    selects.push(select);
  }
  const comparison = document.createElement("div");
  comparison.className = "slice-comparison";
  comparison.setAttribute("aria-hidden", "true");
  const bars = [];
  for (const name of ["Everyone", "Your selected group"]) {
    const row = document.createElement("div");
    const label = document.createElement("span");
    label.textContent = name;
    const value = document.createElement("strong");
    const track = document.createElement("div");
    track.className = "slice-track";
    const fill = document.createElement("span");
    track.append(fill);
    row.append(label, value, track);
    comparison.append(row);
    bars.push({ value, fill });
  }
  const result = document.createElement("output");
  result.className = "slice-result";
  result.setAttribute("aria-live", "polite");
  const explanation = document.createElement("p");
  explanation.className = "slice-explanation";
  const actions = document.createElement("div");
  actions.className = "slice-actions";
  const reveal = document.createElement("button");
  reveal.type = "button";
  reveal.textContent = "Find the weakest group";
  const reset = document.createElement("button");
  reset.type = "button";
  reset.textContent = "Show everyone";
  actions.append(reveal, reset);
  const note = document.createElement("p");
  note.className = "demo-limitation";
  note.textContent = "These are invented numbers, not research results or claims about real groups. This illustrates subgroup filtering and error-rate comparison from the project. An accuracy gap is a reason to investigate, not proof of unfairness.";
  function updateSlice() {
    const selected = groups.filter(group => (!selects[0].value || group.age === selects[0].value) && (!selects[1].value || group.work === selects[1].value));
    const count = selected.reduce((total, group) => total + group.count, 0);
    const correct = selected.reduce((total, group) => total + group.correct, 0);
    const accuracy = correct / count * 100;
    const overall = groups.reduce((total, group) => total + group.correct, 0) / groups.reduce((total, group) => total + group.count, 0) * 100;
    for (const [index, score] of [overall, accuracy].entries()) {
      bars[index].value.textContent = `${score.toFixed(1)}%`;
      bars[index].fill.style.width = `${score}%`;
    }
    const selectedName = [selects[0].value, selects[1].value].filter(Boolean).join(", ") || "Everyone";
    result.textContent = `${selectedName}: ${correct} of ${count} predictions correct (${accuracy.toFixed(1)}%). Everyone: ${overall.toFixed(1)}%.`;
    const weakest = accuracy === Math.min(...groups.map(group => group.correct / group.count * 100));
    demo.dataset.discovered = String(weakest);
    reset.disabled = !selects.some(select => select.value);
    reveal.disabled = weakest;
    explanation.textContent = weakest
      ? "You found the weak spot. This group is only 5% of the data, so its 40% score barely moves the overall average. Looking at overlapping characteristics makes the failure visible. That is the idea behind slice discovery."
      : selects.every(select => select.value)
        ? "The model performs well for this group. Try another combination, or use Find the weakest group to compare it with the group that struggles most."
        : selects.some(select => select.value)
          ? "Now narrow the other filter too. A broad group can still hide a smaller group that the model gets wrong much more often."
          : "The average combines everyone. Try Part-time, then Under 30, and watch the selected group's score change.";
  }
  filters.addEventListener("change", updateSlice);
  reveal.addEventListener("click", () => {
    const weakest = groups.reduce((lowest, group) => group.correct / group.count < lowest.correct / lowest.count ? group : lowest);
    selects[0].value = weakest.age;
    selects[1].value = weakest.work;
    updateSlice();
  });
  reset.addEventListener("click", () => {
    for (const select of selects) select.value = "";
    updateSlice();
  });
  demo.append(eyebrow, title, instruction, filters, comparison, result, explanation, actions, note);
  container.append(demo);
  updateSlice();
}
