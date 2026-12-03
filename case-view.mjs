import { escapeHTML as esc, dayLabel, eventTitles as titles } from "./ui.mjs";
import { scopeMap } from "./scope-map.mjs";

const properties = {
  maple: { code: "RL-001", photo: "maple" },
  cedar: { code: "RL-002", photo: "cedar" },
  oak: { code: "RL-003", photo: "oak" },
};
const labels = {
  review: "Needs review",
  blocked: "Blocked",
  ready: "Ready for QC",
  approved: "Approved",
};

function masthead(home, assessment) {
  const property = properties[home.id];
  const status = Object.hasOwn(labels, assessment.status)
    ? assessment.status
    : "review";
  return `<header class="rl-hero" aria-label="Selected property">
    <img class="rl-hero-photo" src="./assets/${property.photo}.webp" alt="" fetchpriority="high">
    <div class="rl-hero-content">
      <div class="rl-hero-top"><div class="rl-property-actions"><span class="rl-property-code">Property ${property.code}</span><button class="rl-explore-map" type="button" data-view="map"><span aria-hidden="true">◇</span> Explore scope map</button></div><span class="rl-badge rl-${status}"><i aria-hidden="true"></i>${labels[status]}</span></div>
      <div class="rl-hero-bottom"><div><h2>${esc(home.address)}</h2><p><span class="rl-pin" aria-hidden="true"></span>${esc(home.city)}</p></div>
      <div class="rl-deadline"><span>Listing target</span><strong>${esc(home.target)}</strong></div></div>
    </div>
  </header>`;
}

function sectionHead(title, detail = "") {
  return `<div class="rl-section-head"><h3>${title}</h3>${detail ? "<span>" + detail + "</span>" : ""}</div>`;
}
function milestone(label, items, modifier) {
  return `<section class="rl-milestone rl-${modifier}"><span aria-hidden="true" class="rl-stage-icon">${modifier === "go" ? "↗" : "Ⅱ"}</span>
    <div><h4>${label}</h4>${items.length ? "<ul>" + items.map((item) => "<li>" + esc(item) + "</li>").join("") + "</ul>" : "<p>Nothing on hold</p>"}</div></section>`;
}

function evidenceCard(item, home, trace) {
  const source = trace.find((event) => event.id === item.sourceId);
  const hasPhoto =
    home.id === "maple" &&
    item.verified &&
    ["kitchen", "hallway"].includes(item.id);
  const title = esc(item.label);
  let media;
  if (hasPhoto) {
    media = `<button type="button" class="rl-preview" data-photo="${item.id}" aria-label="Inspect ${title.toLowerCase()} simulated photo">
        <img src="./${item.id}.jpg" alt="Synthetic ${title.toLowerCase()} evidence">
        <span class="rl-preview-open" aria-hidden="true">⤢</span></button>`;
  } else if (item.verified) {
    media =
      '<div class="rl-placeholder rl-report" aria-hidden="true"><span class="rl-file-icon"></span><span>Evidence record</span></div>';
  } else {
    media =
      '<div class="rl-placeholder" aria-hidden="true"><span class="rl-photo-icon"></span><span>Awaiting evidence</span></div>';
  }
  return `<section class="rl-evidence-card">${media}<div class="rl-ev-copy"><div class="rl-ev-status ${item.verified ? "has-record" : "pending-record"}"><i aria-hidden="true"></i>${item.verified ? "Received" : "Missing"}</div>
        <h4>${title}</h4><p>${esc(source?.text || "No completion record for this scope item.")}</p></div></section>`;
}

function workOrder(home, a) {
  const count = a.evidence.filter((item) => item.verified).length;
  const waiting = a.pendingEvidenceIds?.length > 0;
  const tone = Object.hasOwn(labels, a.status) ? a.status : "review";
  return `<div class="rl-body">
    <section class="rl-decision rl-decision-${tone}">
      <div class="rl-dec-mark" aria-hidden="true">${tone === "approved" ? "✓" : tone === "blocked" ? "!" : "↳"}</div><div>
      <p class="rl-overline">Work-order decision</p><h3>${esc(a.title)}</h3>
      <p class="rl-summary">${esc(a.nextAction)}</p>
      <p class="rl-owner"><span>Owner</span> ${esc(a.owner)}</p>
      ${waiting ? '<p class="rl-request-log"><i aria-hidden="true"></i>Requested · awaiting evidence</p>' : ""}
      ${a.canRequestEvidence ? '<button class="rl-approve rl-request" type="button" id="request-evidence">Log evidence request <span aria-hidden="true">→</span></button>' : ""}
      ${a.canApprove ? '<button class="rl-approve" type="button" id="approve">Approve work order <span aria-hidden="true">→</span></button>' : ""}</div>
    </section>
    <div class="rl-milestones">${milestone("Can continue", a.continues, "go")}${milestone("On hold", a.pauses, "hold")}</div>
    ${sectionHead("Scope &amp; evidence", count + " / " + a.evidence.length + " received")}
    <div class="rl-gallery">${a.evidence.map((item) => evidenceCard(item, home, a.trace)).join("")}</div>
  </div>`;
}

function timeline(a) {
  const rows = [...a.trace]
    .reverse()
    .map((event) => {
      const extra = event.modelReview
        ? `<details class="rl-review"><summary>Model review</summary><p>${esc(typeof event.modelReview === "string" ? event.modelReview : JSON.stringify(event.modelReview))}</p></details>`
        : "";
      return `<li class="rl-event${event.retracted ? " rl-retracted" : ""}">
      <div class="rl-time"><span>${esc(dayLabel(event.day))}</span></div>
      <div class="rl-event-dot" aria-hidden="true"></div><div class="rl-event-copy"><h4>${esc(titles[event.type] || "Work-order update")}</h4>
        <p>${esc(event.text)}</p>${event.retracted ? "<small>Retracted by a later property correction</small>" : ""}${extra}
        ${event.homeId ? '<button type="button" class="rl-replay" data-replay="' + esc(event.id) + '"><span aria-hidden="true">↻</span> Replay same event</button>' : ""}</div>
    </li>`;
    })
    .join("");
  return (
    '<div class="rl-body">' +
    sectionHead("Event history", a.trace.length + " events") +
    '<ol class="rl-timeline">' +
    rows +
    "</ol></div>"
  );
}

export function renderCase(home, assessment, view = "order", options = {}) {
  const selectedView = ["history", "map"].includes(view) ? view : "order";
  const content =
    selectedView === "order"
      ? workOrder(home, assessment)
      : selectedView === "history"
        ? timeline(assessment)
        : scopeMap(home, assessment, options);
  return `<article class="rl-case">${masthead(home, assessment)}
    <div class="rl-toolbar">
      <nav class="rl-tabs" aria-label="Case view">
        <button type="button" data-view="order" aria-pressed="${selectedView === "order"}">Work order</button>
        <button type="button" data-view="map" aria-pressed="${selectedView === "map"}">Scope map</button>
        <button type="button" data-view="history" aria-pressed="${selectedView === "history"}">Event history</button>
      </nav><button class="rl-add" type="button" id="add-update"><span aria-hidden="true">＋</span> Add update</button>
    </div>${content}</article>`;
}
