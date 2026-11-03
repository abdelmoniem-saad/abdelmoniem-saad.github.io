import { BACKEND_URL } from "./config.js";
import { renderBuilt } from "./built.js";
import { loadGallery } from "./gallery.js?v=2";
import { mountRoom } from "./room.js?v=9";

const form = document.querySelector("#chat-form");
const input = document.querySelector("#message");
const send = document.querySelector("#send");
const messages = document.querySelector("#messages");
const waiting = document.querySelector("#waiting");
const status = document.querySelector("#connection-status");
let site = {};
let history = [];
let sending = false;
let exchange;
let lastObject;

const roomCanvas = document.querySelector("#room-canvas");
if (!mountRoom(roomCanvas)) roomCanvas.parentElement.classList.add("room-fallback");

function setText(selector, value) {
  const element = document.querySelector(selector);
  element.textContent = typeof value === "string" ? value : "";
  element.hidden = !element.textContent.trim();
}

function route() {
  if (location.hash === "#main") {
    document.querySelector("#main").focus();
    return;
  }
  const requested = location.hash.slice(2) || "room";
  const active = ["room", "ask", "projects", "built", "exchange"].includes(requested) ? requested : "room";
  document.body.dataset.focus = active;
  document.querySelector(".focus-panel").hidden = active === "room";
  document.querySelector(".focus-panel").scrollTop = 0;
  document.querySelector(".room-scene").inert = active !== "room";
  for (const view of document.querySelectorAll("[data-view]")) view.hidden = view.dataset.view !== active;
  for (const link of document.querySelectorAll("[data-route]")) {
    if (link.dataset.route === active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const heading = document.querySelector(`[data-view="${active}"] h1`);
  const title = { room: "The room", ask: "Ask", projects: "Projects", exchange: heading.textContent, built: "How it was built" }[active];
  document.title = [site.name, title].filter(Boolean).join(" | ") || "Ask";
  if (active === "room" && lastObject) lastObject.focus({ preventScroll: true });
  else if (!heading.hidden) heading.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (active === "built") renderBuilt();
  if (active === "exchange") exchange?.render();
}

function updateInput() {
  send.disabled = sending || !input.value.trim();
  const count = document.querySelector("#character-count");
  count.hidden = input.value.length < 400;
  count.textContent = `${input.value.length} / 500`;
  for (const button of document.querySelectorAll("#suggestions button")) button.disabled = sending;
}

function addMessage(role, text) {
  const article = document.createElement("article");
  article.className = `message message-${role}`;
  const label = document.createElement("span");
  label.className = "message-label";
  label.textContent = role === "user" ? "You" : role === "error" ? "Status" : "AI";
  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  article.append(label, paragraph);
  messages.append(article);
  messages.scrollTop = messages.scrollHeight;
  return paragraph;
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const question = input.value.trim();
  if (!question || sending) return;
  sending = true;
  updateInput();
  addMessage("user", question);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90000);
  const pending = setTimeout(() => {
    waiting.textContent = site.waitingText || "";
    waiting.hidden = !waiting.textContent;
  }, 4000);
  let answer;
  try {
    const response = await fetch(`${BACKEND_URL}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: question, history }),
      signal: controller.signal
    });
    if (!response.ok) {
      const explanations = { 400: "Please shorten your question and try again.", 429: "Please wait before sending another question.", 502: "The answer could not be completed. Please try again.", 503: "AI is temporarily unavailable. You can still browse the site." };
      throw new Error(explanations[response.status] || "The request could not be completed.");
    }
    if (!response.body || !response.headers.get("Content-Type")?.startsWith("text/plain")) throw new Error("The answer could not be read.");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    answer = addMessage("assistant", "");
    let reply = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      clearTimeout(pending);
      waiting.hidden = true;
      reply += decoder.decode(value, { stream: true });
      answer.textContent = reply;
      messages.scrollTop = messages.scrollHeight;
    }
    reply += decoder.decode();
    answer.textContent = reply;
    if (!reply.trim()) throw new Error("No answer arrived. Please try again.");
    history = [...history, { role: "user", content: question }, { role: "assistant", content: reply.slice(0, 2000) }].slice(-6);
    input.value = "";
    status.textContent = "";
  } catch (error) {
    if (answer) answer.closest("article").remove();
    addMessage("error", error.name === "AbortError" ? "The answer timed out. Please try again." : error instanceof TypeError ? "Could not connect. Please try again." : error.message);
  } finally {
    clearTimeout(timeout);
    clearTimeout(pending);
    waiting.hidden = true;
    sending = false;
    updateInput();
  }
});

input.addEventListener("input", updateInput);
input.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    if (!send.disabled) form.requestSubmit();
  }
});
window.addEventListener("hashchange", route);
for (const object of document.querySelectorAll(".room-object")) object.addEventListener("click", () => { lastObject = object; });
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !document.querySelector("dialog[open]") && document.body.dataset.focus !== "room") location.hash = "/room";
});

try {
  const response = await fetch("data/site.json", { cache: "no-store" });
  if (response.ok) site = await response.json();
} catch {
  site = {};
}
setText("#site-name", site.name);
setText("#intro", site.intro);
setText("#build-link", site.buildLinkText);
setText("#footer-build-link", site.buildLinkText);
setText("#logging-notice", site.loggingNotice);
for (const name of ["resume", "github", "linkedin"]) {
  const link = document.querySelector(`#${name}-link`);
  const value = site.links?.[name];
  if (typeof value !== "string" || !value.trim()) continue;
  try {
    const address = new URL(value, location.href);
    if (!["https:", "http:"].includes(address.protocol)) continue;
    link.href = value;
    link.hidden = false;
  } catch { link.hidden = true; }
}
const suggestions = document.querySelector("#suggestions");
for (const question of Array.isArray(site.chips) ? site.chips : []) {
  if (typeof question !== "string" || !question.trim() || question.length > 500) continue;
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = question;
  button.addEventListener("click", () => { input.value = question; updateInput(); form.requestSubmit(); });
  suggestions.append(button);
}
suggestions.hidden = !suggestions.childElementCount;
exchange = await loadGallery("data/exchange.json", document.querySelector("#exchange-content"), document.querySelector("#exchange-title"));
document.querySelector("#exchange-nav").hidden = !exchange.visible;
document.querySelector(".object-gallery").hidden = !exchange.visible;
try {
  const response = await fetch("data/projects.json", { cache: "no-store" });
  const projects = response.ok ? await response.json() : [];
  for (const [index, project] of projects.entries()) {
    if (!project.title || !project.summary) continue;
    const article = document.createElement("details");
    article.className = "project-entry";
    const summary = document.createElement("summary");
    const number = document.createElement("span");
    number.className = "project-number";
    number.textContent = String(index + 1).padStart(2, "0");
    const heading = document.createElement("h2");
    heading.textContent = project.title;
    summary.append(number, heading);
    const detail = document.createElement("div");
    detail.className = "project-detail";
    for (const [tag, value] of [["p", project.category], ["p", project.dates], ["p", project.summary], ["p", project.tools]]) {
      if (!value) continue;
      const element = document.createElement(tag);
      element.textContent = value;
      detail.append(element);
    }
    article.append(summary, detail);
    document.querySelector("#project-list").append(article);
  }
} catch { document.querySelector(".section-note").textContent = "Projects could not be loaded. Please reload the page."; }
route();
try {
  const response = await fetch(`${BACKEND_URL}/health`, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) status.textContent = "AI unavailable";
} catch { status.textContent = "AI unavailable"; }
