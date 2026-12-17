export function mountCaret(textarea, caret) {
  const sheet = document.querySelector('link[rel="stylesheet"]')?.sheet;
  const position = Array.from(sheet?.cssRules || []).find(rule => rule.selectorText === ".question-caret");
  const desktop = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)");
  if (!position || navigator.maxTouchPoints || !CSS.supports("selector(:has(+ span))")) return () => {};
  let composing = false;
  let measure;

  function sync() {
    const { value, selectionStart, selectionEnd } = textarea;
    if (!desktop.matches || document.activeElement !== textarea || composing || selectionStart !== selectionEnd ||
        textarea.scrollTop || textarea.scrollLeft || /[^\x20-\x7e\u00a0-\u00ff]/.test(value)) {
      caret.hidden = true;
      return;
    }
    const style = getComputedStyle(textarea);
    measure ??= document.createElement("canvas").getContext("2d");
    if (!measure || !style.font || style.direction !== "ltr" || parseFloat(style.letterSpacing)) {
      caret.hidden = true;
      return;
    }
    measure.font = style.font;
    const width = measure.measureText(value).width;
    if (width > textarea.clientWidth - 3) {
      caret.hidden = true;
      return;
    }
    const x = selectionStart === value.length ? width : measure.measureText(value.slice(0, selectionStart)).width;
    position.style.transform = `translate(${x}px, calc(${parseFloat(style.lineHeight) / 2}px - 50%))`;
    caret.hidden = false;
  }

  for (const event of ["focus", "blur", "scroll", "selectionchange", "keyup", "pointerup"]) textarea.addEventListener(event, sync);
  textarea.addEventListener("compositionstart", () => { composing = true; caret.hidden = true; });
  textarea.addEventListener("compositionend", () => { composing = false; sync(); });
  window.addEventListener("blur", () => { caret.hidden = true; });
  window.addEventListener("focus", sync);
  desktop.addEventListener("change", sync);
  new ResizeObserver(sync).observe(textarea);
  return sync;
}
