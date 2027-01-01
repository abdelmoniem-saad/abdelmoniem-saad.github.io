import { BACKEND_URL } from "./config.js";
import { mountCaret } from "./ask-caret.js?v=1";
import { renderBuilt } from "./built.js?v=18";
import { loadGallery, readGallery } from "./gallery.js?v=22";

const form = document.querySelector("#chat-form");
const input = document.querySelector("#message");
const returnLink = document.querySelector(".back-experiment");
const askIntro = document.querySelector(".ask-intro");
const askTopic = askIntro.querySelector("h1 span");
const defaultTopic = askTopic.textContent;
const projectSuggestion = document.querySelector("#project-suggestion");
let questionLink;
let suggestedDraft = "";
const send = document.querySelector("#send");
const messages = document.querySelector(".messages");
const transcript = document.querySelector("#messages");
const waiting = document.querySelector("#waiting");
const status = document.querySelector("#connection-status");
const syncCaret = mountCaret(input, document.querySelector(".question-caret"));
let site = {};
let history = [];
let sending = false;
let following = true;
let exchange;
let lastObject;
let chatController;
let galleryLoading = false;
let projectsLoading = false;
let projectsLoaded = false;
let previousRoute;
const scrollPositions = new Map();
let readingMode = new URLSearchParams(location.search).get("view") === "reading";
let roomStarted = false;
document.body.dataset.layout = readingMode ? "reading" : "room";
document.querySelector(".reading-introduction").hidden = !readingMode;
const viewMode = document.querySelector("#view-mode");
viewMode.textContent = readingMode ? "Room view" : "Reading view";

const roomCanvas = document.querySelector("#room-canvas");
const smallScreen = matchMedia("(max-width: 39.99rem)");
function showRoomArt() {
  const fallback = document.querySelector(".room-art");
  fallback.src = fallback.dataset.src;
  roomCanvas.parentElement.classList.add("room-fallback");
}
roomCanvas.addEventListener("webglcontextlost", showRoomArt);
function loadRoom() {
  if (readingMode || roomStarted || (smallScreen.matches && document.body.dataset.focus !== "room")) return;
  roomStarted = true;
  const framePhotos = readGallery("data/exchange.json").then(manifest => {
    const photos = manifest.groups.flatMap(group => group.photos);
    const portraits = photos.filter(photo => photo.h > photo.w);
    const selected = [portraits[0], photos.find(photo => photo.w >= photo.h), portraits[1]];
    for (const [index, link] of document.querySelectorAll(".wall-print").entries()) {
      const photo = selected[index];
      if (!photo) continue;
      link.href = `#/exchange/photo/${photo.file}`;
      link.setAttribute("aria-label", `Open framed photo: ${photo.alt}`);
      link.querySelector("img").src = `photos/exchange/thumb/${photo.file}.webp`;
      link.hidden = false;
    }
    return selected;
  }).catch(() => []);
  import("./room.js?v=37").then(({ mountRoom }) => {
    if (readingMode) { roomStarted = false; return; }
    if (!mountRoom(roomCanvas, framePhotos)) showRoomArt();
  }).catch(showRoomArt);
}
smallScreen.addEventListener("change", loadRoom);
viewMode.addEventListener("click", event => {
  if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  window.history.replaceState(null, "", viewMode.href);
  readingMode = !readingMode;
  document.body.dataset.layout = readingMode ? "reading" : "room";
  document.querySelector(".reading-introduction").hidden = !readingMode;
  scrollPositions.clear();
  previousRoute = null;
  route();
});
window.history.scrollRestoration = "manual";

function setText(selector, value) {
  const element = document.querySelector(selector);
  element.textContent = typeof value === "string" ? value : "";
  element.hidden = !element.textContent.trim();
}

function route() {
  const requestedMode = new URLSearchParams(location.search).get("view") === "reading";
  if (requestedMode !== readingMode) {
    readingMode = requestedMode;
    document.body.dataset.layout = readingMode ? "reading" : "room";
    document.querySelector(".reading-introduction").hidden = !readingMode;
    scrollPositions.clear();
    previousRoute = null;
  }
  const panel = document.querySelector(".focus-panel");
  if (previousRoute && previousRoute !== location.hash) scrollPositions.set(previousRoute, [panel.scrollTop, window.scrollY]);
  if (location.hash.startsWith("#/exchange/photo/") && ["", "#/", "#/room", "#/exchange", "#/exchange/album"].includes(previousRoute)) {
    window.history.replaceState({ ...window.history.state, photoSource: previousRoute || "#/room" }, "");
  }
  if (!location.hash.startsWith("#/exchange/photo/")) exchange?.syncPhoto();
  previousRoute = location.hash;
  const requested = location.hash.slice(2).split("/")[0] || "room";
  const active = ["room", "ask", "projects", "built", "exchange"].includes(requested) ? requested : "room";
  const modeAddress = new URL(location.href);
  viewMode.textContent = readingMode ? "Room view" : "Reading view";
  if (readingMode) modeAddress.searchParams.delete("view");
  else modeAddress.searchParams.set("view", "reading");
  viewMode.href = `${modeAddress.search || "?"}${location.hash || "#/room"}`;
  document.body.dataset.focus = active;
  loadRoom();
  if (active !== "projects") {
    document.querySelector(".back-projects").hidden = true;
    document.querySelector("#project-overview").hidden = false;
    for (const study of document.querySelectorAll(".project-story")) study.hidden = true;
  }
  document.querySelector(".focus-panel").hidden = active === "room";
  panel.scrollTop = 0;
  document.querySelector(".room-scene").inert = active !== "room";
  for (const view of document.querySelectorAll("[data-view]")) view.hidden = view.dataset.view !== active;
  const returning = active === "projects" && !returnLink.hidden && returnLink.hash === location.hash;
  returnLink.hidden = active !== "ask" || !questionLink;
  if (active === "ask") updateInput();
  for (const link of document.querySelectorAll("[data-route]")) {
    if (link.dataset.route === active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const heading = document.querySelector(`[data-view="${active}"] h1`);
  const title = { room: "The room", ask: "Ask", projects: "Projects", exchange: heading.textContent, built: "How it was built" }[active];
  document.title = [site.name, title].filter(Boolean).join(" | ") || "Ask";
  if (location.hash === "#main") document.querySelector("#main").focus({ preventScroll: true });
  else if (active === "room" && lastObject && !readingMode) lastObject.focus({ preventScroll: true });
  else if (!heading.hidden) heading.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (active === "built") renderBuilt();
  if (active === "exchange") renderExchange();
  if (active === "projects") renderProjects();
  if (active === "projects" && projectsLoaded) showProject();
  if (returning) questionLink.focus({ preventScroll: true });
  const saved = scrollPositions.get(location.hash);
  const destinationHash = location.hash;
  if (destinationHash === "#/built/saved-answer") requestAnimationFrame(() => {
    if (destinationHash !== location.hash) return;
    document.querySelector(".replay-question").focus({ preventScroll: true });
    document.querySelector(".ask-replay").scrollIntoView({ block: "start" });
  });
  else if (saved) requestAnimationFrame(() => {
    if (destinationHash !== location.hash) return;
    panel.scrollTop = saved[0];
    window.scrollTo(0, saved[1]);
    if (returning) questionLink.scrollIntoView({ block: "nearest" });
  });
}

function showProject() {
  if (document.body.dataset.focus !== "projects") return;
  const slug = location.hash.split("/")[2] || "";
  const target = /^[a-z0-9-]+$/.test(slug) ? document.querySelector(`#project-${slug}:is(.project-entry, .project-story)`) : null;
  const story = target?.classList.contains("project-story") || false;
  const overview = document.querySelector("#project-overview");
  const previous = document.querySelector(".project-story:not([hidden])");
  overview.hidden = story;
  document.querySelector(".back-projects").hidden = !story;
  for (const study of document.querySelectorAll(".project-story")) study.hidden = study !== target;
  for (const entry of document.querySelectorAll(".project-entry")) entry.open = entry === target;
  document.querySelector("#projects-status").textContent = slug && !target ? "That project link was not found. Browse the projects below." : "";
  if (!target) {
    if (previous) overview.querySelector(`a[href="${previous.querySelector(".project-permalink").hash}"]`)?.focus({ preventScroll: true });
    return;
  }
  const title = target.querySelector(story ? "h1" : "h2");
  document.title = [site.name, title.textContent].filter(Boolean).join(" | ");
  if (story) {
    title.focus({ preventScroll: true });
    return;
  }
  target.querySelector("summary").focus({ preventScroll: true });
  if (!scrollPositions.has(location.hash)) requestAnimationFrame(() => {
    if (location.hash.split("/")[2] !== slug) return;
    if (readingMode || matchMedia("(max-width: 39.99rem)").matches) window.scrollTo(0, target.getBoundingClientRect().top + window.scrollY - 24);
    else {
      const panel = document.querySelector(".focus-panel");
      panel.scrollTop += target.getBoundingClientRect().top - panel.getBoundingClientRect().top - 24;
    }
  });
}

function updateInput() {
  projectSuggestion.disabled = sending;
  send.disabled = sending || !input.value.trim();
  send.hidden = sending;
  document.querySelector("#stop-answer").hidden = !sending;
  if (!CSS.supports("field-sizing", "content") && input.clientWidth) {
    input.rows = 1;
    input.rows = Math.min(5, Math.ceil(input.scrollHeight / parseFloat(getComputedStyle(input).lineHeight)));
  }
  const count = document.querySelector("#character-count");
  count.hidden = input.value.length < 400;
  count.textContent = count.hidden ? "" : `${input.value.length} / 500`;
  for (const button of document.querySelectorAll("#suggestions button")) button.disabled = sending;
  syncCaret();
}

messages.addEventListener("scroll", () => {
  if (messages.clientHeight) following = messages.scrollHeight - messages.scrollTop - messages.clientHeight < 36;
});
const chatSize = new ResizeObserver(() => {
  if (following && messages.clientHeight) messages.scrollTop = messages.scrollHeight;
  if (input.clientHeight && document.activeElement === input && !transcript.childElementCount) {
    const panel = document.querySelector(".focus-panel");
    if (panel.scrollHeight > panel.clientHeight) panel.scrollTop = panel.scrollHeight;
  }
});
chatSize.observe(messages);
chatSize.observe(form);

const startsInArabic = /^[^\p{L}]*\p{Script=Arabic}/u;
function addMessage(role, text) {
  const article = document.createElement("article");
  article.className = `message message-${role}`;
  const label = document.createElement("span");
  label.className = "message-label";
  label.textContent = role === "user" ? "You" : role === "error" ? "Status" : "AI";
  const paragraph = document.createElement("p");
  paragraph.dir = "auto";
  if (startsInArabic.test(text)) paragraph.lang = "ar";
  paragraph.textContent = text;
  article.append(label, paragraph);
  transcript.append(article);
  if (following) messages.scrollTop = messages.scrollHeight;
  return paragraph;
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const suggested = event.submitter?.closest("#suggestions button, #project-suggestion");
  const question = (suggested?.value || suggested?.textContent || input.value).trim();
  if (!question || sending) return;
  if (!suggested) {
    input.value = "";
    suggestedDraft = "";
  }
  if (suggested === projectSuggestion || question === projectSuggestion.value) projectSuggestion.hidden = true;
  sending = true;
  following = true;
  status.textContent = "";
  waiting.textContent = "Sending your question.";
  waiting.hidden = false;
  transcript.setAttribute("aria-busy", "true");
  updateInput();
  addMessage("user", question);
  input.placeholder = "Ask a follow-up";
  if (matchMedia("(pointer: fine)").matches) input.focus({ preventScroll: true });
  const controller = new AbortController();
  chatController = controller;
  const timeout = setTimeout(() => controller.abort(), 90000);
  const pending = setTimeout(() => {
    waiting.textContent = site.waitingText || "The answer is taking a moment.";
    if (following) messages.scrollTop = messages.scrollHeight;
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
      const explanations = { 400: "Please shorten your question and try again.", 429: "Please wait before sending another question.", 502: "Ask could not finish this answer.", 503: "Ask is temporarily unavailable." };
      throw new Error(explanations[response.status] || "The request could not be completed.");
    }
    if (!response.body || !response.headers.get("Content-Type")?.startsWith("text/plain")) throw new Error("The answer could not be read.");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let reply = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      reply += decoder.decode(value, { stream: true });
      if (!reply.trim()) continue;
      if (!answer) {
        clearTimeout(pending);
        waiting.hidden = true;
        answer = addMessage("assistant", "");
      }
      answer.textContent = reply;
      if (following) messages.scrollTop = messages.scrollHeight;
    }
    reply += decoder.decode();
    if (!answer) throw new Error("No answer arrived. Please try again.");
    answer.textContent = reply;
    if (startsInArabic.test(reply)) answer.lang = "ar";
    const encodedSources = response.headers.get("X-Retrieved-Notes");
    if (encodedSources && encodedSources.length < 16000) {
      let sources = [];
      try { sources = JSON.parse(decodeURIComponent(encodedSources)); } catch { sources = []; }
      if (Array.isArray(sources) && sources.length > 0 && sources.length <= 4) {
        const disclosure = document.createElement("details");
        disclosure.className = "retrieved-notes";
        const label = document.createElement("summary");
        const explanation = document.createElement("p");
        explanation.textContent = "These notes were supplied to the AI. They do not verify every claim in its answer.";
        disclosure.append(label, explanation);
        for (const source of sources) {
          if (!source || typeof source.title !== "string" || typeof source.excerpt !== "string") continue;
          const section = document.createElement("section");
          const title = document.createElement("h3");
          title.textContent = source.title.slice(0, 100);
          const excerpt = document.createElement("p");
          excerpt.textContent = source.excerpt.slice(0, 260);
          section.append(title, excerpt);
          if (typeof source.project === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(source.project)) {
            const link = document.createElement("a");
            link.href = `#/projects/${source.project}`;
            link.textContent = "Open project";
            section.append(link);
          } else if (source.source === "other-projects/this-site.md") {
            const link = document.createElement("a");
            link.href = "#/built";
            link.textContent = "How it was built";
            section.append(link);
          }
          disclosure.append(section);
        }
        const count = disclosure.querySelectorAll("section").length;
        if (count) {
          label.textContent = count === 1 ? "1 retrieved note" : `${count} retrieved notes`;
          answer.closest("article").append(disclosure);
          if (following) messages.scrollTop = messages.scrollHeight;
        }
      }
    }
    history = [...history, { role: "user", content: question }, { role: "assistant", content: reply.slice(0, 2000) }].slice(-6);
    status.textContent = "";
  } catch (error) {
    if (!input.value) input.value = question;
    if (answer) answer.closest("article").classList.add("message-incomplete");
    addMessage("error", controller.signal.reason === "visitor" ? "Answer stopped." : error.name === "AbortError" ? "The answer timed out. Please try again." : error instanceof TypeError ? "Could not connect. Please try again." : error.message);
  } finally {
    clearTimeout(timeout);
    clearTimeout(pending);
    waiting.hidden = true;
    transcript.setAttribute("aria-busy", "false");
    sending = false;
    chatController = null;
    updateInput();
  }
});
document.querySelector("#stop-answer").addEventListener("click", () => {
  chatController?.abort("visitor");
  input.focus({ preventScroll: true });
});

input.addEventListener("input", () => {
  suggestedDraft = "";
  updateInput();
});
input.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    if (!send.disabled) form.requestSubmit();
  }
});
document.querySelector(".skip-link").addEventListener("click", event => {
  event.preventDefault();
  document.querySelector("#main").focus();
});
window.addEventListener("hashchange", route);
for (const link of document.querySelectorAll('a[href="#/ask"]')) link.addEventListener("click", event => {
  if (!questionLink || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  if (suggestedDraft && input.value === suggestedDraft) input.value = "";
  suggestedDraft = "";
  questionLink = null;
  returnLink.hidden = true;
  projectSuggestion.hidden = true;
  askIntro.querySelector("img")?.remove();
  askTopic.textContent = defaultTopic;
  updateInput();
});
for (const object of document.querySelectorAll(".room-object, .wall-print")) object.addEventListener("click", () => { lastObject = object; });
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !document.querySelector("dialog[open]") && document.body.dataset.focus !== "room") location.hash = "/room";
});

async function loadSite() {
  const notice = document.querySelector("#site-status");
  const retry = document.querySelector("#site-retry");
  retry.hidden = true;
  notice.textContent = "Loading introduction...";
  try {
    const response = await fetch("data/site.json?v=2", { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error("Site information unavailable");
    site = await response.json();
  } catch {
    notice.textContent = "The introduction could not load. You can still explore the site.";
    retry.hidden = false;
    return;
  }
  notice.textContent = "";
  setText("#site-name", site.name);
  if (site.name && !document.title.startsWith(`${site.name} | `)) document.title = `${site.name} | ${document.title}`;
  setText("#intro", site.intro);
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
  suggestions.replaceChildren();
  for (const chip of Array.isArray(site.chips) ? site.chips : []) {
    const question = typeof chip === "string" ? chip : chip?.question;
    if (typeof question !== "string" || !question.trim() || question.length > 500) continue;
    const button = document.createElement("button");
    button.type = "submit";
    button.setAttribute("form", form.id);
    button.formNoValidate = true;
    if (["Yahtzee", "Penguins", "This site"].includes(chip.topic)) button.dataset.topic = chip.topic;
    button.textContent = question;
    suggestions.append(button);
  }
  suggestions.hidden = !suggestions.childElementCount;
  updateInput();
}

async function renderExchange() {
  const file = location.hash.match(/^#\/exchange\/photo\/(.+)$/)?.[1];
  const album = (file ? window.history.state?.photoSource : location.hash) === "#/exchange/album";
  document.querySelector("#exchange-label").textContent = album ? "04 / The gallery bench" : "03 / The gallery wall";
  const heading = document.querySelector("#exchange-title");
  heading.textContent = album ? "Photo album" : exchange?.title || "Photographs";
  document.title = [site.name, heading.textContent].filter(Boolean).join(" | ");
  if (exchange) {
    exchange.render(album);
    const found = exchange.syncPhoto(file);
    document.querySelector("#gallery-status").textContent = found ? "" : "This photograph is unavailable. You can browse the other prints.";
    return;
  }
  if (galleryLoading) return;
  galleryLoading = true;
  const notice = document.querySelector("#gallery-status");
  const retry = document.querySelector("#gallery-retry");
  notice.textContent = "Loading gallery...";
  retry.hidden = true;
  try {
    exchange = await loadGallery("data/exchange.json", document.querySelector("#exchange-content"));
    document.querySelector("#exchange-nav").hidden = !exchange.visible;
    document.querySelector(".object-gallery").hidden = !exchange.visible;
    document.querySelector(".object-album").hidden = !exchange.hasPhotos;
    document.querySelector(".album-reading-link").hidden = !exchange.hasPhotos;
    notice.textContent = "";
    if (document.body.dataset.focus === "exchange") renderExchange();
  } catch {
    notice.textContent = "The gallery could not load. Please try again.";
    retry.hidden = false;
  } finally { galleryLoading = false; }
}

async function renderProjects() {
  if (projectsLoaded || projectsLoading) return;
  projectsLoading = true;
  const notice = document.querySelector("#projects-status");
  const retry = document.querySelector("#projects-retry");
  notice.textContent = "Loading projects...";
  retry.hidden = true;
  try {
    const [response, { mountSliceDemo, mountSweep }, { mountYahtzeeHand }, { mountPenguinStudy }] = await Promise.all([
      fetch("data/projects.json?v=26", { signal: AbortSignal.timeout(12000) }),
      import("./slice-demo.js?v=16"),
      import("./yahtzee-demo.js?v=23"),
      import("./penguin-study.js?v=3")
    ]);
    if (!response.ok) throw new Error("Projects unavailable");
    const projects = await response.json();
    const list = document.createDocumentFragment();
    const stories = document.createDocumentFragment();
    const shelf = document.querySelector(".study-shelf");
    for (const project of projects) {
      if (!project.title || !project.summary) continue;
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(project.file)) continue;
      const book = shelf.querySelector(`a[href="#/projects/${project.file}"]`);
      const experiment = book && project.file !== "fairness-in-federated-rag";
      const article = document.createElement(book ? "article" : "details");
      article.className = book ? "project-story" : "project-entry";
      article.id = `project-${project.file}`;
      const heading = document.createElement(book ? "h1" : "h2");
      heading.textContent = project.title;
      const detail = document.createElement("div");
      detail.className = "project-detail";
      if (book) {
        article.hidden = true;
        heading.tabIndex = -1;
        const category = document.createElement("p");
        category.className = "eyebrow";
        category.textContent = [project.category, project.dates].filter(Boolean).join(" / ");
        const introduction = document.createElement("p");
        introduction.className = "study-intro";
        introduction.textContent = project.summary;
        article.append(category, heading, introduction);
        stories.append(article);
      } else {
        const summary = document.createElement("summary");
        summary.append(heading);
        summary.addEventListener("click", event => {
          event.preventDefault();
          location.hash = article.open ? "/projects" : `/projects/${project.file}`;
        });
        article.append(summary);
        for (const value of [project.category, project.dates, project.summary, project.tools]) {
          if (!value) continue;
          const element = document.createElement("p");
          element.textContent = value;
          detail.append(element);
        }
        list.append(article);
      }
      const permalink = document.createElement("a");
      permalink.className = "project-permalink";
      permalink.href = `#/projects/${project.file}`;
      permalink.textContent = "Link to this project";
      const ask = document.createElement("a");
      let question;
      function suggest(prompt = project.question, label = experiment ? project.question : "Ask about this project") {
        question = prompt || `What are the main limitations of ${project.title}?`;
        ask.textContent = label;
        if (experiment) ask.setAttribute("aria-label", "Ask about this result. " + label);
      }
      if (project.caseStudy?.length) {
        ask.href = "#/ask";
        ask.className = experiment ? "experiment-question" : "case-question";
        suggest();
        ask.addEventListener("click", event => {
          if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
          questionLink = ask;
          askTopic.textContent = project.title;
          askIntro.querySelector("img")?.remove();
          if (book) {
            const cover = book.querySelector("img").cloneNode();
            cover.alt = "";
            askIntro.prepend(cover);
          }
          returnLink.href = permalink.hash;
          returnLink.textContent = experiment ? "Back to experiment" : "Back to project";
          returnLink.setAttribute("aria-label", "Return to " + project.title);
          const occupied = sending || (input.value.trim() && input.value !== suggestedDraft);
          projectSuggestion.hidden = !occupied;
          projectSuggestion.value = question;
          projectSuggestion.textContent = question;
          if (!occupied) input.value = suggestedDraft = question;
          updateInput();
        });
      }
      if (project.file === "voice-lesion-triage") {
        detail.append(document.querySelector("#voice-study").content.cloneNode(true));
        const voice = detail.querySelector(".voice-study");
        function suggestCutoff() {
          if (voice.querySelector("input:checked").value === "0.5") suggest("In the voice triage study, did a score of 0.5 mean a 50% chance of a lesion? What happened when the cutoff changed?", "Did 0.5 mean a 50% chance?");
          else suggest("In voice triage, what did we give up by lowering the cutoff to 0.0125 to flag six of seven positive sessions?", "What did we give up at 0.0125?");
        }
        voice.addEventListener("change", suggestCutoff);
        suggestCutoff();
      }
      if (project.file === "slice-discovery") mountSweep(detail, suggest);
      if (project.file === "yahtzee") mountYahtzeeHand(detail, suggest);
      if (project.file === "penguin-classification") mountPenguinStudy(detail, suggest);
      if (experiment) detail.append(ask);
      for (const part of project.caseStudy || []) {
        if (!part.heading || !part.text) continue;
        const section = document.createElement("section");
        section.className = "case-section";
        const title = document.createElement(book ? "h2" : "h3");
        title.textContent = part.heading;
        const paragraph = document.createElement("p");
        paragraph.textContent = part.text;
        section.append(title, paragraph);
        if (part.contacts) section.append(document.querySelector("#thesis-contacts").content.cloneNode(true));
        detail.append(section);
      }
      if (book) {
        for (const text of [project.source, project.tools]) {
          if (!text) continue;
          const note = document.createElement("p");
          note.className = "study-reference";
          note.textContent = text;
          detail.append(note);
        }
      }
      if (project.file === "slice-discovery") {
        const example = document.createElement("details");
        const summary = document.createElement("summary");
        summary.textContent = "Try a fictional example with 1,000 predictions";
        example.append(summary);
        example.addEventListener("toggle", () => {
          if (example.open && !example.querySelector(".slice-demo")) mountSliceDemo(example);
        });
        detail.append(example);
      }
      if (!experiment && project.caseStudy?.length) detail.append(ask);
      detail.append(permalink);
      article.append(detail);
    }
    for (const link of shelf.querySelectorAll("a")) link.hidden = !stories.getElementById(`project-${link.hash.split("/")[2]}`);
    const entries = [...shelf.querySelectorAll("a:not([hidden])"), ...list.querySelectorAll(".project-entry > summary")];
    entries.forEach((entry, index) => {
      const number = document.createElement("span");
      number.className = "project-number";
      number.textContent = String(index + 1).padStart(2, "0");
      if (entry.matches("a")) {
        entry.querySelector("img").after(number);
        entry.setAttribute("aria-label", `Project ${index + 1}. ${entry.getAttribute("aria-label")}`);
      } else entry.prepend(number);
    });
    shelf.hidden = !stories.childElementCount;
    document.querySelector("#project-stories").replaceChildren(stories);
    document.querySelector("#project-list").replaceChildren(list);
    projectsLoaded = true;
    notice.textContent = "";
    showProject();
  } catch {
    notice.textContent = "Projects could not load. Please try again.";
    retry.hidden = false;
  } finally { projectsLoading = false; }
}
document.querySelector("#site-retry").addEventListener("click", loadSite);
document.querySelector("#gallery-retry").addEventListener("click", renderExchange);
document.querySelector("#projects-retry").addEventListener("click", renderProjects);
document.querySelector("#built-retry").addEventListener("click", renderBuilt);
window.addEventListener("offline", () => { status.textContent = "Offline. Your draft stays here."; });
window.addEventListener("online", () => { status.textContent = "Connection restored. You can try again."; });
route();
loadSite();
const unavailable = ["127.0.0.1", "localhost"].includes(location.hostname) ? "Live answers are unavailable in this preview." : "Ask is temporarily unavailable.";
try {
  const response = await fetch(`${BACKEND_URL}/health`, { signal: AbortSignal.timeout(5000) });
  if (!response.ok && !sending && !history.length) status.textContent = unavailable;
} catch {
  if (!sending && !history.length) status.textContent = unavailable;
}
