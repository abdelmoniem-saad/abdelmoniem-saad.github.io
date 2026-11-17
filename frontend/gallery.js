export async function readGallery(path) {
  const response = await fetch(path, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("Gallery unavailable");
  const manifest = await response.json();
  const groups = (Array.isArray(manifest.groups) ? manifest.groups : []).map(group => ({
    ...group,
    photos: (Array.isArray(group.photos) ? group.photos : []).filter(photo => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(photo.file) && typeof photo.alt === "string" && photo.alt.trim() && Number.isInteger(photo.w) && Number.isInteger(photo.h) && photo.w > 0 && photo.h > 0)
  })).filter(group => group.photos.length);
  return { ...manifest, groups };
}

export async function loadGallery(path, container) {
  const manifest = await readGallery(path);
  const groups = manifest.groups;
  const gallery = path.split("/").at(-1).replace(/\.json$/, "");
  const photos = groups.flatMap(group => group.photos);
  const modeLink = document.querySelector("#gallery-mode");
  const pageControls = document.querySelector("#album-controls");
  const previousPage = document.querySelector("#album-previous");
  const nextPage = document.querySelector("#album-next");
  const pageNumber = document.querySelector("#album-page");
  const figures = [];
  const sections = [];
  let album = false;
  let page = 0;
  let rendered = false;
  let dialog;
  let selected = 0;
  function showPage(index) {
    page = index;
    figures.forEach((figure, position) => { figure.hidden = album && page !== position; });
    for (const section of sections) section.hidden = album && !section.contains(figures[page]);
    pageNumber.textContent = `Page ${page + 1} of ${photos.length}`;
    const focusedControl = document.activeElement;
    previousPage.disabled = page === 0;
    nextPage.disabled = page === photos.length - 1;
    if (previousPage.disabled && focusedControl === previousPage && !nextPage.disabled) nextPage.focus();
    if (nextPage.disabled && focusedControl === nextPage && !previousPage.disabled) previousPage.focus();
  }
  previousPage.addEventListener("click", () => showPage(page - 1));
  nextPage.addEventListener("click", () => showPage(page + 1));
  return {
    title: typeof manifest.title === "string" ? manifest.title : "",
    hasPhotos: photos.length > 0,
    visible: photos.length > 0 || Boolean(manifest.intro),
    syncPhoto(file) {
      const index = photos.findIndex(photo => photo.file === file);
      if (index < 0) {
        if (dialog?.open) dialog.close();
        return !file;
      }
      if (!dialog.open || selected !== index) figures[index].querySelector("button").click();
      return true;
    },
    render(openAlbum) {
      album = openAlbum;
      container.classList.toggle("album-open", album);
      modeLink.hidden = !photos.length;
      modeLink.textContent = album ? "View gallery wall" : "Open photo album";
      modeLink.href = album ? "#/exchange" : "#/exchange/album";
      pageControls.hidden = !album || !photos.length;
      if (rendered) {
        if (photos.length) showPage(page);
        return;
      }
      rendered = true;
      if (manifest.intro) {
        const intro = document.createElement("p");
        intro.textContent = manifest.intro;
        container.append(intro);
      }
      if (!photos.length) {
        const empty = document.createElement("p");
        empty.className = "album-empty";
        empty.textContent = "There are no photos in the album yet.";
        container.append(empty);
        return;
      }
      dialog = document.createElement("dialog");
      dialog.className = "lightbox";
      dialog.setAttribute("aria-label", "Photo viewer");
      const close = document.createElement("button");
      close.textContent = "Close";
      close.className = "lightbox-close";
      const frame = document.createElement("div");
      frame.className = "lightbox-frame";
      const photoStatus = document.createElement("p");
      photoStatus.className = "photo-status";
      photoStatus.setAttribute("role", "status");
      const retry = document.createElement("button");
      retry.textContent = "Retry photo";
      retry.hidden = true;
      const caption = document.createElement("p");
      const controls = document.createElement("div");
      controls.className = "lightbox-controls";
      const previous = document.createElement("button");
      previous.textContent = "Previous";
      const position = document.createElement("span");
      position.setAttribute("aria-live", "polite");
      const next = document.createElement("button");
      next.textContent = "Next";
      controls.append(previous, position, next);
      dialog.append(close, frame, photoStatus, retry, caption, controls);
      container.append(dialog);
      let opener;
      let openedFrom;
      let startPoint;
      let loadingTimer;
      let selection = 0;
      function showPhoto(index) {
        const revision = ++selection;
        clearTimeout(loadingTimer);
        selected = (index + photos.length) % photos.length;
        if (album && page !== selected) {
          showPage(selected);
          opener = figures[page].querySelector("button");
        }
        const photo = photos[selected];
        if (location.hash.startsWith("#/exchange/photo/")) {
          window.history.replaceState(window.history.state, "", `#/exchange/photo/${photo.file}`);
        }
        frame.replaceChildren();
        frame.setAttribute("aria-busy", "true");
        const preview = document.createElement("img");
        preview.className = "photo-preview";
        preview.alt = "";
        if (/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(photo.preview || "") && photo.preview.length <= 1024) preview.src = photo.preview;
        preview.width = photo.w;
        preview.height = photo.h;
        const image = document.createElement("img");
        image.className = "photo-original";
        image.draggable = false;
        image.decoding = "async";
        image.alt = photo.alt;
        image.width = photo.w;
        image.height = photo.h;
        frame.append(preview, image);
        photoStatus.textContent = "Loading photo...";
        retry.hidden = true;
        image.addEventListener("load", () => {
          if (revision !== selection) return;
          clearTimeout(loadingTimer);
          image.classList.add("photo-ready");
          preview.hidden = true;
          frame.setAttribute("aria-busy", "false");
          photoStatus.textContent = "";
          retry.hidden = true;
        });
        image.addEventListener("error", () => {
          if (revision !== selection) return;
          clearTimeout(loadingTimer);
          frame.setAttribute("aria-busy", "false");
          photoStatus.textContent = "This photo could not load. You can retry or continue browsing.";
          retry.hidden = false;
        });
        loadingTimer = setTimeout(() => {
          if (revision !== selection) return;
          photoStatus.textContent = "This photo is taking longer to load. You can retry or continue browsing.";
          retry.hidden = false;
        }, 15000);
        image.src = `photos/${gallery}/full/${photo.file}.webp`;
        caption.textContent = photo.caption || "";
        caption.hidden = !caption.textContent;
        position.textContent = `${selected + 1} of ${photos.length}`;
        previous.disabled = next.disabled = photos.length < 2;
      }
      retry.addEventListener("click", () => { close.focus(); showPhoto(selected); });
      previous.addEventListener("click", () => showPhoto(selected - 1));
      next.addEventListener("click", () => showPhoto(selected + 1));
      function closeViewer() {
        if (!location.hash.startsWith("#/exchange/photo/")) dialog.close();
        else if (window.history.state?.roomFrame) window.history.back();
        else location.replace("#/exchange");
      }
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
        startPoint = null;
        if (openedFrom?.startsWith("#/exchange/photo/") && location.hash === "#/exchange") {
          figures[selected].querySelector("button").focus();
        } else if (location.hash === openedFrom && !opener?.closest("[hidden]")) opener?.focus();
      });
      dialog.addEventListener("keydown", event => {
        if (["ArrowLeft", "ArrowRight"].includes(event.key)) {
          event.preventDefault();
          showPhoto(selected + (event.key === "ArrowRight" ? 1 : -1));
        }
      });
      frame.addEventListener("pointerdown", event => { startPoint = { x: event.clientX, y: event.clientY }; });
      frame.addEventListener("pointercancel", () => { startPoint = null; });
      frame.addEventListener("pointerup", event => {
        if (startPoint) {
          const distance = event.clientX - startPoint.x;
          if (Math.abs(distance) > 60 && Math.abs(distance) > Math.abs(event.clientY - startPoint.y)) showPhoto(selected + (distance < 0 ? 1 : -1));
        }
        startPoint = null;
      });
      for (const group of groups) {
        const section = document.createElement("section");
        section.className = "gallery-group";
        for (const [tag, value] of [["h2", group.name], ["p", group.dates], ["p", group.blurb]]) {
          if (!value) continue;
          const element = document.createElement(tag);
          element.textContent = value;
          section.append(element);
        }
        const grid = document.createElement("div");
        grid.className = "photo-grid";
        for (const photo of group.photos) {
          const figure = document.createElement("figure");
          figure.className = "gallery-photo";
          const button = document.createElement("button");
          button.className = photo.h > photo.w ? "photo-portrait" : "photo-landscape";
          button.type = "button";
          button.setAttribute("aria-label", `Open photo: ${photo.alt}`);
          const preview = document.createElement("img");
          preview.className = "photo-preview";
          preview.alt = "";
          preview.width = photo.w;
          preview.height = photo.h;
          if (/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(photo.preview || "") && photo.preview.length <= 1024) preview.src = photo.preview;
          const thumbnail = document.createElement("img");
          thumbnail.className = "photo-original";
          thumbnail.alt = photo.alt;
          thumbnail.width = photo.w;
          thumbnail.height = photo.h;
          thumbnail.loading = "lazy";
          thumbnail.decoding = "async";
          const notice = document.createElement("span");
          notice.className = "thumbnail-status";
          notice.textContent = "Loading photo";
          notice.setAttribute("aria-hidden", "true");
          thumbnail.addEventListener("load", () => {
            thumbnail.classList.add("photo-ready");
            preview.hidden = true;
            notice.hidden = true;
          });
          thumbnail.addEventListener("error", () => { notice.textContent = "Preview unavailable. Open photo"; });
          thumbnail.src = `photos/${gallery}/thumb/${photo.file}.webp`;
          button.append(preview, thumbnail, notice);
          button.addEventListener("click", () => {
            opener = button;
            openedFrom = location.hash;
            showPhoto(photos.indexOf(photo));
            if (!dialog.open) dialog.showModal();
          });
          figure.append(button);
          if (photo.caption) {
            const caption = document.createElement("figcaption");
            caption.textContent = photo.caption;
            figure.append(caption);
          }
          grid.append(figure);
          figures.push(figure);
        }
        section.append(grid);
        container.append(section);
        sections.push(section);
      }
      showPage(page);
    }
  };
}
