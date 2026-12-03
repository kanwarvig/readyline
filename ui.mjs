export const escapeHTML = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const days = [
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
];
export const dayLabel = (n) =>
  days[n % 7] + (n >= 7 ? " · Week " + (Math.floor(n / 7) + 1) : "");
export const eventTitles = {
  "request-evidence": "Evidence request logged",
  completion: "Vendor completion report",
  photo: "Evidence received",
  "kitchen-photo": "Evidence received",
  "hallway-photo": "Evidence received",
  delay: "Material delay",
  resolved: "Delay resolved",
  "wrong-property": "Property correction",
  "next-day": "Simulation clock advanced",
  approve: "Human approval",
  unclear: "Clarification needed",
  clarified: "Operator clarification",
};
const paths = {
  overview:
    '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  evidence:
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m4 18 5-5 3 3 4-6 5 7"/>',
  activity:
    '<path d="M5 4v16M10 6h10M10 12h7M10 18h10"/><circle cx="5" cy="6" r="1.5"/><circle cx="5" cy="12" r="1.5"/><circle cx="5" cy="18" r="1.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  home: '<path d="m3 10 9-7 9 7M5 9v11h14V9M9 20v-7h6v7"/>',
  reset: '<path d="M3 10a8.5 8.5 0 1 1 2 8M3 4v6h6"/>',
  plan: '<path d="M3 4h18v16H3zM12 4v9m0 4v3M3 12h5m4-1h9"/>',
  file: '<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 13h6M9 17h5"/>',
};
export function icon(name) {
  return (
    '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
    (paths[name] || "") +
    "</svg>"
  );
}
