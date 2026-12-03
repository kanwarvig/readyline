const stages = [
  {
    id: "blocked",
    label: "Blocked",
    detail: "Waiting on a vendor or schedule change.",
  },
  {
    id: "review",
    label: "Needs review",
    detail: "Evidence or clarification is still needed.",
  },
  {
    id: "ready",
    label: "Ready for QC",
    detail: "Evidence is in. A human can review and sign off.",
  },
  {
    id: "approved",
    label: "Approved",
    detail: "The work order has been signed off.",
  },
];

const labels = Object.fromEntries(stages.map(({ id, label }) => [id, label]));
const filters = [
  { id: "all", label: "All properties" },
  { id: "attention", label: "Needs attention" },
  { id: "ready", label: "Ready for QC" },
];

const isAttention = ({ a }) => a.status === "blocked" || a.status === "review";
const filterCases = {
  all: () => true,
  attention: isAttention,
  ready: ({ a }) => a.status === "ready",
};

import { escapeHTML as escape } from "./ui.mjs";
export function filteredProperties(assessed, filter) {
  return assessed.filter(filterCases[filter] || filterCases.all);
}

export function renderQueue(assessed, selected, filter = "all") {
  const currentFilter = Object.hasOwn(filterCases, filter) ? filter : "all";
  const visible = filteredProperties(assessed, currentFilter);
  const options = filters
    .map(
      ({ id, label }) =>
        `<option value="${id}"${id === currentFilter ? " selected" : ""}>${label}</option>`,
    )
    .join("");
  const entries = visible
    .map(({ home, a }) => {
      const isSelected = home.id === selected;
      return `<li><button type="button" class="portfolio-property" data-home="${escape(home.id)}" aria-pressed="${isSelected}">
      <img src="./assets/${encodeURIComponent(home.id)}.webp" class="portfolio-thumbnail" alt="" width="64" height="68" decoding="async">
      <span class="portfolio-property-copy">
        <span class="portfolio-property-address">${escape(home.address)}</span>
        <span class="portfolio-property-city">${escape(home.city)}</span>
        <span class="portfolio-property-status" data-stage="${escape(a.status)}">${escape(labels[a.status])}</span>
      </span>
      ${isSelected ? '<span class="portfolio-selection-mark" aria-hidden="true">→</span>' : ""}
    </button></li>`;
    })
    .join("");

  return `<div class="portfolio-queue">
    <div class="portfolio-queue-controls">
      <label for="queue-filter" class="portfolio-sr">Filter properties</label>
      <select id="queue-filter">${options}</select>
      <span class="portfolio-queue-count" aria-live="polite">${visible.length} of ${assessed.length}</span>
    </div>
    ${entries ? `<ul class="portfolio-queue-list" aria-label="Properties">${entries}</ul>` : '<p class="portfolio-queue-empty">No properties match this filter.</p>'}
  </div>`;
}

export function renderBriefing(assessed, state) {
  const counts = Object.fromEntries(stages.map(({ id }) => [id, 0]));
  for (const { a } of assessed) {
    if (Object.hasOwn(counts, a.status)) counts[a.status] += 1;
  }
  const day = state.day + 1;
  const attention = assessed.filter(isAttention).length;
  const approvals = assessed.filter(({ a }) => a.canApprove).length;
  const segments = stages
    .filter(({ id }) => counts[id] > 0)
    .map(({ id, label, detail }) => {
      const count = counts[id];
      const caption = `${count} of ${assessed.length} ${assessed.length === 1 ? "property" : "properties"}`;
      return `<div class="portfolio-health-segment" data-stage="${id}" style="--portfolio-weight:${count}" tabindex="0" role="group" aria-label="${label}, ${caption}" aria-describedby="portfolio-detail-${id}">
        <span class="portfolio-health-face" aria-hidden="true"><span>${count}</span></span>
        <span class="portfolio-health-tooltip" role="tooltip">
          <span class="portfolio-tooltip-heading" aria-hidden="true"><b>${label}</b><span>${caption}</span></span>
          <span id="portfolio-detail-${id}">${detail}</span>
        </span>
      </div>`;
    })
    .join("");
  const key = stages
    .map(
      ({ id, label }) =>
        `<li><i data-stage="${id}" aria-hidden="true"></i><span>${label}</span><strong>${counts[id]}</strong></li>`,
    )
    .join("");

  return `<div class="portfolio-briefing">
    <div class="portfolio-briefing-lead">
      <p class="portfolio-kicker">DAY ${day}</p>
      <h2>Portfolio briefing</h2>
      <p class="portfolio-briefing-count">${assessed.length} active ${assessed.length === 1 ? "property" : "properties"}</p>
    </div>
    <div class="portfolio-health">
      <p class="portfolio-kicker">WORK ORDER STATUS</p>
      <div class="portfolio-health-bar" role="group" aria-label="Portfolio status distribution">${segments}</div>
      <ul class="portfolio-health-key" aria-label="Work orders by status">${key}</ul>
    </div>
    <dl class="portfolio-briefing-metrics">
      <div><dt>Need action</dt><dd>${attention}</dd></div>
      <div><dt>Await approval</dt><dd>${approvals}</dd></div>
    </dl>
  </div>`;
}
