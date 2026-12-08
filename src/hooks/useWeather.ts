import { useCallback, useEffect, useState } from "react";
import type { ManualPlace } from "../utils/geocoding";
import { useOnline } from "./useOnline";

/**
 * Weather hook backed by Open-Meteo (free, no API key, generous limits).
 *
 * Coordinates come from one of two places:
 *   - A manual city the user picked (Weather settings → Location). This
 *     wins whenever it's set, and needs no permission at all.
 *   - Otherwise `navigator.geolocation`. The new tab page is a regular
 *     HTML context - chrome.geolocation / offscreen documents are only
 *     needed when calling from a service worker. `geolocation` is an
 *     *optional* permission, so the hook checks the grant first and
 *     reports "permission-denied" without touching the API when it's
 *     missing (an ungranted extension origin gets no browser prompt,
 *     it just fails).
 *
 * Both the coords and the API response are cached in localStorage:
 *   - Coords for 24h, so we don't re-prompt on every tab open. (The
 *     Chrome permission itself only needs to be granted once.)
 *   - API response for 10 min, so opening 20 tabs in quick succession
 *     doesn't generate 20 API calls.
 *
 * The hook re-fetches when `unit` flips between °C/°F so display is
 * authoritative (no client-side conversion drift).
 */

// Single combined weather cache. One JSON blob holds:
//   place - coords (24h TTL) + reverse-geocoded label (7d TTL)
//   api   - Open-Meteo response (10min TTL)
// Each part keeps its own timestamp inside the blob so the TTLs
// stay independent.
const WEATHER_CACHE_KEY = "ghiblify_weather";
const COORDS_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const LOCATION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const API_TTL_MS = 10 * 60 * 1000; // 10 min
// Past the TTL, a reading this recent is still shown while a fresh one loads.
const SHOW_WHILE_REFRESHING_MS = 3 * 60 * 60 * 1000; // 3h

export interface WeatherCurrent {
  temperature: number;
  apparent: number;
  weatherCode: number;
  isDay: boolean;
}

export interface WeatherHourly {
  time: string; // ISO
  temperature: number;
  weatherCode: number;
}

export interface WeatherDaily {
  time: string; // ISO date YYYY-MM-DD
  high: number;
  low: number;
  weatherCode: number;
}

export type WeatherErrorCode =
  | "permission-denied"
  | "permission-unavailable"
  | "fetch-error"
  | "offline";

export interface WeatherData {
  current: WeatherCurrent;
  hourly: WeatherHourly[];
  daily: WeatherDaily[];
  fetchedAt: number;
  unit: "C" | "F";
  locationLabel: string;
}

// Combined coords + reverse-geocoded label cache.
// `coordsAt` and `labelAt` are tracked separately so each can expire
// on its own TTL - the label outlives the coords by a long way.
interface CachedPlace {
  lat: number;
  lon: number;
  coordsAt: number;
  label?: string;
  labelAt?: number;
  /** True when these coords came from a city the user picked by hand.
   *  Geolocation must ignore such an entry - otherwise switching back
   *  to "use my location" would keep serving the manual city until the
   *  24h coords TTL ran out. */
  manual?: boolean;
}

interface CachedApi extends WeatherData {
  lat: number;
  lon: number;
}

interface WeatherBlob {
  place?: CachedPlace;
  api?: CachedApi;
}

const readJSON = <T,>(key: string): T | null => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

const writeJSON = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
};

const readBlob = (): WeatherBlob =>
  readJSON<WeatherBlob>(WEATHER_CACHE_KEY) ?? {};

const writeBlob = (next: WeatherBlob) => writeJSON(WEATHER_CACHE_KEY, next);

const readPlace = (): CachedPlace | undefined => readBlob().place;
const writePlace = (place: CachedPlace) => writeBlob({ ...readBlob(), place });

const readApi = (): CachedApi | undefined => readBlob().api;
const writeApi = (api: CachedApi) => writeBlob({ ...readBlob(), api });

// One-time migration: fold prior split-key layouts into the combined
// `ghiblify_weather` blob. Two generations of legacy keys exist:
//   v1: ghiblify_weather_coords + ghiblify_weather_location
//   v2: ghiblify_weather_place  + ghiblify_weather_api
// Cheap, idempotent, no-op once cleaned.
const migrateLegacyCaches = () => {
  try {
    const existing = readBlob();
    let nextPlace: CachedPlace | undefined = existing.place;
    let nextApi: CachedApi | undefined = existing.api;

    if (!nextPlace) {
      const v2Place = readJSON<CachedPlace>("ghiblify_weather_place");
      if (v2Place) {
        nextPlace = v2Place;
      } else {
        const oldCoords = readJSON<{
          lat: number;
          lon: number;
          fetchedAt: number;
        }>("ghiblify_weather_coords");
        const oldLoc = readJSON<{
          lat: number;
          lon: number;
          label: string;
          fetchedAt: number;
        }>("ghiblify_weather_location");
        const lat = oldCoords?.lat ?? oldLoc?.lat;
        const lon = oldCoords?.lon ?? oldLoc?.lon;
        if (lat != null && lon != null) {
          nextPlace = {
            lat,
            lon,
            coordsAt: oldCoords?.fetchedAt ?? Date.now(),
            label: oldLoc?.label,
            labelAt: oldLoc?.fetchedAt,
          };
        }
      }
    }

    if (!nextApi) {
      const v2Api = readJSON<CachedApi>("ghiblify_weather_api");
      if (v2Api) nextApi = v2Api;
    }

    if (nextPlace !== existing.place || nextApi !== existing.api) {
      writeBlob({ place: nextPlace, api: nextApi });
    }
    localStorage.removeItem("ghiblify_weather_coords");
    localStorage.removeItem("ghiblify_weather_location");
    localStorage.removeItem("ghiblify_weather_place");
    localStorage.removeItem("ghiblify_weather_api");
  } catch {
    /* ignore */
  }
};
migrateLegacyCaches();

/**
 * Forget where we are.
 *
 * Called when the user revokes location access: the coords cache has a
 * 24h TTL, so without this the widget would keep serving the last known
 * position long after permission was handed back - which looks exactly
 * like the revoke didn't work.
 */
export const clearWeatherLocation = (): void => {
  writeBlob({});
};

/**
 * The place label the last device-location lookup resolved, if one is
 * still cached and wasn't a hand-picked city. Lets the location dialog
 * answer "where does it think I am?" without triggering a lookup of its
 * own - a modal that fetches on open would ask for a position the user
 * may be about to switch away from.
 */
export const getDeviceLocationLabel = (): string | null => {
  const place = readPlace();
  if (!place || place.manual) return null;
  return place.label ?? null;
};

/**
 * IP-based approximate location - city-level, which is exactly the
 * precision a weather forecast needs.
 *
 * This replaced `navigator.geolocation`: the GPS route required the
 * `geolocation` manifest permission (it can't be optional, and it's
 * the scary "detect your physical location" install warning), while
 * BigDataCloud's keyless client endpoint resolves the caller's IP on
 * a host we already hold for reverse geocoding - no permission, no
 * prompt, no new data exposure (that host already saw the IP on every
 * reverse-geocode call). Bonus: the response carries the city name,
 * so the place label comes free with the coords.
 */
const getGeolocationCoords = (): Promise<{ lat: number; lon: number }> =>
  new Promise((resolve, reject) => {
    const cached = readPlace();
    if (
      cached &&
      !cached.manual &&
      Date.now() - cached.coordsAt < COORDS_TTL_MS
    ) {
      resolve({ lat: cached.lat, lon: cached.lon });
      return;
    }
    fetch("https://api.bigdatacloud.net/data/reverse-geocode-client")
      .then((res) => {
        if (!res.ok) throw new Error(`ip-geolocation ${res.status}`);
        return res.json();
      })
      .then(
        (data: {
          latitude?: number;
          longitude?: number;
          city?: string;
          locality?: string;
        }) => {
          const lat = data.latitude;
          const lon = data.longitude;
          if (typeof lat !== "number" || typeof lon !== "number") {
            reject({ code: "permission-unavailable" as WeatherErrorCode });
            return;
          }
          const label = data.city || data.locality || undefined;
          const next: CachedPlace = {
            lat,
            lon,
            coordsAt: Date.now(),
            label,
            labelAt: label ? Date.now() : undefined,
          };
          writePlace(next);
          resolve({ lat, lon });
        }
      )
      .catch(() => {
        reject({ code: "permission-unavailable" as WeatherErrorCode });
      });
  });

/**
 * Resolve the coordinates to forecast for.
 *
 * A manual place short-circuits everything: its label is already the
 * name the user picked out of the geocoder, so it's written straight
 * into the place cache and no reverse-geocode is needed.
 */
const getCoords = async (
  manual: ManualPlace | null,
  allowDevice: boolean
): Promise<{ lat: number; lon: number }> => {
  if (manual) {
    writePlace({
      lat: manual.lat,
      lon: manual.lon,
      coordsAt: Date.now(),
      label: manual.name,
      labelAt: Date.now(),
      manual: true,
    });
    return { lat: manual.lat, lon: manual.lon };
  }
  // The user can switch device location off entirely (Settings →
  // Permissions). Chrome's `geolocation` permission can't be revoked at
  // runtime - it's install-time only - so this app-level flag is what
  // actually stops the call, and reporting it as denied gives the
  // widget something actionable to render.
  if (!allowDevice) {
    throw { code: "permission-denied" as WeatherErrorCode };
  }
  return getGeolocationCoords();
};

// Reverse geocode coords → human-readable city/region label.
// Uses BigDataCloud's free, no-key reverse-geocode-client endpoint.
// Falls back to coord string if the API call fails. The label lives
// inside the `place` slot of the combined weather blob.
const fetchLocationLabel = async (
  lat: number,
  lon: number
): Promise<string> => {
  const cached = readPlace();
  if (
    cached &&
    cached.label &&
    cached.labelAt &&
    Math.abs(cached.lat - lat) < 0.05 &&
    Math.abs(cached.lon - lon) < 0.05 &&
    Date.now() - cached.labelAt < LOCATION_TTL_MS
  ) {
    return cached.label;
  }
  try {
    const url = new URL(
      "https://api.bigdatacloud.net/data/reverse-geocode-client"
    );
    url.searchParams.set("latitude", lat.toFixed(4));
    url.searchParams.set("longitude", lon.toFixed(4));
    url.searchParams.set("localityLanguage", "en");
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const label =
      json.city ||
      json.locality ||
      json.principalSubdivision ||
      json.countryName ||
      `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
    // Merge into the existing place entry rather than overwriting -
    // keeps the most recent coords + their `coordsAt` intact.
    writePlace({
      lat,
      lon,
      coordsAt: cached?.coordsAt ?? Date.now(),
      label,
      labelAt: Date.now(),
      manual: cached?.manual,
    });
    return label;
  } catch {
    return `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
  }
};

const fetchOpenMeteo = async (
  lat: number,
  lon: number,
  unit: "C" | "F"
): Promise<WeatherData> => {
  const tempUnit = unit === "F" ? "fahrenheit" : "celsius";
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", lat.toFixed(4));
  url.searchParams.set("longitude", lon.toFixed(4));
  url.searchParams.set(
    "current",
    "temperature_2m,apparent_temperature,weather_code,is_day"
  );
  url.searchParams.set("hourly", "temperature_2m,weather_code");
  url.searchParams.set(
    "daily",
    "temperature_2m_max,temperature_2m_min,weather_code"
  );
  url.searchParams.set("temperature_unit", tempUnit);
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("forecast_days", "7");

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
  const json = await res.json();

  const current: WeatherCurrent = {
    temperature: Math.round(json.current.temperature_2m),
    apparent: Math.round(json.current.apparent_temperature),
    weatherCode: json.current.weather_code,
    isDay: json.current.is_day === 1,
  };

  // Hourly: trim to the next 6 hours starting from the current hour.
  const nowIso = json.current.time as string;
  const hourlyTimes: string[] = json.hourly.time;
  const hourlyTemps: number[] = json.hourly.temperature_2m;
  const hourlyCodes: number[] = json.hourly.weather_code;
  const startIdx = Math.max(
    0,
    hourlyTimes.findIndex((t) => t >= nowIso)
  );
  const hourly: WeatherHourly[] = [];
  for (let i = startIdx; i < Math.min(hourlyTimes.length, startIdx + 6); i++) {
    hourly.push({
      time: hourlyTimes[i],
      temperature: Math.round(hourlyTemps[i]),
      weatherCode: hourlyCodes[i],
    });
  }

  const daily: WeatherDaily[] = json.daily.time.map((t: string, i: number) => ({
    time: t,
    high: Math.round(json.daily.temperature_2m_max[i]),
    low: Math.round(json.daily.temperature_2m_min[i]),
    weatherCode: json.daily.weather_code[i],
  }));

  const locationLabel = await fetchLocationLabel(lat, lon);

  return {
    current,
    hourly,
    daily,
    fetchedAt: Date.now(),
    unit,
    locationLabel,
  };
};

/**
 * @param unit        °C / °F - refetched rather than converted client-side.
 * @param manual      A user-picked city, or null to use device location.
 * @param allowDevice Whether device location may be used at all.
 */
export const useWeather = (
  unit: "C" | "F",
  manual: ManualPlace | null = null,
  allowDevice = true
) => {
  const [data, setData] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<WeatherErrorCode | null>(null);
  // Bumped by refresh() to re-run the effect past the cache check.
  const [nonce, setNonce] = useState(0);
  const online = useOnline();

  /** Drop the cached response and refetch now. The place cache is left
   *  alone - the point is fresh conditions, not a fresh geolocation
   *  prompt. */
  const refresh = useCallback(() => {
    const blob = readBlob();
    writeBlob({ ...blob, api: undefined });
    setNonce((n) => n + 1);
  }, []);

  // Objects are re-created every render, so depend on the primitive
  // fields rather than on `manual` itself - otherwise the effect would
  // refetch on every parent render.
  const manualKey = manual ? `${manual.lat},${manual.lon},${manual.name}` : "";

  useEffect(() => {
    let cancelled = false;
    setError(null);

    // Offline short-circuit - Open-Meteo + BigDataCloud are both
    // remote, so without network there's no useful weather to show.
    // Surface "offline" so the widget can render N/A instead of a
    // generic fetch-error message.
    if (!online) {
      setData(null);
      setError("offline");
      setLoading(false);
      return;
    }

    // The cache is only usable if it was fetched for the place we're
    // about to ask about. Without the coordinate check, switching cities
    // would show the previous city's numbers for up to 10 minutes.
    const cachedApi = readApi();
    const cacheMatchesPlace =
      !manual ||
      (!!cachedApi &&
        Math.abs(cachedApi.lat - manual.lat) < 0.01 &&
        Math.abs(cachedApi.lon - manual.lon) < 0.01);
    const usable =
      cachedApi && cachedApi.unit === unit && cacheMatchesPlace
        ? cachedApi
        : undefined;
    const age = usable ? Date.now() - usable.fetchedAt : Infinity;
    if (usable && age < API_TTL_MS) {
      setData(usable);
      setLoading(false);
      return;
    }

    // An older reading for the same place stays on screen while the fresh
    // one loads, rather than the skeleton - the first tab after a short
    // break would otherwise wait on Open-Meteo.
    const showingOlder = !!usable && age < SHOW_WHILE_REFRESHING_MS;
    if (showingOlder) {
      setData(usable);
      setLoading(false);
    } else {
      setLoading(true);
    }
    (async () => {
      try {
        const { lat, lon } = await getCoords(manual, allowDevice);
        if (cancelled) return;
        const fresh = await fetchOpenMeteo(lat, lon, unit);
        if (cancelled) return;
        writeApi({ ...fresh, lat, lon });
        setData(fresh);
        setLoading(false);
      } catch (err: unknown) {
        if (cancelled) return;
        // A failed refresh leaves the older reading up; the next tab retries.
        if (showingOlder) return;
        const code =
          err && typeof err === "object" && "code" in err
            ? (err as { code: WeatherErrorCode }).code
            : ("fetch-error" as WeatherErrorCode);
        setError(code);
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // `manual` is read inside but deliberately not a dep - it's a fresh
    // object every render. `manualKey` carries its identity instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit, online, manualKey, nonce, allowDevice]);

  return { data, loading, error, refresh, isManual: !!manual };
};
