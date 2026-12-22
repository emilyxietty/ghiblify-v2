import React, { useEffect, useRef, useState } from "react";
import type { LivingId } from "../../../config/livingBackgrounds";
import { assetUrl } from "../../../utils/assetUrl";
import type { LivingImage } from "./livingImage";
import "./LivingBackground.css";

interface LivingBackgroundProps {
  id: LivingId;
}

/** The moving version of a still, laid exactly over the plain one. That one
 *  stays underneath, and is what shows when this cannot run. */
export const LivingBackground: React.FC<LivingBackgroundProps> = ({ id }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let picture: LivingImage | null = null;
    const onLost = () => setReady(false);
    canvas.addEventListener("webglcontextlost", onLost);

    const start = async () => {
      try {
        const { LivingImage } = await import("./livingImage");
        if (cancelled) return;
        const opened = await LivingImage.open(
          canvas,
          id,
          assetUrl(`assets/backgrounds/${id}.jpg`),
        );
        if (cancelled) return opened.dispose();
        picture = opened;
        setReady(true);
      } catch (error) {
        console.warn("Showing the plain background:", error);
      }
    };
    // The page comes first; the picture is already there, just not moving.
    const idle = window.requestIdleCallback(() => void start(), { timeout: 800 });

    return () => {
      cancelled = true;
      window.cancelIdleCallback(idle);
      canvas.removeEventListener("webglcontextlost", onLost);
      picture?.dispose();
    };
  }, [id]);

  return (
    <canvas
      ref={canvasRef}
      className={`living-background${ready ? " is-ready" : ""}`}
      aria-hidden="true"
    />
  );
};
