export async function loadGallery(path, container, heading) {
  let manifest;
  try {
    const response = await fetch(path, { cache: "no-store" });
    manifest = response.ok ? await response.json() : {};
  } catch { manifest = {}; }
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
      const image = document.createElement("img");
      image.draggable = false;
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
      dialog.append(close, image, caption, controls);
      container.append(dialog);
      let selected = 0;
      let opener;
      let startPoint;
      function showPhoto(index) {
        selected = (index + photos.length) % photos.length;
        const photo = photos[selected];
        image.src = `photos/${gallery}/full/${photo.file}.webp`;
        image.alt = photo.alt;
        image.width = photo.w;
        image.height = photo.h;
        caption.textContent = photo.caption || "";
        caption.hidden = !caption.textContent;
        position.textContent = `${selected + 1} of ${photos.length}`;
        previous.disabled = next.disabled = photos.length < 2;
        for (const offset of [-1, 1]) {
          const neighbor = photos[(selected + offset + photos.length) % photos.length];
          const preload = new Image();
          preload.src = `photos/${gallery}/full/${neighbor.file}.webp`;
        }
      }
      previous.addEventListener("click", () => showPhoto(selected - 1));
      next.addEventListener("click", () => showPhoto(selected + 1));
      close.addEventListener("click", () => dialog.close());
      dialog.addEventListener("close", () => opener?.focus());
      dialog.addEventListener("keydown", event => {
        if (["ArrowLeft", "ArrowRight"].includes(event.key)) {
          event.preventDefault();
          showPhoto(selected + (event.key === "ArrowRight" ? 1 : -1));
        }
      });
      image.addEventListener("pointerdown", event => { startPoint = { x: event.clientX, y: event.clientY }; });
      image.addEventListener("pointercancel", () => { startPoint = null; });
      image.addEventListener("pointerup", event => {
        if (startPoint) {
          const distance = event.clientX - startPoint.x;
          if (Math.abs(distance) > 60 && Math.abs(distance) > Math.abs(event.clientY - startPoint.y)) showPhoto(selected + (distance < 0 ? 1 : -1));
        }
        startPoint = null;
      });
      for (const group of groups) {
        const section = document.createElement("section");
        for (const [tag, value] of [["h2", group.name], ["p", group.dates], ["p", group.blurb]]) {
          if (!value) continue;
          const element = document.createElement(tag);
          element.textContent = value;
          section.append(element);
        }
        const grid = document.createElement("div");
        grid.className = "photo-grid";
        for (const photo of group.photos) {
          const button = document.createElement("button");
          button.type = "button";
          const thumbnail = document.createElement("img");
          thumbnail.src = `photos/${gallery}/thumb/${photo.file}.webp`;
          thumbnail.alt = photo.alt;
          thumbnail.width = photo.w;
          thumbnail.height = photo.h;
          thumbnail.loading = "lazy";
          thumbnail.decoding = "async";
          button.append(thumbnail);
          button.addEventListener("click", () => {
            opener = button;
            showPhoto(photos.indexOf(photo));
            dialog.showModal();
          });
          grid.append(button);
        }
        section.append(grid);
        container.append(section);
      }
    }
  };
}
