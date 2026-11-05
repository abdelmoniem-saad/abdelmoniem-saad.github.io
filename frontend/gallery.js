export async function loadGallery(path, container, heading) {
  const response = await fetch(path, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("Gallery unavailable");
  const manifest = await response.json();
  const gallery = path.split("/").at(-1).replace(/\.json$/, "");
  const groups = (Array.isArray(manifest.groups) ? manifest.groups : []).map(group => ({
    ...group,
    photos: (Array.isArray(group.photos) ? group.photos : []).filter(photo => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(photo.file) && typeof photo.alt === "string" && photo.alt.trim() && Number.isInteger(photo.w) && Number.isInteger(photo.h) && photo.w > 0 && photo.h > 0)
  })).filter(group => group.photos.length);
  const photos = groups.flatMap(group => group.photos);
  heading.textContent = (photos.length || manifest.intro) && typeof manifest.title === "string" ? manifest.title : "";
  heading.hidden = !heading.textContent;
  let rendered = false;
  return {
    visible: photos.length > 0 || Boolean(manifest.intro),
    render() {
      if (rendered) return;
      rendered = true;
      if (manifest.intro) {
        const intro = document.createElement("p");
        intro.textContent = manifest.intro;
        container.append(intro);
      }
      if (!photos.length) return;
      const dialog = document.createElement("dialog");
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
      let selected = 0;
      let opener;
      let startPoint;
      let loadingTimer;
      let selection = 0;
      function showPhoto(index) {
        const revision = ++selection;
        clearTimeout(loadingTimer);
        selected = (index + photos.length) % photos.length;
        const photo = photos[selected];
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
      close.addEventListener("click", () => dialog.close());
      dialog.addEventListener("close", () => {
        selection++;
        clearTimeout(loadingTimer);
        frame.replaceChildren();
        startPoint = null;
        opener?.focus();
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
            showPhoto(photos.indexOf(photo));
            dialog.showModal();
          });
          figure.append(button);
          if (photo.caption) {
            const caption = document.createElement("figcaption");
            caption.textContent = photo.caption;
            figure.append(caption);
          }
          grid.append(figure);
        }
        section.append(grid);
        container.append(section);
      }
    }
  };
}
