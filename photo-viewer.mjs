const frames = {
  kitchen: {
    title: "Kitchen flooring",
    inside: "Finished kitchen floor",
    outside: "Adjoining hallway transition",
  },
  hallway: {
    title: "Hallway transition",
    inside: "Hallway floor transition",
    outside: "Full kitchen floor",
  },
};

export function initPhotoViewer() {
  const dialog = document.querySelector("#photo-dialog");
  const stage = dialog.querySelector(".inspection-window");
  const image = dialog.querySelector("#photo-image");
  const locator = dialog.querySelector("#photo-locator");
  let zoom = 1,
    x = 0,
    y = 0;
  let drag,
    suppressClick = false;

  // x and y are the viewport's top-left corner in full-frame coordinates.
  function position(left, top) {
    const extent = 1 - 1 / zoom;
    x = Math.max(0, Math.min(extent, left));
    y = Math.max(0, Math.min(extent, top));
    image.style.transform = `translate(${-100 * x * zoom}%, ${-100 * y * zoom}%) scale(${zoom})`;
    locator.querySelector("i").style.transform =
      `translate(${100 * x}%, ${100 * y}%) scale(${1 / zoom})`;
  }

  function magnify(value, anchorX = 0.5, anchorY = 0.5) {
    zoom = value;
    stage.classList.toggle("magnified", zoom > 1);
    position(anchorX * (1 - 1 / zoom), anchorY * (1 - 1 / zoom));
    stage.setAttribute(
      "aria-label",
      zoom === 1 ? "Magnify photo" : "Fit full photo",
    );
    dialog.querySelector("#photo-help").textContent =
      zoom === 1
        ? "Select a detail to magnify."
        : "Drag the photo or use arrow keys to pan.";
    for (const button of dialog.querySelectorAll("[data-zoom]"))
      button.setAttribute("aria-pressed", Number(button.dataset.zoom) === zoom);
  }

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-photo]");
    if (!trigger || !Object.hasOwn(frames, trigger.dataset.photo)) return;
    const scope = trigger.dataset.photo;
    const frame = frames[scope];
    dialog.querySelector("#photo-name").textContent = frame.title;
    dialog.querySelector("#photo-in").textContent = frame.inside;
    dialog.querySelector("#photo-out").textContent = frame.outside;
    dialog.querySelector("#photo-receipt").textContent =
      trigger.dataset.receipt;
    image.src = locator.querySelector("img").src = "./" + scope + ".jpg";
    image.alt = "Simulated completion photo of " + frame.title.toLowerCase();
    magnify(1);
    dialog.showModal();
  });
  dialog.addEventListener("click", (event) => {
    const button = event.target.closest("[data-zoom]");
    if (button) magnify(Number(button.dataset.zoom));
  });
  stage.addEventListener("click", (event) => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    const box = stage.getBoundingClientRect();
    magnify(
      zoom === 1 ? 2 : 1,
      event.detail ? (event.clientX - box.left) / box.width : 0.5,
      event.detail ? (event.clientY - box.top) / box.height : 0.5,
    );
  });
  stage.addEventListener("pointerdown", (event) => {
    suppressClick = false;
    if (zoom === 1 || !event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, px: event.clientX, py: event.clientY, x, y };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener("pointermove", (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.px,
      dy = event.clientY - drag.py;
    if (!suppressClick && Math.hypot(dx, dy) < 4) return;
    suppressClick = true;
    stage.dataset.panning = "";
    position(
      drag.x - dx / (stage.clientWidth * zoom),
      drag.y - dy / (stage.clientHeight * zoom),
    );
  });
  stage.addEventListener("lostpointercapture", () => {
    drag = undefined;
    delete stage.dataset.panning;
  });
  dialog.addEventListener("keydown", (event) => {
    if (zoom === 1) return;
    const delta = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[event.key];
    if (!delta) return;
    event.preventDefault();
    position(x + delta[0] / 16, y + delta[1] / 16);
  });
  dialog.addEventListener("close", () => {
    suppressClick = false;
    magnify(1);
  });
}
