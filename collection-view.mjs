import { escapeHTML as e, dayLabel, eventTitles, icon } from "./ui.mjs";

function evidenceLibrary(assessed) {
  const cards = assessed.flatMap(({ home, a }) =>
    a.evidence.map((item) => {
      const photo =
        item.verified &&
        home.id === "maple" &&
        ["kitchen", "hallway"].includes(item.id);
      const preview = photo
        ? '<button class="library-photo" data-photo="' +
          item.id +
          '" aria-label="Inspect ' +
          e(item.label) +
          ' photo"><img src="./' +
          item.id +
          '.jpg" alt="' +
          e(item.label) +
          '"><span>Inspect photo ↗</span></button>'
        : '<div class="library-record ' +
          (item.verified ? "received" : "pending") +
          '">' +
          icon(item.verified ? "file" : "evidence") +
          "<span>" +
          (item.verified ? "Evidence record" : "Awaiting evidence") +
          "</span></div>";
      return (
        '<article class="library-card">' +
        preview +
        "<div><p>" +
        e(home.address) +
        "</p><h3>" +
        e(item.label) +
        '</h3><button class="inline-link" data-open-home="' +
        home.id +
        '">Open work order →</button></div></article>'
      );
    }),
  );
  return (
    '<div class="section-bar"><h2>Scope evidence</h2><span>' +
    cards.length +
    ' scope items</span></div><div class="library-grid">' +
    cards.join("") +
    "</div>"
  );
}

function activityLog(assessed, state) {
  const homes = new Map(
    assessed.map(({ home, a }) => [
      home.id,
      {
        home,
        retracted: new Set(
          a.trace.filter((ev) => ev.retracted).map((ev) => ev.id),
        ),
      },
    ]),
  );
  const rows = [...state.events].reverse().map((ev) => {
    const info = homes.get(ev.homeId);
    const location = info
      ? '<button class="inline-link" data-open-home="' +
        info.home.id +
        '">' +
        e(info.home.address) +
        " ↗</button>"
      : "Portfolio";
    const who = info?.retracted.has(ev.id) ? " · Retracted" : "";
    return (
      '<li><span class="log-icon">' +
      icon(
        ev.type === "next-day"
          ? "clock"
          : ev.type.includes("photo")
            ? "evidence"
            : "activity",
      ) +
      '</span><div><div class="log-meta">' +
      location +
      "<span>" +
      e(dayLabel(ev.day)) +
      who +
      "</span></div><h3>" +
      e(eventTitles[ev.type] || "Vendor update") +
      "</h3><p>" +
      e(ev.text) +
      "</p></div></li>"
    );
  });
  return (
    '<div class="section-bar"><h2>Portfolio activity</h2><span>' +
    rows.length +
    ' events</span></div><ol class="global-log">' +
    rows.join("") +
    "</ol>"
  );
}

export function renderCollection(page, assessed, state) {
  return page === "activity"
    ? activityLog(assessed, state)
    : evidenceLibrary(assessed);
}
