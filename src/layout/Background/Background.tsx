import React, { useEffect, useRef } from "react";
import { BackgroundFilters, useAppContext } from "../../contexts/AppContext";
import { livingIdOf } from "../../config/livingBackgrounds";
import { useT } from "../../i18n/i18n";
import { LivingBackground } from "./living/LivingBackground";
import "./Background.css";

interface BackgroundProps {
  children: React.ReactNode;
  currentBackground: string;
  loading: boolean;
  backgroundFilters: BackgroundFilters;
  showWidgetEdits: boolean;
}

// Maximum offset (in pixels) the photo can shift toward the cursor.
// The CSS scales the .background-filter by enough that this offset
// never exposes a black edge of the viewport.
const PARALLAX_RANGE = 14;

// How far the cursor travels, in pixels, before the photo sits exactly where
// the cursor says. See the parallax effect.
const PARALLAX_SETTLE = 600;

// Matches background-fade-in in Background.css.
const FADE_MS = 280;

// Painted by public/boot-background.js before this bundle loaded. Absent in
// the web demo, which does not ship that script.
const bootLayer = document.getElementById("boot-background");

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

export const Background: React.FC<BackgroundProps> = ({
  children,
  currentBackground,
  loading,
  backgroundFilters,
  showWidgetEdits,
}) => {
  const t = useT();
  const { isDragging, backgroundParallax } = useAppContext();
  const filterRef = useRef<HTMLDivElement | null>(null);
  // Decided once, when the photo first mounts: opening on the image the boot
  // layer already shows needs no fade.
  const instantRef = useRef<boolean | null>(null);

  // Drop the boot layer once the photo is painted over it - straight away when
  // it is the same image, after the fade when it is not.
  useEffect(() => {
    if (!currentBackground || !bootLayer?.isConnected) return;
    let cancelled = false;
    let timer: number | undefined;
    const img = new Image();
    img.src = currentBackground;
    img
      .decode()
      .catch(() => undefined)
      .then(() => {
        if (cancelled) return;
        timer = window.setTimeout(
          () => bootLayer.remove(),
          instantRef.current ? 0 : FADE_MS,
        );
      });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [currentBackground]);

  // Cursor-driven parallax. Listens at the document level so the
  // photo shifts even when the cursor sits over a widget. Updates
  // CSS variables on the filter element (cheaper than re-rendering
  // React on every mousemove). rAF-throttled so we apply at most
  // one shift per frame regardless of mousemove rate.
  useEffect(() => {
    if (!backgroundParallax) {
      // Reset offsets when toggled off so the photo snaps back
      // to center via the existing CSS transition.
      filterRef.current?.style.removeProperty("--bg-shift-x");
      filterRef.current?.style.removeProperty("--bg-shift-y");
      return;
    }
    let raf = 0;
    // The photo opens centred, and nothing says where the cursor is until it
    // moves. Going straight to its place then would look like the photo
    // jumping as the tab loads, so the gap closes as the cursor travels.
    let start: { x: number; y: number } | null = null;
    let last = { x: 0, y: 0 };
    let travelled = 0;
    const onMove = (e: MouseEvent) => {
      const at = { x: e.clientX, y: e.clientY };
      if (start) travelled += Math.hypot(at.x - last.x, at.y - last.y);
      last = at;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (!filterRef.current) return;
        // Map cursor (0..viewport) → (-1..+1), then to pixels.
        // Sign is inverted: photo shifts AWAY from the cursor so
        // it feels like depth (foreground content moves with the
        // cursor, background moves opposite).
        const w = window.innerWidth || 1;
        const h = window.innerHeight || 1;
        const x = -((e.clientX / w) * 2 - 1) * PARALLAX_RANGE;
        const y = -((e.clientY / h) * 2 - 1) * PARALLAX_RANGE;
        start ??= { x, y };
        const gap = Math.max(0, 1 - travelled / PARALLAX_SETTLE);
        const shiftX = x - start.x * gap;
        const shiftY = y - start.y * gap;
        filterRef.current.style.setProperty("--bg-shift-x", `${shiftX.toFixed(1)}px`);
        filterRef.current.style.setProperty("--bg-shift-y", `${shiftY.toFixed(1)}px`);
      });
    };
    document.addEventListener("mousemove", onMove);
    return () => {
      document.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(raf);
    };
  }, [backgroundParallax]);

  if (loading) {
    return <div className="background-loading"></div>;
  }

  if (!currentBackground) {
    return (
      <div className="background-error">
        <p>{t("background.loadingError")}</p>
      </div>
    );
  }

  instantRef.current ??= currentBackground === bootLayer?.dataset.src;

  const livingId = reducedMotion.matches ? null : livingIdOf(currentBackground);

  const backgroundFilterStyle: React.CSSProperties = {
    backgroundImage: `url(${currentBackground})`,
    filter: `blur(${backgroundFilters.blur}px) brightness(${backgroundFilters.brightness}%) contrast(${backgroundFilters.contrast}%) saturate(${backgroundFilters.saturation}%)`,
  };

  return (
    <div className="background">
      {/* No onContextMenu here - right-click on the empty background
          area falls through to Chrome's native menu (back / forward
          / reload / save image / inspect). Widgets still get our
          custom menu via their own onContextMenu (which calls
          stopPropagation so this never fires for widget right-clicks). */}
      {isDragging && <div className="grid-overlay" />}
      <div
        ref={filterRef}
        className={`background-filter${
          backgroundParallax ? " background-parallax" : ""
        }${instantRef.current ? " background-instant" : ""}`}
        style={backgroundFilterStyle}
      >
        {livingId && (
          <LivingBackground
            key={currentBackground}
            id={livingId}
            src={currentBackground}
          />
        )}
      </div>
      <div className="background-content">
        {React.Children.map(children, (child) => {
          if (React.isValidElement(child)) {
            return React.cloneElement(child as React.ReactElement<any>, {
              showDragHandle: showWidgetEdits,
            });
          }
          return child;
        })}
      </div>
    </div>
  );
};
