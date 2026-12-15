// PICKS PAGE: a model opens a picks link, sees the photos of each set in the shoot, and taps a heart on their
// favourites. Each tap saves straight away. The Nextcloud app serves this page with its settings on <html>:
// data-photos-url (the sets and photos), data-title (the carousel's name), data-model-name (who the link is for)
// and data-requesttoken. Photos come as previews, never the original files.
"use strict";

const settings = document.documentElement.dataset;
const base = (settings.photosUrl || "").replace(/\/photos$/, "");
const state = { sets: [], picks: new Set(), onlyPicks: false, viewer: null };
const main = document.getElementById("picks-main");
const status = document.getElementById("picks-status");

const photoUrl = (id, size) => `${base}/photo/${id}/${size}`;

// Light protection against saving: no right-click menu, no dragging photos out, no Ctrl/⌘+S or Ctrl/⌘+P
document.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("dragstart", (e) => e.preventDefault());
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && ["s", "p"].includes(e.key.toLowerCase())) e.preventDefault();
});

let toastTimer = null;
function toast(message, isError = false) {
  const box = document.getElementById("toast");
  box.textContent = message;
  box.classList.toggle("is-error", isError);
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, isError ? 7000 : 2500);
}

function heartButton(id, large = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = large ? "heart heart-large" : "heart";
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 5.3 3.1 1.7-1.9 3.2-3.1 5.3-3.1 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/></svg>';
  button.dataset.id = id;
  button.addEventListener("click", (e) => { e.stopPropagation(); togglePick(Number(button.dataset.id)); });
  return button;
}

// Picks save one at a time, in the order tapped, so quick taps can't arrive out of order
let saving = Promise.resolve();
function togglePick(id) {
  const picked = !state.picks.has(id);
  if (picked) state.picks.add(id); else state.picks.delete(id);
  showPicks();
  saving = saving.then(async () => {
    try {
      const response = await fetch(`${base}/picks/${id}`, {
        method: picked ? "PUT" : "DELETE",
        credentials: "same-origin",
        headers: { requesttoken: settings.requesttoken || "", Accept: "application/json" }
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error((data && data.message) || (response.status === 404 ? "This link isn't available any more." : `The server said no (${response.status}).`));
      }
    } catch (err) {
      // Put it back as it was, so the heart shows what's really saved
      if (picked) state.picks.delete(id); else state.picks.add(id);
      showPicks();
      toast("Couldn't save that pick. " + err.message, true);
    }
  });
}

// Brings every heart, outline and the counter in line with state.picks
function showPicks() {
  document.querySelectorAll(".heart").forEach((button) => {
    const picked = state.picks.has(Number(button.dataset.id));
    button.setAttribute("aria-pressed", String(picked));
    button.setAttribute("aria-label", picked ? "Picked. Tap to take it back" : "Pick this photo");
  });
  document.querySelectorAll(".tile").forEach((tile) => {
    const picked = state.picks.has(Number(tile.dataset.id));
    tile.classList.toggle("is-picked", picked);
    tile.hidden = state.onlyPicks && !picked;
  });
  document.querySelectorAll(".set").forEach((set) => {
    set.hidden = state.onlyPicks && !set.querySelector(".tile:not([hidden])");
  });
  document.getElementById("pick-count").textContent = state.picks.size;
  if (state.onlyPicks && state.picks.size === 0) showStatus("You haven't picked any yet. Tap the heart on a photo to pick it.");
  else if (state.sets.length) showStatus("");
}

function showStatus(message, isError = false) {
  status.textContent = message;
  status.hidden = !message;
  status.classList.toggle("is-error", isError);
}

function render() {
  main.querySelectorAll(".set").forEach((set) => set.remove());
  state.sets.forEach((set) => {
    const section = document.createElement("section");
    section.className = "set";
    const heading = document.createElement("h2");
    heading.textContent = set.name;
    const count = document.createElement("small");
    count.textContent = `${set.photos.length} photo${set.photos.length === 1 ? "" : "s"}`;
    heading.append(count);
    const grid = document.createElement("div");
    grid.className = "grid";
    set.photos.forEach((photo) => {
      const tile = document.createElement("div");
      tile.className = "tile";
      tile.dataset.id = photo.id;
      const open = document.createElement("button");
      open.type = "button";
      open.className = "tile-photo";
      open.setAttribute("aria-label", "Open " + photo.name);
      open.addEventListener("click", () => openViewer(photo.id));
      tile.append(open, heartButton(photo.id));
      grid.append(tile);
      lazyBackground(open, photoUrl(photo.id, "thumb"));
    });
    section.append(heading, grid);
    main.append(section);
  });
  showPicks();
}

// Thumbnails load as they scroll into view, so a big set doesn't fetch everything at once
const lazy = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.style.backgroundImage = `url("${entry.target.dataset.src}")`;
    lazy.unobserve(entry.target);
  });
}, { rootMargin: "400px" }) : null;
function lazyBackground(element, src) {
  if (!lazy) { element.style.backgroundImage = `url("${src}")`; return; }
  element.dataset.src = src;
  lazy.observe(element);
}

// THE VIEWER: one photo, large, with a heart. Arrows, ← / → and swiping move through the photos shown.
const viewer = document.getElementById("viewer");
function visibleIds() {
  return state.sets.flatMap((set) => set.photos.map((photo) => photo.id)).filter((id) => !state.onlyPicks || state.picks.has(id));
}
function photoById(id) {
  for (const set of state.sets) {
    const photo = set.photos.find((p) => p.id === id);
    if (photo) return { photo, set };
  }
  return null;
}
function openViewer(id) {
  state.viewer = id;
  const found = photoById(id);
  document.getElementById("viewer-photo").style.backgroundImage = `url("${photoUrl(id, "large")}")`;
  document.getElementById("viewer-name").textContent = found ? `${found.set.name} · ${found.photo.name}` : "";
  const heart = document.getElementById("viewer-heart");
  heart.dataset.id = id;
  showPicks();
  if (viewer.hidden) {
    viewer.hidden = false;
    document.body.style.overflow = "hidden";
    document.getElementById("viewer-close").focus();
  }
  // Fetches the next photo early, so moving on is quick
  const ids = visibleIds();
  const next = ids[ids.indexOf(id) + 1];
  if (next !== undefined) new Image().src = photoUrl(next, "large");
}
function closeViewer() {
  viewer.hidden = true;
  document.body.style.overflow = "";
  const tile = document.querySelector(`.tile[data-id="${state.viewer}"] .tile-photo`);
  state.viewer = null;
  if (tile) tile.focus();
}
function moveViewer(step) {
  const ids = visibleIds();
  const at = ids.indexOf(state.viewer);
  const next = ids[at + step];
  if (next !== undefined) openViewer(next);
}
document.getElementById("viewer-close").addEventListener("click", closeViewer);
document.getElementById("viewer-prev").addEventListener("click", () => moveViewer(-1));
document.getElementById("viewer-next").addEventListener("click", () => moveViewer(1));
const viewerHeart = document.getElementById("viewer-heart");
viewerHeart.addEventListener("click", () => togglePick(Number(viewerHeart.dataset.id)));
document.addEventListener("keydown", (e) => {
  if (viewer.hidden) return;
  if (e.key === "Escape") closeViewer();
  else if (e.key === "ArrowLeft") moveViewer(-1);
  else if (e.key === "ArrowRight") moveViewer(1);
  else if (e.key === "h" || e.key === "H") togglePick(state.viewer);
});
let swipe = null;
viewer.addEventListener("pointerdown", (e) => { swipe = { x: e.clientX, y: e.clientY }; });
viewer.addEventListener("pointerup", (e) => {
  if (!swipe) return;
  const dx = e.clientX - swipe.x;
  const dy = e.clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) moveViewer(dx < 0 ? 1 : -1);
});
// Double-tap the photo to pick it
let lastTap = 0;
document.querySelector(".photo-shield").addEventListener("click", () => {
  const now = Date.now();
  if (now - lastTap < 350) togglePick(state.viewer);
  lastTap = now;
});

// ALL PHOTOS / MY PICKS
function setFilter(onlyPicks) {
  state.onlyPicks = onlyPicks;
  document.getElementById("show-all").classList.toggle("is-on", !onlyPicks);
  document.getElementById("show-all").setAttribute("aria-pressed", String(!onlyPicks));
  document.getElementById("show-picks").classList.toggle("is-on", onlyPicks);
  document.getElementById("show-picks").setAttribute("aria-pressed", String(onlyPicks));
  showPicks();
}
document.getElementById("show-all").addEventListener("click", () => setFilter(false));
document.getElementById("show-picks").addEventListener("click", () => setFilter(true));

async function load() {
  const title = settings.title || "Photos";
  document.getElementById("picks-title").textContent = title;
  document.title = `${title} · Pick your favourites`;
  if (settings.modelName) {
    document.getElementById("picks-intro").textContent = `Hi ${settings.modelName}. Tap the heart on the photos you like. Your picks save as you go, and you can come back to change them.`;
  }
  try {
    const response = await fetch(settings.photosUrl, { credentials: "same-origin", cache: "no-store" });
    if (!response.ok) throw new Error(response.status === 404 ? "This link isn't available any more. Ask whoever sent it for a new one." : `Couldn't load the photos (${response.status}).`);
    const data = await response.json();
    state.sets = (data.sets || []).filter((set) => set.photos.length);
    state.picks = new Set(data.picks || []);
    if (!state.sets.length) return showStatus("There are no photos here yet. Check back later.");
    showStatus("");
    render();
  } catch (err) {
    showStatus(err.message, true);
  }
}

load();
