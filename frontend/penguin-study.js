export function mountPenguinStudy(container, suggest) {
  const study = document.querySelector("#penguin-study").content.cloneNode(true);
  const choices = study.querySelectorAll(".model-choices button");
  const result = study.querySelector("#model-result");
  const verdict = result.querySelector("h3");
  const check = study.querySelector(".check-models");
  function compareModels(choice) {
    for (const button of choices) button.setAttribute("aria-pressed", String(button === choice));
    verdict.textContent = choice?.value === "regression"
      ? "Regression lost its lead."
      : choice ? "You picked FLDA. It made fewer mistakes." : "The ranking reversed.";
    result.hidden = false;
    check.textContent = "Start again";
    check.setAttribute("aria-expanded", "true");
    if (choice?.value === "regression") suggest("I chose regression for its zero training error on penguins. Why did it lose to FLDA in validation?", "Why did regression lose its lead?");
    else if (choice) suggest("I chose FLDA for the penguins. How much better was it on held-out birds, and what does that tell us?", "How much better was FLDA?");
    else suggest("Why did the two penguin models switch places in leave-one-out validation?", "What changed when each bird was left out?");
    verdict.focus({ preventScroll: true });
    result.scrollIntoView({ block: "nearest" });
  }
  for (const button of choices) button.addEventListener("click", () => compareModels(button));
  check.addEventListener("click", () => {
    if (result.hidden) {
      compareModels();
      return;
    }
    result.hidden = true;
    suggest();
    for (const button of choices) button.setAttribute("aria-pressed", "false");
    check.textContent = "See both results";
    check.setAttribute("aria-expanded", "false");
    choices[0].focus({ preventScroll: true });
    container.querySelector(".model-study").scrollIntoView({ block: "nearest" });
  });
  container.append(study);
  const replay = document.createElement("a");
  replay.href = "#/built/saved-answer";
  replay.className = "study-replay";
  replay.textContent = "See how Ask used these results";
  container.append(replay);
}
