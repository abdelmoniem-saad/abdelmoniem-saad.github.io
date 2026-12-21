export function mountSweep(container, suggest) {
  const results = [
    [0.4, 16.6, 15.7, 0, 0],
    [0.5, 19.6, 14.4, 0, 1],
    [0.6, 24.9, 12.8, 0, 5],
    [0.7, 30.0, 10.7, 0, 5],
    [0.8, 34.3, 8.0, 5, 5]
  ];
  const sweep = document.querySelector("#slice-sweep").content.firstElementChild.cloneNode(true);
  const slider = sweep.querySelector("#sweep-gap");
  const ticks = sweep.querySelector(".sweep-ticks");
  const graph = sweep.querySelector("svg");
  const guide = graph.querySelector(".sweep-guide");
  const points = graph.querySelector(".sweep-points");
  const [groupValue, overallValue] = sweep.querySelectorAll(".sweep-legend strong");
  const summary = sweep.querySelector("output");
  const table = sweep.querySelector("tbody");
  const group = [];
  const overall = [];
  for (const [i, [gap, target, total, standard, reduced]] of results.entries()) {
    const x = i * 80;
    group.push([x, 160 - 4 * target]);
    overall.push([x, 160 - 4 * total]);
    const markers = document.createElementNS(graph.namespaceURI, "g");
    for (const [series, y] of [["sweep-group", 160 - 4 * target], ["sweep-all", 160 - 4 * total]]) {
      const dot = document.createElementNS(graph.namespaceURI, "circle");
      dot.setAttribute("class", series);
      dot.setAttribute("cx", x);
      dot.setAttribute("cy", y);
      dot.setAttribute("r", 3.2);
      markers.append(dot);
    }
    points.append(markers);
    const tick = document.createElement("span");
    tick.textContent = gap;
    ticks.append(tick);
    const row = table.insertRow();
    const header = document.createElement("th");
    header.scope = "row";
    header.textContent = gap;
    row.append(header);
    for (const text of [target.toFixed(1) + "%", total.toFixed(1) + "%", standard + "/5", reduced + "/5"]) row.insertCell().textContent = text;
  }
  graph.querySelector("polyline.sweep-group").setAttribute("points", group.join(" "));
  graph.querySelector("polyline.sweep-all").setAttribute("points", overall.join(" "));
  graph.querySelector(".sweep-area").setAttribute("d", "M" + group.concat(overall.slice().reverse()).join("L") + "Z");
  function updateSweep() {
    const i = Math.round(slider.valueAsNumber * 10) - 4;
    const [gap, target, total] = results[i];
    guide.setAttribute("transform", `translate(${80 * i} 0)`);
    for (let j = 0; j < results.length; j++) {
      for (const parent of [ticks, points, table]) parent.children[j].classList.toggle("selected", i === j);
    }
    groupValue.textContent = target.toFixed(1) + "%";
    overallValue.textContent = total.toFixed(1) + "%";
    slider.setAttribute("aria-valuetext", `${gap}. Group error ${groupValue.textContent}, overall error ${overallValue.textContent}.`);
    summary.textContent = `At a gap of ${gap}, the group's error rate was ${(target - total).toFixed(1)} percentage points above the overall rate.`;
    suggest(`In the slice discovery study at a gap of ${gap}, how often did SliceLine rank this group in its top ten at alpha 0.99 and 0.999?`, `Did SliceLine find the group at a gap of ${gap}?`);
  }
  slider.addEventListener("input", updateSweep);
  const plot = sweep.querySelector(".sweep-plot");
  plot.addEventListener("click", event => {
    const bounds = graph.getBoundingClientRect();
    slider.value = String((4 + Math.round((event.clientX - bounds.left) * 4 / bounds.width)) / 10);
    updateSweep();
    slider.focus({ preventScroll: true });
  });
  container.append(sweep);
  updateSweep();
}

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
  const title = document.createElement("h2");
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
