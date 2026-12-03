import { assetUrl } from "../../utils/assetUrl";

// Shared weather-icon helpers. They and WeatherIcon live outside
// Weather.tsx so LeftSidebar's live weather chip doesn't pull the entire
// Weather widget into the main bundle just to draw a glyph.

// Map a WMO weather code → a Meteocons SVG filename (without extension).
// Meteocons by Bas Milius (https://bas.dev/work/meteocons) - MIT licensed.
// Day/night picks the matching glyph for codes 0-3; cloudier codes use
// the same icon either way.
export const codeToIconName = (code: number, isDay: boolean): string => {
  if (code === 0) return isDay ? "clear-day" : "clear-night";
  if (code === 1) return isDay ? "partly-cloudy-day" : "partly-cloudy-night";
  if (code === 2) return isDay ? "partly-cloudy-day" : "partly-cloudy-night";
  if (code === 3) return isDay ? "overcast-day" : "overcast-night";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if (code >= 61 && code <= 67) return "rain";
  if (code >= 71 && code <= 77) return "snow";
  if (code >= 80 && code <= 82) return "rain";
  if (code === 85 || code === 86) return "snow";
  if (code >= 95) return "thunderstorms";
  return "cloudy";
};

// Resolved through assetUrl rather than left root-relative: the same
// bundle also runs from a subdirectory in the embedded web demo, where
// a leading slash points at the host site's root instead of ours.
// Animated SVGs sit at the top level; their static counterparts are
// mirrored in the `still/` subfolder. An animated icon is its still
// drawing plus a few seconds of SMIL that plays once and ends on it.
// Keep that motion finite: while an <img> holds an endless animation,
// Chrome repaints it about 60 times a second (guide/gotchas.md).
export const iconUrl = (
  name: string,
  style: "animated" | "still",
): string => {
  return style === "still"
    ? assetUrl(`/assets/weather/still/${name}.svg`)
    : assetUrl(`/assets/weather/${name}.svg`);
};
