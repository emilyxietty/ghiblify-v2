import { useEffect, useState } from "react";
import { getLocale, useT } from "./i18n";

export interface FilmText {
  title?: string;
  screentime?: string;
  /** Same order as the film's quotes in movie_metadata.json. */
  quotes?: string[];
}

/** Keyed like movie_metadata.json. */
export type FilmTexts = Record<string, FilmText | undefined>;

// English lives in movie_metadata.json, which every reader falls back to.
const ENGLISH: FilmTexts = {};

const loads = new Map<string, Promise<FilmTexts>>();

const loadFilmTexts = (locale: string): Promise<FilmTexts> => {
  if (locale === "en") return Promise.resolve(ENGLISH);
  const existing = loads.get(locale);
  if (existing) return existing;
  const load = fetch(chrome.runtime.getURL(`film_text/${locale}.json`))
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json() as Promise<FilmTexts>;
    })
    .catch((err) => {
      loads.delete(locale);
      console.warn(`[i18n] Failed to load film text for "${locale}":`, err);
      return ENGLISH;
    });
  loads.set(locale, load);
  return load;
};

/** Film titles, running times and quotes in the current language. Null until
 *  the first load; a language switch keeps the old text until the new one is
 *  in, so nothing flashes English on the way. */
export const useFilmTexts = (): FilmTexts | null => {
  useT();
  const locale = getLocale();
  const [texts, setTexts] = useState<FilmTexts | null>(
    locale === "en" ? ENGLISH : null,
  );
  useEffect(() => {
    let current = true;
    void loadFilmTexts(locale).then((next) => {
      if (current) setTexts(next);
    });
    return () => {
      current = false;
    };
  }, [locale]);
  return texts;
};
