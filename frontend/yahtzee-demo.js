export function mountYahtzeeHand(container, suggest) {
  const hand = document.querySelector("#yahtzee-hand").content.cloneNode(true);
  const dice = hand.querySelector(".yahtzee-dice");
  const selection = hand.querySelector(".yahtzee-selection");
  const compare = hand.querySelector(".yahtzee-compare");
  const comparison = hand.querySelector("#yahtzee-comparison");
  const verdict = comparison.querySelector("h3");
  const roll = [2, 3, 4, 5, 5];
  const pipPositions = {
    2: [1, 9],
    3: [1, 5, 9],
    4: [1, 3, 7, 9],
    5: [1, 3, 5, 7, 9]
  };
  const kept = new Set();
  const rerollQuestion = "If I reroll all five dice from 2, 3, 4, 5, 5 in Yahtzee, how does that compare with High Value and Straight Focus?";
  const rerollLabel = "Would either rule reroll all five dice?";
  for (const [index, value] of roll.entries()) {
    const die = document.createElement("button");
    die.type = "button";
    die.setAttribute("aria-label", `Die ${index + 1}, showing ${value}`);
    die.setAttribute("aria-pressed", "false");
    for (let position = 1; position <= 9; position++) {
      const cell = document.createElement("span");
      if (pipPositions[value].includes(position)) cell.className = "die-pip";
      die.append(cell);
    }
    die.addEventListener("click", () => {
      if (kept.has(index)) kept.delete(index);
      else kept.add(index);
      die.setAttribute("aria-pressed", String(kept.has(index)));
      const heldValues = roll.filter((_, position) => kept.has(position));
      selection.textContent = heldValues.length ? `Keeping ${heldValues.join(", ")}.` : "Keeping no dice.";
      const diceKept = heldValues.join(", ");
      if (diceKept === "5, 5") suggest("I kept both fives in the Yahtzee example. How did High Value compare with Straight Focus over complete games?", "How did keeping the fives work out?");
      else if (diceKept === "2, 3, 4, 5") suggest("I kept 2, 3, 4, 5 in Yahtzee. How did Straight Focus compare with keeping the fives over complete games?", "How did playing for a straight work out?");
      else if (heldValues.length) suggest(`I kept ${diceKept} from 2, 3, 4, 5, 5 in Yahtzee. How does that compare with the two reroll rules in the example? Can the study predict this turn?`, "How do my dice compare with the two rules?");
      else suggest(rerollQuestion, rerollLabel);
      comparison.hidden = true;
      compare.setAttribute("aria-expanded", "false");
      compare.textContent = "Compare my choice";
    });
    dice.append(die);
  }
  compare.addEventListener("click", () => {
    comparison.hidden = !comparison.hidden;
    compare.setAttribute("aria-expanded", String(!comparison.hidden));
    compare.textContent = comparison.hidden ? "Compare my choice" : "Hide comparison";
    if (comparison.hidden) return;
    const choice = roll.filter((_, position) => kept.has(position)).join(", ");
    if (choice === "5, 5") verdict.textContent = "You played High Value.";
    else if (choice === "2, 3, 4, 5") verdict.textContent = "You played Straight Focus.";
    else if (!choice) {
      verdict.textContent = "You rerolled all five. Both rules keep some dice.";
      suggest(rerollQuestion, rerollLabel);
    } else verdict.textContent = "Both rules would keep different dice.";
    verdict.focus();
  });
  container.append(hand);
}
