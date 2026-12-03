import { escapeHTML as esc, dayLabel, icon, eventTitles as titles } from "./ui.mjs";
import { scopeMap, selectedEvidence } from "./scope-map.mjs";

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
    <span class="photo-glint" aria-hidden="true"></span><div class="rl-hero-content">
      <div class="rl-hero-top"><span class="rl-property-code">Property ${property.code}</span><span class="rl-badge rl-${status}"><i aria-hidden="true"></i>${labels[status]}</span></div>
      <div class="rl-hero-bottom"><div><p class="rl-city"><span class="rl-pin" aria-hidden="true"></span>${esc(home.city)}</p><h2>${esc(home.address)}</h2><button class="rl-explore-map" type="button" data-view="map">Explore scope map <span aria-hidden="true">↗</span></button></div>
      <div class="rl-deadline"><span>Listing target</span><strong>${esc(home.target)}</strong></div></div>
    </div>
  </header>`;
}

function sectionHead(title, detail = "") {
  return `<div class="rl-section-head"><h3>${title}</h3>${detail ? "<span>" + detail + "</span>" : ""}</div>`;
}
function evidenceCard(item, home, trace, selectedId) {
  const source = trace.find((event) => event.id === item.sourceId);
  const hasPhoto =
    home.id === "maple" &&
    item.verified &&
    ["kitchen", "hallway"].includes(item.id);
  const title = esc(item.label);
  let media;
  if (hasPhoto) {
    media = `<button type="button" class="rl-preview" data-photo="${item.id}" data-receipt="${esc(item.sourceId)}" aria-label="Inspect ${title.toLowerCase()} simulated photo">
        <img src="./${item.id}.jpg" alt="Synthetic ${title.toLowerCase()} evidence">
        <i class="photo-glint" aria-hidden="true"></i><span class="rl-preview-open" aria-hidden="true">⤢</span></button>`;
  } else if (item.verified) {
    media =
      '<div class="rl-placeholder rl-report" aria-hidden="true"><span class="rl-file-icon"></span><span>Evidence record</span></div>';
  } else {
    media =
      '<div class="rl-placeholder" aria-hidden="true"><span class="rl-photo-icon"></span><span>Awaiting evidence</span></div>';
  }
  return `<section class="rl-evidence-card" data-evidence-scope="${esc(item.id)}"${item.id === selectedId ? ' aria-current="true"' : ""}>${media}<div class="rl-ev-copy"><div class="rl-ev-status ${item.verified ? "has-record" : "pending-record"}"><i aria-hidden="true"></i>${item.verified ? "Received" : "Missing"}</div>
        <h4>${title}</h4><p>${esc(source?.text || "No completion record for this scope item.")}</p></div></section>`;
}

function decision(a) {
  const missing = a.evidence.filter(item => !item.verified);
  let headline = a.title;
  if (a.title === "Missing evidence" && missing.length === 1) {
    headline = missing[0].label + " photo missing";
  } else if (a.status === "blocked") {
    const delay = a.trace.findLast(event => event.type === "delay" && !event.retracted);
    const backorder = delay?.text.match(/^([^.!?\n]{1,42}) (?:is|are) on backorder[.!]?($|\s)/i);
    if (backorder) headline = backorder[1] + " on backorder";
  }
  const approved = a.status === "approved";
  const waiting = a.pendingEvidenceIds.length > 0;
  const holdLabel = approved ? "Cleared" : a.canApprove ? "Awaiting approval" : "Blocked";
  let action = { attr: "data-add-update", label: "Add vendor update" };
  if (a.canRequestEvidence) action = { attr: 'id="request-evidence"', label: "Log evidence request" };
  else if (a.canApprove) action = { attr: 'id="approve"', label: "Approve work order" };
  else if (approved) action = { attr: 'data-view="history"', label: "View approval record" };

  return `<section class="rl-decision rl-decision-${esc(a.status)}" aria-label="Operator decision">
    <div class="rl-decision-main">
      <p class="rl-overline">Work-order decision</p>
      <h3>${esc(headline)}</h3>
      <dl class="rl-decision-register">
        <div><dt><span aria-hidden="true">${approved ? "✓" : "Ⅱ"}</span> ${holdLabel}</dt><dd>${approved ? "Work-order sign-off" : a.pauses.map(esc).join(", ")}</dd></div>
        <div><dt><span aria-hidden="true">→</span> Can continue</dt><dd>${a.continues.map(esc).join(", ")}</dd></div>
      </dl>
      <p class="rl-summary">${esc(a.nextAction)}</p>
      ${waiting ? '<p class="rl-request-log">Request logged · awaiting evidence</p>' : ""}
      <div class="rl-decision-actions"><button type="button" ${action.attr}>${action.label} <span aria-hidden="true">→</span></button></div>
    </div>
    <p class="rl-owner"><span>Owner</span> ${esc(a.owner)}</p>
  </section>`;
}

function evidenceRegister(home, a, scopeId) {
  const count = a.evidence.filter(item => item.verified).length;
  const selectedId = selectedEvidence(a, scopeId).id;
  return `<aside class="rl-scope-pane"><section class="rl-evidence-section">
    ${sectionHead("Scope &amp; evidence", count + " / " + a.evidence.length + " received")}
    <div class="rl-gallery">${a.evidence.map(item => evidenceCard(item, home, a.trace, selectedId)).join("")}</div>
  </section></aside>`;
}

function workOrder(home, a, options) {
  return `<div class="rl-body rl-overview"><div class="rl-ops-split">${scopeMap(home, a, options, true)}
    ${evidenceRegister(home, a, options.scopeId)}</div></div>`;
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
      ? workOrder(home, assessment, options)
      : selectedView === "history"
        ? timeline(assessment)
        : `<div class="rl-body rl-inspection-sheet">${scopeMap(home, assessment, options)}${evidenceRegister(home, assessment, options.scopeId)}</div>`;
  const header =
    selectedView === "order"
      ? '<div class="rl-case-feature">' +
        masthead(home, assessment) +
        decision(assessment) +
        "</div>"
      : masthead(home, assessment);
  return `<article class="rl-case rl-view-${selectedView}">${header}
    <div class="rl-toolbar">
      <nav class="rl-tabs" aria-label="Case view">
        <button type="button" data-view="order" aria-pressed="${selectedView === "order"}"><span class="tab-icon" aria-hidden="true">${icon("file")}</span>Work order</button>
        <button type="button" data-view="map" aria-pressed="${selectedView === "map"}"><span class="tab-icon" aria-hidden="true">${icon("plan")}</span>Scope map</button>
        <button type="button" data-view="history" aria-pressed="${selectedView === "history"}"><span class="tab-icon" aria-hidden="true">${icon("activity")}</span>Event history</button>
      </nav><button class="rl-add" type="button" id="add-update"><span aria-hidden="true">＋</span> Add update</button>
    </div>${content}</article>`;
}
