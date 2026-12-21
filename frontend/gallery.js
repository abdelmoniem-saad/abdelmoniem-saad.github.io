const manifests = new Map();

export async function readGallery(path) {
  if (!manifests.has(path)) {
    const pending = fetch(path + "?v=2", { signal: AbortSignal.timeout(12000) }).then(response => {
      if (!response.ok) throw new Error("Gallery unavailable");
      return response.json();
    }).catch(error => {
      manifests.delete(path);
      throw error;
    });
    manifests.set(path, pending);
  }
  const manifest = await manifests.get(path);
  const groups = (Array.isArray(manifest.groups) ? manifest.groups : []).map(group => ({
    ...group,
    photos: (Array.isArray(group.photos) ? group.photos : []).filter(photo => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(photo.file) && typeof photo.alt === "string" && photo.alt.trim() && Number.isInteger(photo.w) && Number.isInteger(photo.h) && photo.w > 0 && photo.h > 0)
  })).filter(group => group.photos.length);
  return { ...manifest, groups };
}

function mountPrint(surface, photo, full) {
  if (/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(photo.preview || "") && photo.preview.length <= 1024) {
    const preview = document.createElement("img");
    preview.className = "photo-preview";
    preview.alt = "";
    preview.src = photo.preview;
    preview.width = photo.w;
    preview.height = photo.h;
    surface.append(preview);
  }
  const image = document.createElement("img");
  image.className = "photo-original";
  image.draggable = false;
  image.decoding = "async";
  image.alt = photo.alt;
  image.width = photo.w;
  image.height = photo.h;
  if (!full) image.loading = "lazy";
  surface.append(image);
  return image;
}

function allowSwipe(surface, change) {
  let start;
  let swiped = false;
  surface.addEventListener("pointerdown", event => {
    swiped = false;
    start = event.isPrimary && event.button === 0 ? { x: event.clientX, y: event.clientY } : null;
  });
  surface.addEventListener("pointercancel", () => { start = null; });
  surface.addEventListener("pointerup", event => {
    if (!start) return;
    const distance = event.clientX - start.x;
    swiped = Math.abs(distance) > 48 && Math.abs(distance) > Math.abs(event.clientY - start.y);
    start = null;
    if (swiped) change(distance < 0 ? 1 : -1);
  });
  surface.addEventListener("click", event => {
    if (swiped && event.detail) {
      event.preventDefault();
      event.stopPropagation();
    }
    swiped = false;
  }, true);
}

export async function loadGallery(path, container) {
  const manifest = await readGallery(path);
  const gallery = path.split("/").at(-1).replace(/\.json$/, "");
  const photos = manifest.groups.flatMap(group => group.photos);
  const modeLink = document.querySelector("#gallery-mode");
  const pageControls = document.querySelector("#album-controls");
  const previousPage = document.querySelector("#album-previous");
  const nextPage = document.querySelector("#album-next");
  const pageNumber = document.querySelector("#album-page");
  const figures = [];
  const dialog = document.querySelector(".lightbox");
  const close = dialog.querySelector(".lightbox-close");
  const frame = dialog.querySelector(".lightbox-frame");
  const photoStatus = dialog.querySelector(".photo-status");
  const retry = dialog.querySelector("#photo-retry");
  const position = dialog.querySelector("#photo-number");
  const previous = dialog.querySelector("#photo-previous");
  const next = dialog.querySelector("#photo-next");
  let page = 0;
  let selected = 0;
  let opener;
  let loadingTimer;
  let selection = 0;
  const number = value => String(value).padStart(2, "0");

  if (manifest.intro) {
    const intro = document.createElement("p");
    intro.textContent = manifest.intro;
    container.append(intro);
  }
  for (const group of manifest.groups) {
    const section = document.createElement("section");
    section.className = "gallery-group";
    if (group.name) section.setAttribute("aria-label", group.name);
    if (["lake", "prague"].includes(group.illustration)) section.classList.add("print-" + group.illustration);
    for (const value of [group.dates, group.blurb]) {
      if (!value || group.photos.every(photo => photo.caption?.includes(value))) continue;
      const text = document.createElement("p");
      text.textContent = value;
      section.append(text);
    }
    const grid = document.createElement("div");
    grid.className = "photo-grid";
    for (const photo of group.photos) {
      const figure = document.createElement("figure");
      figure.className = photo.h > photo.w ? "gallery-photo portrait" : "gallery-photo landscape";
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-label", `Open photo: ${photo.alt}`);
      const thumbnail = mountPrint(button, photo, false);
      const notice = document.createElement("span");
      notice.className = "thumbnail-status";
      notice.hidden = true;
      thumbnail.addEventListener("load", () => thumbnail.classList.add("photo-ready"));
      thumbnail.addEventListener("error", () => {
        notice.textContent = "Preview unavailable. Open photo";
        notice.hidden = false;
      });
      thumbnail.src = `photos/${gallery}/thumb/${photo.file}.webp`;
      button.append(notice);
      button.addEventListener("click", () => {
        opener = button;
        location.hash = `/exchange/photo/${photo.file}`;
      });
      const label = document.createElement("figcaption");
      const folio = document.createElement("span");
      folio.className = "print-number";
      folio.textContent = number(figures.length + 1);
      label.append(folio);
      for (const [name, value] of [["print-scene", photo.scene], ["print-place", photo.caption || group.name]]) {
        if (!value) continue;
        const line = document.createElement("span");
        line.className = name;
        line.textContent = value;
        label.append(line);
      }
      figure.append(button, label);
      grid.append(figure);
      figures.push(figure);
    }
    section.append(grid);
    container.append(section);
  }

  function showPage(index) {
    if (index < 0 || index >= photos.length) return;
    const album = container.classList.contains("album-open");
    container.dataset.turn = index < page ? "back" : "forward";
    page = index;
    figures.forEach((figure, i) => { figure.hidden = album && i !== page; });
    for (const section of container.querySelectorAll(".gallery-group")) section.hidden = album && !section.contains(figures[page]);
    pageNumber.textContent = `Page ${page + 1} of ${photos.length}`;
    previousPage.setAttribute("aria-disabled", String(page === 0));
    nextPage.setAttribute("aria-disabled", String(page === photos.length - 1));
  }

  function showPhoto(index) {
    const revision = ++selection;
    clearTimeout(loadingTimer);
    selected = (index + photos.length) % photos.length;
    const photo = photos[selected];
    if (container.classList.contains("album-open")) showPage(selected);
    const hash = `#/exchange/photo/${photo.file}`;
    if (location.hash !== hash) window.history.replaceState(window.history.state, "", hash);
    const print = document.createElement("div");
    print.className = "viewer-print";
    const image = mountPrint(print, photo, true);
    frame.querySelector("[aria-hidden]")?.remove();
    const outgoing = frame.lastElementChild;
    if (outgoing && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      outgoing.setAttribute("aria-hidden", "true");
      outgoing.addEventListener("animationend", () => outgoing.remove(), { once: true });
      frame.append(print);
    } else frame.replaceChildren(print);
    frame.setAttribute("aria-busy", "true");
    photoStatus.textContent = "";
    retry.hidden = true;
    image.addEventListener("load", () => {
      if (revision !== selection) return;
      clearTimeout(loadingTimer);
      image.classList.add("photo-ready");
      frame.setAttribute("aria-busy", "false");
      photoStatus.textContent = "";
      retry.hidden = true;
    });
    image.addEventListener("error", () => {
      if (revision !== selection) return;
      clearTimeout(loadingTimer);
      frame.setAttribute("aria-busy", "false");
      photoStatus.textContent = "This photo could not load.";
      retry.hidden = false;
    });
    loadingTimer = setTimeout(() => {
      if (revision !== selection) return;
      photoStatus.textContent = "This photo is taking longer to load.";
      retry.hidden = false;
    }, 15000);
    image.src = `photos/${gallery}/full/${photo.file}.webp`;
    dialog.querySelector("#photo-scene").textContent = photo.scene || "";
    dialog.querySelector("#photo-place").textContent = photo.caption || "";
    position.textContent = `${number(selected + 1)} / ${number(photos.length)}`;
    previous.disabled = next.disabled = photos.length < 2;
    if (!dialog.open) dialog.showModal();
  }

  function closeViewer() {
    if (window.history.state?.photoSource) window.history.back();
    else location.replace("#/exchange");
  }

  previousPage.addEventListener("click", () => showPage(page - 1));
  nextPage.addEventListener("click", () => showPage(page + 1));
  previous.addEventListener("click", () => showPhoto(selected - 1));
  next.addEventListener("click", () => showPhoto(selected + 1));
  retry.addEventListener("click", () => { close.focus(); showPhoto(selected); });
  close.addEventListener("click", closeViewer);
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    closeViewer();
  });
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    selection++;
    clearTimeout(loadingTimer);
    frame.replaceChildren();
    if (location.hash === "#/exchange/album") figures[page].querySelector("button").focus();
    if (location.hash === "#/exchange") (opener || figures[selected].querySelector("button")).focus();
    opener = null;
  });
  document.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    const offset = event.key === "ArrowRight" ? 1 : -1;
    if (dialog.open) showPhoto(selected + offset);
    else if (location.hash === "#/exchange/album" && photos.length) {
      const keepFocus = figures[page].contains(document.activeElement);
      showPage(page + offset);
      if (keepFocus) figures[page].querySelector("button").focus({ preventScroll: true });
    } else return;
    event.preventDefault();
  });
  allowSwipe(frame, step => showPhoto(selected + step));
  allowSwipe(container, step => {
    if (container.classList.contains("album-open")) showPage(page + step);
  });

  return {
    title: typeof manifest.title === "string" ? manifest.title : "",
    hasPhotos: photos.length > 0,
    visible: photos.length > 0 || Boolean(manifest.intro),
    syncPhoto(file) {
      const index = photos.findIndex(photo => photo.file === file);
      if (index < 0) {
        if (dialog.open) dialog.close();
        return !file;
      }
      if (!dialog.open || selected !== index) showPhoto(index);
      return true;
    },
    render(album) {
      container.classList.toggle("album-open", album);
      modeLink.hidden = !photos.length;
      modeLink.textContent = album ? "View gallery wall" : "Open photo album";
      modeLink.href = album ? "#/exchange" : "#/exchange/album";
      pageControls.hidden = !album || photos.length < 2;
      if (photos.length) showPage(page);
      const empty = document.querySelector(".album-empty");
      empty.hidden = photos.length > 0 || (!album && Boolean(manifest.intro));
    }
  };
}
