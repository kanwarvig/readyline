import { captureRails, syncRails } from "./selection-rails.mjs";
import { initPhotoViewer } from "./photo-viewer.mjs";
import { selectMapScope } from "./scope-map.mjs";
import { setupReplay } from "./replay.mjs";
import { attachPointerDepth } from "./motion.mjs";
import { initialState, reduce, assessment } from "./engine.mjs";
import { parseUpdate } from "./agent-client.mjs";

import { renderQueue, filteredProperties } from "./portfolio-view.mjs";
import { renderCase } from "./case-view.mjs";
import { renderCollection } from "./collection-view.mjs";
import {
  escapeHTML as escape,
  icon,
  eventTitles as titles,
  dayLabel,
} from "./ui.mjs";

const $ = (selector) => document.querySelector(selector);
const storageKey = "readyline-workspace-v1";
const pages = {
  overview: [
    "Overview",
    "Renovation desk",
    "Review the evidence and decide which homes can move forward.",
  ],
  evidence: [
    "Evidence",
    "Evidence library",
    "Inspect the records behind each work-order decision.",
  ],
  activity: [
    "Activity log",
    "Activity log",
    "Follow vendor updates, corrections and approvals across the portfolio.",
  ],
};
let filter = "all";
let page = readRoute();
function readRoute() {
  const route = location.hash.slice(1);
  if (/^activity\/entry-\d+$/.test(route)) return "activity";
  return Object.hasOwn(pages, route) ? route : "overview";
}
const activeHome = () => state.homes.find((h) => h.id === selected);
let state = readState(),
  selected = state.homes[0].id,
  view = "order",
  noticeTimer,
  dialogHome;

let scopeId,
  angle = "front";
function applyInspectionRoute() {
  const id = location.hash.split("/")[1];
  if (
    location.hash.startsWith("#inspect/") &&
    state.homes.some((h) => h.id === id)
  ) {
    selected = id;
    view = "map";
    filter = "all";
  }
}
applyInspectionRoute();
attachPointerDepth(document.body);
setupReplay();
if (location.hash === "#replay") $("#launch-replay").click();

function readState() {
  const base = initialState();
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (
      saved?.version === base.version &&
      Array.isArray(saved.events) &&
      Number.isInteger(saved.day) &&
      saved.day >= 0
    ) {
      const restored = { ...base, day: saved.day, events: saved.events };
      for (const home of restored.homes) assessment(restored, home.id);
      return restored;
    }
  } catch {
    /* An incompatible save or unavailable storage starts a fresh session. */
  }
  return base;
}
function notify(text) {
  clearTimeout(noticeTimer);
  $("#notice").textContent = text;
  noticeTimer = setTimeout(() => {
    $("#notice").textContent = "";
  }, 4800);
}
function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
function record(event) {
  const updated = reduce(state, event);
  if (updated === state) {
    notify(
      state.events.some((e) => e.id === event.id)
        ? "Duplicate received. The original decision is still on record."
        : "This update does not apply to the current work order.",
    );
    return;
  }
  state = updated;
  const saved = persist();
  render();
  notify(
    saved
      ? "Recorded · " + (titles[event.type] || "Work order updated")
      : "Updated for this session. Browser storage is unavailable.",
  );
}
// Fade the glyphs independently of the page cross-fade. Keep labels, focus
// outlines and hit surfaces painted throughout navigation.
const iconMotion = matchMedia("(prefers-reduced-motion: reduce)");
const iconAnimations = new Set();
function cancelIconFades() {
  for (const animation of iconAnimations) animation.cancel();
  iconAnimations.clear();
}
iconMotion.addEventListener("change", cancelIconFades);

function fadeViewIcons() {
  cancelIconFades();
  if (iconMotion.matches) return;
  const glyphs = document.querySelectorAll([
    ".masthead .door", "[data-icon]", ".rl-tabs .tab-icon", ".demo-launch i",
    ".clock button", ".rl-pin", ".rl-preview-open", ".rl-file-icon", ".rl-photo-icon",
    ".rl-badge i", ".rl-ev-status i", ".rl-event-dot", ".rl-map-legend i",
    ".rl-decision-register dt span", ".rl-decision-actions button span",
    ".rl-explore-map span", ".rl-add span", ".rl-replay span",
    ".journal-link span", ".journal-photo > span", ".rl-map-marker circle",
  ].join(","));
  const easing = getComputedStyle(document.documentElement).getPropertyValue("--ease-out").trim();
  let index = 0;
  for (const glyph of glyphs) {
    if (!glyph.getClientRects().length) continue;
    const animation = glyph.animate(
      [{ opacity: 0 }, { opacity: getComputedStyle(glyph).opacity }],
      { id: "view-icon-fade", duration: 220, delay: 24 * Math.min(index++, 5), easing, fill: "backwards" },
    );
    iconAnimations.add(animation);
    animation.onfinish = () => iconAnimations.delete(animation);
  }
}
let lastView;
function revealView(key, element) {
  if (
    element &&
    lastView !== undefined &&
    key !== lastView &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    fadeViewIcons();
    element.classList.add("view-arrives");
    const finish = (event) => {
      if (event.target !== element || event.animationName !== "view-arrives")
        return;
      element.classList.remove("view-arrives");
      element.removeEventListener("animationend", finish);
      element.removeEventListener("animationcancel", finish);
    };
    element.addEventListener("animationend", finish);
    element.addEventListener("animationcancel", finish);
  }
  lastView = key;
}

function render(switchingCase = false) {
  const rails = captureRails();
  const assessed = state.homes.map((home) => ({
    home,
    a: assessment(state, home.id),
  }));
  const [, title, description] = pages[page];
  document.title = title + " · Readyline";
  const inspection = page === "overview" && view === "map";
  document.body.classList.toggle("inspection-mode", inspection);
  $("#page-title").textContent = title;
  $("#page-note").textContent = description;
  $("#clock-day").textContent = dayLabel(state.day);
  for (const link of document.querySelectorAll("[data-page]")) {
    if (link.dataset.page === page) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const overview = page === "overview";
  $("#overview-panel").hidden = !overview;
  $("#collection").hidden = overview;
  if (!overview) {
    $("#collection").innerHTML = renderCollection(page, assessed, state, { homeId: selected, scopeId });
    revealView(page, $("#collection").firstElementChild);
    const number = location.hash.match(/^#activity\/entry-(\d+)$/)?.[1];
    if (number) {
      const entry = document.getElementById("journal-entry-" + number);
      entry?.focus({ preventScroll: true });
      entry?.scrollIntoView({ block: "center" });
    }
    return;
  }
  const visible = filteredProperties(assessed, filter);
  if (visible.length && !visible.some((x) => x.home.id === selected)) {
    scopeId = undefined;
    selected = visible[0].home.id;
    view = "order";
  }
  $("#homes").innerHTML = renderQueue(assessed, selected, filter);
  $("#case").innerHTML = visible.length
    ? renderCase(activeHome(), assessment(state, selected), view, {
        scopeId,
        angle,
      })
    : '<div class="case-empty"><h2>No work orders in this queue</h2><button class="inline-link" id="show-all">View all properties →</button></div>';
  const key = visible.length ? selected + "/" + view : "empty";
  if (switchingCase) {
    lastView = key;
    fadeViewIcons();
  }
  else revealView(key, $("#case").firstElementChild);
  syncRails(rails, switchingCase);
}
window.addEventListener("hashchange", () => {
  page = readRoute();
  if (view === "map") view = "order";
  const previousHome = selected;
  angle = "front";
  applyInspectionRoute();
  if (selected !== previousHome) scopeId = undefined;
  render();
  if (location.hash === "#replay") $("#launch-replay").click();
});
$("#homes").addEventListener("change", (e) => {
  if (e.target.id !== "queue-filter") return;
  filter = e.target.value;
  render();
  $("#queue-filter").focus({ preventScroll: true });
});
initPhotoViewer();
document.addEventListener("click", (e) => {
  const home = e.target.closest("[data-open-home]")?.dataset.openHome;
  if (home && state.homes.some((h) => h.id === home)) {
    if (selected !== home) scopeId = undefined;
    selected = home;
    view = "order";
    filter = "all";
    location.hash = "overview";
  }
  if (e.target.closest("#show-all")) {
    filter = "all";
    render();
  }
});
for (const el of document.querySelectorAll("[data-icon]"))
  el.innerHTML = icon(el.dataset.icon);
function openUpdate() {
  dialogHome = selected;
  const home = activeHome(),
    a = assessment(state, selected);
  $("#update-address").textContent = home.address + " · " + home.city;
  $("#parse-error").textContent = "";
  $("#update-text").value = "";
  const choices = [
    ...home.scope.map((s) => ({
      type: "photo",
      scopeId: s.id,
      label: "Supply " + s.label.toLowerCase() + " evidence",
    })),
    { type: "delay", label: "Report a backorder" },
    { type: "resolved", label: "Materials arrived" },
    { type: "completion", label: "Report completion" },
    { type: "wrong-property", label: "Retract latest vendor update" },
  ];
  if (a.title === "Clarify update")
    choices.push({ type: "clarified", label: "Mark clarification resolved" });
  $("#presets").innerHTML = choices
    .map(
      (c) =>
        '<button type="button" class="preset" data-event="' +
        c.type +
        '" data-scope="' +
        escape(c.scopeId || "") +
        '">' +
        escape(c.label) +
        "</button>",
    )
    .join("");
  $("#update-dialog").showModal();
}
const reduceSwitchMotion = matchMedia("(prefers-reduced-motion: reduce)");
let switching;
reduceSwitchMotion.addEventListener("change", () => {
  if (reduceSwitchMotion.matches) switching?.skipTransition();
});

function switchCase(homeId, nextView, focusSelector) {
  const root = document.documentElement;
  if (!switching && homeId === selected && nextView === view) return;
  switching?.skipTransition();
  switching = undefined;
  delete root.dataset.casePhase;

  function update() {
    if (nextView === "map" && view !== "map") {
      history.pushState(null, "", "#inspect/" + homeId);
    } else if (view === "map" && nextView !== "map") {
      history.replaceState(null, "", "#overview");
    }
    if (selected !== homeId) scopeId = undefined;
    angle = "front";
    selected = homeId;
    view = nextView;
    render(true);
    $(focusSelector)?.focus({ preventScroll: true });
  }
  if (reduceSwitchMotion.matches || !document.startViewTransition) {
    update();
    return;
  }

  root.dataset.casePhase = "out";
  const transition = document.startViewTransition(() => {
    // A second selection can arrive before the first snapshot finishes.
    if (switching !== transition) return;
    root.dataset.casePhase = "in";
    update();
  });
  switching = transition;
  transition.ready.catch(() => {}); // Skipping an interrupted transition rejects ready.
  transition.finished.finally(() => {
    if (switching !== transition) return;
    delete root.dataset.casePhase;
    switching = undefined;
  });
}
$("#homes").addEventListener("click", (e) => {
  const button = e.target.closest("[data-home]");
  if (button)
    switchCase(
      button.dataset.home,
      "order",
      `.portfolio-hit[data-home="${button.dataset.home}"]`,
    );
});
$("#case").addEventListener("keydown", (event) => {
  const marker = event.target.closest("g[data-scope-select]");
  if (marker && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    if (!event.repeat)
      marker.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  }
});
$("#case").addEventListener("click", (e) => {
  const scopeControl = e.target.closest("[data-scope-select]");
  const angleControl = e.target.closest("[data-map-angle]");
  if (scopeControl) {
    scopeId = scopeControl.dataset.scopeSelect;
    selectMapScope(
      scopeControl.closest(".rl-map-body"),
      activeHome(),
      assessment(state, selected),
      scopeId,
    );
    return;
  }
  if (angleControl) {
    angle = angleControl.dataset.mapAngle;
    render();
    $("#case")
      .querySelector(`[data-map-angle="${angle}"]`)
      .focus({ preventScroll: true });
    return;
  }
  const button = e.target.closest("button");
  if (!button) return;
  if (button.dataset.view) {
    switchCase(
      selected,
      button.dataset.view,
      `.rl-tabs [data-view="${button.dataset.view}"]`,
    );
  } else if (
    button.id === "add-update" ||
    button.hasAttribute("data-add-update")
  )
    openUpdate();
  else if (button.id === "request-evidence")
    record({ type: "request-evidence", homeId: selected });
  else if (button.id === "approve")
    record({ type: "approve", homeId: selected });
  else if (button.dataset.replay) {
    const original = state.events.find((x) => x.id === button.dataset.replay);
    if (original) record(original);
  }
});
$("#advance").addEventListener("click", () => record({ type: "next-day" }));
$("#presets").addEventListener("click", (e) => {
  const button = e.target.closest("[data-event]");
  if (!button) return;
  const home = state.homes.find((h) => h.id === dialogHome);
  const update = { homeId: home.id, type: button.dataset.event };
  if (button.dataset.scope) {
    update.scopeId = button.dataset.scope;
    update.text =
      "Simulated completion evidence received for " +
      home.scope.find((s) => s.id === update.scopeId).label.toLowerCase() +
      ".";
  }
  $("#update-dialog").close();
  record(update);
});
let requestToken = 0;
$("#update-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const note = $("#update-text").value.trim(),
    homeId = dialogHome,
    token = ++requestToken;
  if (!note) {
    $("#parse-error").textContent = "Enter a vendor update.";
    return;
  }
  $("#send-update").disabled = true;
  $("#parse-error").textContent = "";
  try {
    const update = await parseUpdate(note, homeId);
    if (token !== requestToken || !$("#update-dialog").open) return;
    $("#update-dialog").close();
    record(update);
  } catch (error) {
    if (token === requestToken)
      $("#parse-error").textContent =
        error.message || "Could not process this update.";
  } finally {
    if (token === requestToken) $("#send-update").disabled = false;
  }
});
$("#update-dialog").addEventListener("close", () => {
  requestToken++;
  $("#send-update").disabled = false;
});
document
  .querySelectorAll("[data-close]")
  .forEach((button) =>
    button.addEventListener("click", () =>
      document.getElementById(button.dataset.close).close(),
    ),
  );
$("#reset").addEventListener("click", () => $("#reset-dialog").showModal());
$("#confirm-reset").addEventListener("click", () => {
  state = initialState();
  if (location.hash.startsWith("#inspect/"))
    history.replaceState(null, "", "#overview");
  selected = state.homes[0].id;
  scopeId = undefined;
  angle = "front";
  view = "order";
  filter = "all";
  const saved = persist();
  $("#reset-dialog").close();
  render();
  notify(
    saved
      ? "Starting cases restored."
      : "Starting cases restored for this session.",
  );
});
window.addEventListener("storage", (e) => {
  if (e.key === storageKey) {
    state = readState();
    render();
  }
});
render();
