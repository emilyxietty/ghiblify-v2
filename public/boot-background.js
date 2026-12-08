// Paints the background this tab is about to open on before the app's bundle
// has loaded. The previous tab queued that image and downloaded it (see
// useBackground), so it normally comes straight out of the HTTP cache.
// Background.tsx takes over on the same image and removes this layer. The
// choice below mirrors useBackground: today's pick in one-a-day mode, else the
// queued one, which backgroundStorage drops as soon as an edit takes it out of
// the rotation. A separate file because extension pages block inline scripts.
(() => {
  try {
    if (!navigator.onLine) return;
    const read = (key) => JSON.parse(localStorage.getItem(key) ?? "null");
    const prefs = read("ghiblify_background") ?? {};
    const today = prefs.daily ? read("ghiblify_background_today") : null;
    const src =
      (today?.day === new Date().toDateString() && today.link) ||
      read("ghiblify_background_next")?.link;
    if (!src) return;

    const f = {
      blur: 0,
      brightness: 100,
      contrast: 100,
      saturation: 100,
      ...prefs.filters,
    };
    const layer = document.createElement("div");
    layer.id = "boot-background";
    layer.dataset.src = src;
    Object.assign(layer.style, {
      position: "fixed",
      inset: "0",
      zIndex: "-1",
      backgroundImage: `url(${JSON.stringify(src)})`,
      backgroundSize: "cover",
      backgroundPosition: "center",
      backgroundRepeat: "no-repeat",
      filter: `blur(${f.blur}px) brightness(${f.brightness}%) contrast(${f.contrast}%) saturate(${f.saturation}%)`,
      transform: prefs.parallax ? "scale(1.04)" : "",
      pointerEvents: "none",
    });
    document.body.appendChild(layer);
  } catch {
    /* the app paints the background itself, as before */
  }
})();
