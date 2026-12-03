import { escapeHTML as esc, dayLabel } from "./ui.mjs";

// The geometry is purpose-drawn for three fictional work orders, in local floor-plan units.
const layouts = {
  maple: [
    {
      x: 0,
      y: 0,
      w: 6.4,
      d: 4.9,
      use: "kitchen",
      scope: "kitchen",
      label: "Kitchen",
    },
    { x: 6.4, y: 0, w: 5.6, d: 4.9, use: "living" },
    {
      x: 0,
      y: 4.9,
      w: 7.7,
      d: 3.1,
      use: "hall",
      scope: "hallway",
      label: "Hallway",
    },
    { x: 7.7, y: 4.9, w: 4.3, d: 3.1, use: "dining" },
  ],
  cedar: [
    { x: 0, y: 0, w: 7, d: 4.6, use: "living" },
    { x: 7, y: 0, w: 5, d: 4.6, use: "dining" },
    { x: 0, y: 4.6, w: 7, d: 3.4, use: "hall", scope: "entry", label: "Entry" },
    {
      x: 7,
      y: 4.6,
      w: 5,
      d: 3.4,
      use: "vestibule",
      scope: "trim",
      label: "Door trim",
    },
  ],
  oak: [
    {
      x: 0,
      y: 0,
      w: 5.2,
      d: 4.6,
      use: "bath",
      scope: "bathroom",
      label: "Bathroom",
    },
    { x: 5.2, y: 0, w: 6.8, d: 4.6, use: "bedroom" },
    { x: 0, y: 4.6, w: 6.8, d: 3.4, use: "hall" },
    { x: 6.8, y: 4.6, w: 5.2, d: 3.4, use: "living" },
  ],
};
const wood = ["#ab8257", "#c79e71", "#e6c69e"];
const upholstery = ["#61766b", "#829788", "#9bad98"];
const white = ["#aab0a1", "#c6ccbf", "#e9eadd"];
const green = ["#41614e", "#66806b", "#93a990"];
const grout = "#c4b398";

function drawPlan(home, assessment, selected, rear) {
  const rooms = layouts[home.id];
  const depth = (x, y) => (rear ? 20 - x - y : x + y);
  function point(x, y, z = 0) {
    if (rear) {
      x = 12 - x;
      y = 8 - y;
    }
    return [210 + (x - y) * 24, 56 + (x + y) * 10.7 - z * 24];
  }
  const points = (corners) =>
    corners
      .map((c) =>
        point(...c)
          .map((n) => n.toFixed(1))
          .join(","),
      )
      .join(" ");
  const polygon = (corners, fill, stroke = "none", width = 0.7) =>
    `<polygon points="${points(corners)}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"/>`;
  const line = (from, to, color, width = 0.6) =>
    `<polyline points="${points([from, to])}" stroke="${color}" stroke-width="${width}" fill="none"/>`;
  const rect = (x, y, w, d, z, fill, stroke) =>
    polygon(
      [
        [x, y, z],
        [x + w, y, z],
        [x + w, y + d, z],
        [x, y + d, z],
      ],
      fill,
      stroke,
    );
  const solids = [];
  function block(x, y, w, d, z, h, colors) {
    const frontY = rear ? y : y + d,
      frontX = rear ? x : x + w;
    const sides =
      polygon(
        [
          [x, frontY, z],
          [x + w, frontY, z],
          [x + w, frontY, z + h],
          [x, frontY, z + h],
        ],
        colors[0],
      ) +
      polygon(
        [
          [frontX, y, z],
          [frontX, y + d, z],
          [frontX, y + d, z + h],
          [frontX, y, z + h],
        ],
        colors[1],
      );
    return sides + rect(x, y, w, d, z + h, colors[2]);
  }
  function piece(x, y, w, d, z, h, palette, roomIndex) {
    const shape = block(x, y, w, d, z, h, palette);
    solids.push({
      depth: depth(x + w / 2, y + d / 2) + z * 0.012,
      svg:
        roomIndex === undefined
          ? shape
          : `<g class="rl-room-piece" data-room="${roomIndex}">${shape}</g>`,
    });
  }
  function furniture(room, index) {
    const X = room.x,
      Y = room.y;
    const box = (x, y, w, d, z, h, c) =>
      piece(X + x, Y + y, w, d, z, h, c, index);
    if (room.use === "kitchen") {
      box(0.22, 0.2, 5.82, 0.76, 0, 0.78, green);
      box(0.16, 0.14, 5.96, 0.9, 0.78, 0.09, white);
      box(0.18, 0.98, 0.75, 2.42, 0, 0.78, green);
      box(0.14, 0.96, 0.86, 2.52, 0.78, 0.09, white);
      box(2.1, 0.29, 0.94, 0.53, 0.87, 0.03, upholstery);
      box(3.55, 0.27, 1.05, 0.6, 0.87, 0.035, green);
      box(2.25, 2.35, 2, 0.8, 0, 0.65, wood);
      box(2.17, 2.29, 2.16, 0.93, 0.65, 0.1, white);
    } else if (room.use === "living") {
      box(0.65, 0.7, 2.95, 1, 0, 0.47, upholstery);
      box(0.65, 0.64, 2.95, 0.22, 0.38, 0.45, green);
      box(0.65, 0.75, 0.22, 0.94, 0.44, 0.23, green);
      box(3.36, 0.75, 0.24, 0.94, 0.44, 0.23, green);
      box(1.25, 2.18, 1.55, 0.68, 0, 0.28, wood);
    } else if (room.use === "dining") {
      box(0.9, 0.92, 2.05, 1.13, 0.45, 0.13, wood);
      for (const x of [1.04, 2.53])
        for (const y of [1.04, 1.68]) box(x, y, 0.14, 0.14, 0, 0.46, wood);
      for (const x of [1.02, 2.25])
        for (const y of [0.36, 2.16])
          box(x, y, 0.55, 0.47, 0, 0.32, upholstery);
    } else if (room.use === "bedroom") {
      box(0.8, 0.51, 3.1, 3.15, 0, 0.3, wood);
      box(0.8, 0.55, 3.1, 3.03, 0.3, 0.22, white);
      box(0.8, 1.65, 3.1, 1.9, 0.52, 0.05, upholstery);
      box(1.02, 0.72, 1.12, 0.49, 0.52, 0.1, white);
      box(2.49, 0.72, 1.12, 0.49, 0.52, 0.1, white);
    } else if (room.use === "bath") {
      box(0.3, 0.25, 2.8, 1.04, 0, 0.53, white);
      box(0.5, 0.42, 2.4, 0.69, 0.53, 0.03, upholstery);
      box(3.5, 0.24, 0.95, 0.78, 0, 0.69, wood);
      box(3.45, 0.2, 1.05, 0.87, 0.69, 0.08, white);
    } else {
      box(0.6, 0.34, 1.8, 0.38, 0, 0.42, wood);
    }
  }
  let surfaces = block(-0.13, -0.13, 12.26, 8.26, -0.38, 0.38, [
    "#839080",
    "#9ca896",
    "#d7d8c8",
  ]);
  for (const [index, room] of rooms.entries()) {
    const { x, y, w, d } = room;
    const evidence = assessment.evidence.find((item) => item.id === room.scope);
    const fill = evidence
      ? evidence.verified
        ? "#b6d4e9"
        : "#f0d8a7"
      : room.use === "bath"
        ? "#d9dfd3"
        : "#e1d4ba";
    // The shadow stays on the floor as the slab and its furniture rise along world Z.
    surfaces +=
      rect(x, y, w, d, 0.015, "#8997a7") +
      `<g class="rl-room-shadow" data-room="${index}" filter="url(#rl-room-shadow)">${rect(x, y, w, d, 0.016, "#263e54")}</g>` +
      `<g class="rl-room-slab" data-room="${index}">
      <g class="rl-raised-edge">${block(x, y, w, d, -0.24, 0.265, ["#476483", "#7797b1", fill])}</g>`;
    surfaces += rect(x, y, w, d, 0.025, fill, grout);
    const tile = room.use === "bath" || room.use === "vestibule";
    const spacing = tile ? 0.59 : 0.34;
    for (let row = 1; row * spacing < d; row++) {
      const ly = y + row * spacing;
      surfaces += line(
        [x + 0.03, ly, 0.035],
        [x + w - 0.03, ly, 0.035],
        "#b4b399",
        0.5,
      );
      const joint = tile ? 0.63 : 1.65,
        offset = tile ? 0 : (row % 3) * 0.47;
      for (let ax = x + joint - offset; ax < x + w; ax += joint) {
        surfaces += line(
          [ax, ly - spacing, 0.035],
          [ax, ly, 0.035],
          "#b4b399",
          0.42,
        );
      }
    }
    if (room.scope)
      surfaces +=
        `<g data-selected-contour="${room.scope}" visibility="${room.scope === selected ? "visible" : "hidden"}">` +
        polygon(
          [
            [x + 0.09, y + 0.09, 0.05],
            [x + w - 0.09, y + 0.09, 0.05],
            [x + w - 0.09, y + d - 0.09, 0.05],
            [x + 0.09, y + d - 0.09, 0.05],
          ],
          "none",
          "#225fac",
          1.75,
        ) +
        "</g>";
    surfaces += `<g class="rl-room-light">${rect(x + 0.035, y + 0.035, w - 0.07, d - 0.07, 0.06, "url(#rl-room-sunbeam)", "#285bbb")}</g></g>`;
    furniture(room, index);
  }
  // Draw the two far exterior walls at full height; cut down the nearest walls so the interior remains inspectable.
  const wall = ["#afbaac", "#c2ccbc", "#e0e5d6"];
  const farX = rear ? 11.86 : 0,
    farY = rear ? 7.86 : 0;
  surfaces +=
    block(farX, 0, 0.14, 8, 0, 1.45, wall) +
    block(0, farY, 12, 0.14, 0, 1.45, wall);
  // Recessed window glazing and mullions on the two visible interior wall faces.
  const glass = ["#9bb8b5", "#b2c9c3", "#dbe4da"];
  for (const x of [1, 2.15, 7.5, 8.65])
    surfaces += block(
      x,
      farY + (rear ? -0.02 : 0.14),
      0.99,
      0.025,
      0.6,
      0.62,
      glass,
    );
  for (const y of [1.2, 2.25, 5.4])
    surfaces += block(
      farX + (rear ? -0.02 : 0.14),
      y,
      0.025,
      0.86,
      0.59,
      0.61,
      glass,
    );
  const join = rooms[0].w,
    cut = rooms[0].d,
    join2 = rooms[2].w;
  piece(join - 0.07, 0.03, 0.14, Math.max(cut - 1.25, 0.5), 0, 0.87, wall);
  piece(0.03, cut - 0.07, Math.max(join - 1.38, 0.5), 0.14, 0, 0.63, wall);
  piece(
    join + 0.2,
    cut - 0.07,
    Math.max(12 - join - 1.36, 0.4),
    0.14,
    0,
    0.64,
    wall,
  );
  piece(join2 - 0.07, cut + 0.09, 0.14, 1.02, 0, 0.63, wall);
  surfaces += solids
    .sort((a, b) => a.depth - b.depth)
    .map((item) => item.svg)
    .join("");
  surfaces +=
    block(rear ? 0 : 11.91, 0, 0.09, 8, 0, 0.2, wall) +
    block(0, rear ? 0 : 7.91, 12, 0.09, 0, 0.2, wall);
  // Stable, invisible floor hit areas are painted above the moving geometry and beneath labels.
  const hitAreas = rooms
    .map((room, index) => {
      const { x, y, w, d, scope } = room;
      const vertices = points([
        [x, y, 0],
        [x + w, y, 0],
        [x + w, y + d, 0],
        [x, y + d, 0],
      ]);
      const contour = scope
        ? `<g class="rl-still-contour" data-room="${index}" aria-hidden="true" pointer-events="none">
        <polygon points="${vertices}" fill="none" stroke="var(--canvas)" stroke-width="5" vector-effect="non-scaling-stroke"/>
        <polygon points="${vertices}" fill="none" stroke="var(--navy)" stroke-width="3" vector-effect="non-scaling-stroke"/>
      </g>`
        : "";
      return `<polygon class="rl-room-hit" data-room="${index}" ${scope ? 'data-scope-select="' + scope + '"' : ""} aria-hidden="true" points="${vertices}" fill="transparent"/>${contour}`;
    })
    .join("");
  const markers = rooms
    .filter((r) => r.scope)
    .map((room) => {
      const checked = assessment.evidence.find(
        (e) => e.id === room.scope,
      ).verified;
      const focus = selected === room.scope;
      const [sx, sy] = point(
        room.x + room.w * 0.57,
        room.y + room.d * 0.65,
        0.37,
      );
      const width = room.label.length * 5.8 + 26;
      return `<g data-scope-select="${room.scope}" data-room="${rooms.indexOf(room)}" class="rl-map-marker ${focus ? "is-selected" : ""}" role="button" tabindex="0" aria-controls="room-evidence" aria-pressed="${focus}" aria-label="${esc(room.label)} · ${checked ? "evidence received" : "missing evidence"}" transform="translate(${sx.toFixed(1)} ${sy.toFixed(1)})">
      <rect x="${-width / 2 - 3}" y="-27" width="${width + 6}" height="38" rx="7" fill="transparent"/><path d="M0 -5v9" stroke="#273d30" stroke-width="1.5"/><circle cy="4" r="2.3" fill="#263e2e"/>
      <rect class="rl-marker-box" x="${-width / 2}" y="-25" width="${width}" height="22" rx="5"/><circle cx="${-width / 2 + 9}" cy="-14" r="3" fill="${checked ? "#a9d7fc" : "#f0b760"}"/>
      <text x="${-width / 2 + 17}" y="-10.5">${esc(room.label)}</text></g>`;
    })
    .join("");
  return `<svg class="rl-floorplan" viewBox="0 0 520 300" role="group" aria-label="Interactive isometric work-order schematic for ${esc(home.address)}">
    <defs><filter id="rl-room-shadow" x="-20%" y="-40%" width="140%" height="180%"><feGaussianBlur stdDeviation="2.5"/></filter>
      <filter id="rl-model-shadow" x="-20%" y="-30%" width="150%" height="180%"><feGaussianBlur stdDeviation="6"/></filter>
      <linearGradient id="rl-room-sunbeam" x1="0" x2="1" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#fff" stop-opacity=".85"/><stop offset=".52" stop-color="#eaf6ff" stop-opacity=".4"/><stop offset="1" stop-color="#4fa8fc" stop-opacity=".48"/></linearGradient></defs>
    <g aria-hidden="true"><g filter="url(#rl-model-shadow)" opacity=".21">${rect(-0.1, 0.05, 12.4, 8.3, -0.7, "#344332")}</g>${surfaces}</g>${hitAreas}${markers}</svg>`;
}

export function selectedEvidence(assessment, scopeId) {
  return assessment.evidence.find(item => item.id === scopeId)
    || assessment.evidence.find(item => !item.verified)
    || assessment.evidence[0];
}

export function scopeMap(home, assessment, options = {}, compact = false) {
  const list = assessment.evidence;
  const selected = selectedEvidence(assessment, options.scopeId);
  const rear = options.angle === "rear";
  return `<div class="rl-body rl-map-body${compact ? " rl-map-inline" : ""}">
    <div class="rl-section-head"><h3>Scope map</h3><span>Fictional floor plan</span></div>
    <div class="rl-map-frame"><div class="rl-map-controls" role="group" aria-label="Map perspective">${["front", "rear"].map((angle) => `<button data-map-angle="${angle}" type="button" aria-pressed="${rear === (angle === "rear")}">${angle === "front" ? "Front" : "Rear"} view</button>`).join("")}</div>
      ${drawPlan(home, assessment, selected.id, rear)}
      <div class="rl-map-legend"><span><i></i>Evidence received</span><span><i></i>Missing evidence</span></div>
    </div>
    <div class="rl-map-scopes" role="group" aria-label="Select work-order area">${list.map((item) => `<button type="button" data-room="${layouts[home.id].findIndex((room) => room.scope === item.id)}" data-scope-select="${esc(item.id)}" aria-controls="room-evidence" aria-pressed="${selected.id === item.id}">${esc(item.label)}</button>`).join("")}</div>
    <div id="room-evidence" class="rl-map-readout" role="region" aria-label="Selected room evidence">${scopeReadout(home, assessment, selected, compact)}</div>
    </div>`;
}

function scopeReadout(home, assessment, selected, compact) {
  const source = assessment.trace.find(
    (event) => event.id === selected.sourceId,
  );
  const hasPhoto =
    home.id === "maple" &&
    selected.verified &&
    ["kitchen", "hallway"].includes(selected.id);
  const pending = assessment.pendingEvidenceIds?.includes(selected.id);
  const copy =
    source?.text ||
    (pending
      ? "A completion evidence request is logged for this area."
      : "No completion evidence has been recorded for this area.");
  return `<section class="rl-map-detail"><div class="rl-map-copy"><span class="rl-ev-status ${selected.verified ? "has-record" : "pending-record"}"><i></i>${selected.verified ? "Evidence received" : pending ? "Evidence requested" : "Missing evidence"}</span>
      <h4>${esc(selected.label)}</h4><p>${esc(copy)}</p>${source ? "<small>Recorded " + esc(dayLabel(source.day)) + "</small>" : ""}</div>
      ${hasPhoto ? `<button class="rl-map-fixture" type="button" data-photo="${selected.id}" data-receipt="${esc(selected.sourceId)}" aria-label="Inspect ${esc(selected.label.toLowerCase())} simulated photo"><img src="./${selected.id}.jpg" alt=""><i class="photo-glint" aria-hidden="true"></i><span>Inspect photo ↗</span></button>` : ""}</section>
    ${!compact && !selected.verified && assessment.canRequestEvidence ? '<button type="button" id="request-evidence" class="rl-request">Log evidence request</button>' : ""}
    ${!compact && assessment.canApprove ? '<button type="button" id="approve" class="rl-approve">Approve work order</button>' : ""}`;
}

// Change the readout in place so selecting a moving room cannot restart its lift.
export function selectMapScope(root, home, assessment, scopeId) {
  const item = assessment.evidence.find((entry) => entry.id === scopeId);
  if (!item) return;
  for (const control of root.querySelectorAll(
    "[data-scope-select][aria-pressed]",
  )) {
    const selected = control.dataset.scopeSelect === scopeId;
    control.setAttribute("aria-pressed", String(selected));
    if (control.classList.contains("rl-map-marker"))
      control.classList.toggle("is-selected", selected);
  }
  for (const contour of root.querySelectorAll("[data-selected-contour]")) {
    contour.setAttribute(
      "visibility",
      contour.dataset.selectedContour === scopeId ? "visible" : "hidden",
    );
  }
  const readout = root.querySelector(".rl-map-readout");
  const next = readout.cloneNode(false);
  next.innerHTML = scopeReadout(home, assessment, item, root.classList.contains("rl-map-inline"));
  next.classList.add("rl-readout-reveal");
  readout.replaceWith(next);

  for (const row of root.closest(".rl-case").querySelectorAll("[data-evidence-scope]")) {
    if (row.dataset.evidenceScope === scopeId) row.setAttribute("aria-current", "true");
    else row.removeAttribute("aria-current");
  }
}
