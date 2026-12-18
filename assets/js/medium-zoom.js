/* Extend Blowfish's preview without changing the theme submodule. */
(() => {
  const zoom = mediumZoom(document.querySelectorAll("img:not(.nozoom, .author img)"), {
    margin: 24,
    background: "rgba(0,0,0,0.75)",
    // Mobile browsers can adjust scroll anchoring during a pinch. Explicit
    // close gestures handle dismissal; a scroll adjustment must not close it.
    scrollOffset: Infinity,
  });
  let active = false;
  let scale = 1;
  let panX = 0;
  let panY = 0;
  const pointers = new Map();
  let gesture = null;
  let gestureUsed = false;
  let suppressClickUntil = 0;
  let transforms = new Map();
  let positions = new Map();
  const hint = document.createElement("div");
  hint.className = "image-zoom-hint";
  hint.hidden = true;
  document.body.append(hint);

  // Keep medium-zoom's original overlay and scroll position. The next image
  // may be off screen or inside a collapsed <details> with no layout box.
  let images = [];
  let index = 0;
  let pending = null;
  let slide = null;
  const originals = () => document.querySelectorAll("body > .medium-zoom-image--opened");
  const previews = () => slide ? [slide] : originals();
  const notifyPreview = (target, preview) => target?.dispatchEvent(
    new CustomEvent("article-preview", { detail: preview })
  );

  function navigate(step) {
    if (!active || images.length < 2) return;
    // Count rapid key presses from the requested slide, even while it loads.
    const next = ((pending?.index ?? index) + step + images.length) % images.length;
    pending = null;
    if (next === index) return;
    const source = images[next];
    const image = new Image();
    const request = { index: next };
    pending = request;
    image.alt = source.alt;
    image.className = "medium-zoom-image--opened";
    image.addEventListener("click", () => zoom.close());
    image.onload = () => {
      if (pending !== request) return;
      pending = null;
      notifyPreview(images[index], null);
      slide?.remove();
      if (!slide) {
        originals().forEach(clone => { clone.style.visibility = "hidden"; });
      }
      slide = image;
      index = next;
      scale = 1;
      panX = panY = 0;
      gesture = null;
      pointers.clear();
      const margin = 2 * zoom.getOptions().margin;
      const fit = Math.min(
        (document.documentElement.clientWidth - margin) / image.naturalWidth,
        (document.documentElement.clientHeight - margin) / image.naturalHeight,
        image.src.endsWith(".svg") ? Infinity : 1
      );
      Object.assign(image.style, {
        position: "fixed", inset: "0", margin: "auto",
        width: image.naturalWidth * fit + "px", height: image.naturalHeight * fit + "px"
      });
      document.body.append(image);
      render();
      notifyPreview(source, image);
    };
    image.onerror = () => {
      if (pending !== request) return;
      pending = null;
      hint.textContent = "图片加载失败，可继续切换";
    };
    image.src = source.dataset.zoomSrc || source.currentSrc || source.src;
  }

  document.addEventListener("keydown", event => {
    if (!active || pointers.size || images.length < 2 || event.defaultPrevented || event.isComposing ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
        event.target.isContentEditable || event.target.matches?.("input, textarea, select")) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    navigate(event.key === "ArrowRight" ? 1 : -1);
  });

  function render() {
    const offsetX = scrollX, offsetY = scrollY;
    previews().forEach((image) => {
      if (!slide && !transforms.has(image)) {
        transforms.set(image, image.style.transform);
        positions.set(image, { position: image.style.position, top: image.style.top, left: image.style.left });
        // Keep enlarged clones in the viewport instead of extending the
        // document, which can shift mobile scroll anchoring during a pinch.
        const top = parseFloat(image.style.top) - offsetY;
        const left = parseFloat(image.style.left) - offsetX;
        image.style.position = "fixed";
        image.style.top = `${top}px`;
        image.style.left = `${left}px`;
      }
      image.style.transform = `translate3d(${panX}px, ${panY}px, 0) ${transforms.get(image) || ""} scale(${scale})`;
    });
    const multiple = images.length > 1;
    const count = multiple ? `${index + 1}/${images.length} · ` : "";
    const touch = multiple && scale <= 1.01 ? "左右切图" : "单指拖动";
    const controls = matchMedia("(pointer: coarse)").matches
      ? `双指缩放 · ${touch} · 轻点关闭`
      : `${multiple ? "← → 切图 · " : ""}滚轮缩放 · 拖动查看 · Esc 关闭`;
    hint.textContent = `${count}${Math.round(scale * 100)}% · ${controls}`;
  }

  zoom.on("opened", ({ target }) => {
    const article = target.closest("main > article > section .article-content");
    images = article ? zoom.getImages().filter(img => article.contains(img)) : [];
    index = images.indexOf(target);
    active = true;
    scale = 1;
    panX = panY = 0;
    transforms = new Map();
    positions = new Map();
    pointers.clear();
    gesture = null;
    gestureUsed = false;
    document.body.classList.add("image-wheel-zoom");
    document.documentElement.classList.add("image-preview-open");
    hint.hidden = false;
    render();
    notifyPreview(target, previews()[0]);
  });
  zoom.on("close", () => {
    active = false;
    pending = null;
    notifyPreview(images[index], null);
    images = [];
    slide?.remove();
    slide = null;
    pointers.clear();
    gesture = null;
    gestureUsed = false;
    suppressClickUntil = 0;
    // medium-zoom clears its transforms to animate back to the original.
    positions.forEach((position, image) => Object.assign(image.style, position));
    transforms.clear();
    positions.clear();
    document.body.classList.remove("image-wheel-zoom");
    document.documentElement.classList.remove("image-preview-open");
    hint.hidden = true;
  });

  document.addEventListener("wheel", (event) => {
    if (!active || event.ctrlKey) return;
    event.preventDefault();
    const image = previews()[0];
    if (!image) return;
    const rect = image.getBoundingClientRect();
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
    const next = Math.max(0.5, Math.min(6, scale * Math.exp(-Math.max(-100, Math.min(100, delta)) * 0.002)));
    const ratio = next / scale;
    // Keep the point under the cursor steady while changing magnification.
    panX += (event.clientX - rect.left - rect.width / 2) * (1 - ratio);
    panY += (event.clientY - rect.top - rect.height / 2) * (1 - ratio);
    scale = next;
    render();
  }, { passive: false, capture: true });

  function beginGesture() {
    const points = [...pointers.values()];
    if (!points.length) { gesture = null; return; }
    gesture = { panX, panY, scale, x: points[0].x, y: points[0].y };
    if (points.length < 2) return;
    const image = previews()[0];
    if (!image) { gesture = null; return; }
    const rect = image.getBoundingClientRect();
    gesture.x = (points[0].x + points[1].x) / 2;
    gesture.y = (points[0].y + points[1].y) / 2;
    gesture.distance = Math.max(1, Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y));
    gesture.anchorX = gesture.x - rect.left - rect.width / 2;
    gesture.anchorY = gesture.y - rect.top - rect.height / 2;
    gestureUsed = true;
  }
  document.addEventListener("pointerdown", (event) => {
    if (!active || event.button !== 0) return;
    const target = event.target;
    const onImage = target.matches(".medium-zoom-image--opened");
    const onBackdrop = event.pointerType === "touch" && target.matches(".medium-zoom-overlay");
    if (!onImage && !onBackdrop) return;
    event.preventDefault();
    if (!pointers.size) {
      gestureUsed = false;
      suppressClickUntil = 0;
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    target.setPointerCapture(event.pointerId);
    beginGesture();
    if (gesture && pointers.size === 1 && event.pointerType === "touch" &&
        scale <= 1.01 && images.length > 1) {
      gesture.swipe = true;
    }
  }, true);
  document.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId) || !gesture) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const points = [...pointers.values()];
    if (points.length >= 2) {
      const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      const x = (points[0].x + points[1].x) / 2;
      const y = (points[0].y + points[1].y) / 2;
      scale = Math.max(0.5, Math.min(6, gesture.scale * distance / gesture.distance));
      const ratio = scale / gesture.scale;
      panX = gesture.panX + x - gesture.x + gesture.anchorX * (1 - ratio);
      panY = gesture.panY + y - gesture.y + gesture.anchorY * (1 - ratio);
    } else {
      const dx = points[0].x - gesture.x;
      const dy = points[0].y - gesture.y;
      if (Math.hypot(dx, dy) > 4) gestureUsed = true;
      if (!gestureUsed) return;
      panX = gesture.panX + dx;
      panY = gesture.panY + dy;
    }
    render();
  }, true);
  function endPointer(event) {
    if (!pointers.delete(event.pointerId)) return;
    // A quick tap after a swipe may not produce a browser click.
    if (event.type === "pointerup" && event.pointerType === "touch" && !gestureUsed &&
        gesture && Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) <= 4) {
      zoom.close();
      return;
    }
    if (gesture?.swipe && event.type === "pointerup") {
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        gestureUsed = true;
        panX = gesture.panX;
        panY = gesture.panY;
        render();
        navigate(dx < 0 ? 1 : -1);
      }
    }
    if (gestureUsed) suppressClickUntil = performance.now() + 500;
    // Rebase after one finger lifts so continuing to drag does not jump.
    beginGesture();
  }
  document.addEventListener("pointerup", endPointer, true);
  document.addEventListener("pointercancel", endPointer, true);
  document.addEventListener("lostpointercapture", endPointer, true);
  document.addEventListener("click", (event) => {
    if (active && performance.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
})();
