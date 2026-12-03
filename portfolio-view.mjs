import { escapeHTML as escape } from "./ui.mjs";

const labels = {
  blocked: "Blocked",
  review: "Needs review",
  ready: "Ready for QC",
  approved: "Approved",
};

const filters = [
  ["all", "All homes", () => true],
  [
    "attention",
    "Needs attention",
    ({ a }) => a.status === "blocked" || a.status === "review",
  ],
  ["ready", "Ready for QC", ({ a }) => a.status === "ready"],
];

export function filteredProperties(assessed, filter) {
  const [, , matches] = filters.find(([id]) => id === filter) ?? filters[0];
  return assessed.filter(matches);
}

export function renderQueue(assessed, selected, filter = "all") {
  const visible = filteredProperties(assessed, filter);
  const options = filters
    .map(
      ([id, label]) =>
        `<option value="${id}"${id === filter ? " selected" : ""}>${label}</option>`,
    )
    .join("");
  const entries = visible
    .map(({ home, a }) => {
      const isSelected = home.id === selected;
      const status = labels[a.status] ?? "Status unavailable";
      return `<li>
      <button type="button" class="portfolio-hit" data-home="${escape(home.id)}" aria-pressed="${isSelected}">
        <span class="portfolio-property"><span class="portfolio-photo">
          <img src="./assets/${encodeURIComponent(home.id)}.webp" alt="" width="400" height="240" decoding="async">
          ${isSelected ? '<span class="portfolio-selection-mark" aria-hidden="true"><span>✓</span> Selected</span>' : ""}
        </span>
        <span class="portfolio-property-copy">
          <span class="portfolio-property-name">
            <span class="portfolio-property-address">${escape(home.address)}</span>
            <span class="portfolio-property-city">${escape(home.city)}</span>
          </span>
          <span class="portfolio-property-status" data-stage="${escape(a.status)}">${escape(status)}</span>
        </span>
      </span></button>
    </li>`;
    })
    .join("");

  return `<div class="portfolio-queue">
    <div class="portfolio-queue-controls">
      <h2 id="property-switcher-title">Properties</h2>
      <label class="portfolio-filter" for="queue-filter"><span class="portfolio-sr">Filter properties</span><select id="queue-filter">${options}</select></label>
      ${visible.length ? `<label class="compact-switch"><span class="portfolio-sr">Selected property</span><select id="home-switch">${visible.map(({ home, a }) => `<option value="${escape(home.id)}"${home.id === selected ? " selected" : ""}>${escape(home.address)} · ${escape(labels[a.status] || a.title)}</option>`).join("")}</select></label>` : ""}
    </div>
    ${entries ? `<ul class="portfolio-queue-list" aria-labelledby="property-switcher-title">${entries}</ul>` : '<p class="portfolio-queue-empty" role="status">No properties match this filter.</p>'}
  </div>`;
}
