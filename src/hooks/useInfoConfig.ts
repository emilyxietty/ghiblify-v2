import { useEffect, useState } from "react";
import { useFilmTexts } from "../i18n/filmText";

interface MovieMetadata {
  title: string;
  titlejp: string;
  year: string;
  screentime: string;
  quotes: string[];
}

interface MovieMetadataData {
  [key: string]: MovieMetadata;
}

interface FilmPick {
  key: string;
  metadata: MovieMetadata;
  /** An index, not the text, so a language switch keeps the same quote. */
  quoteIndex: number;
}

/** `filmTitle` is the English title, which doubles as the lookup key. */
export const useInfoConfig = (filmTitle?: string) => {
  const [film, setFilm] = useState<FilmPick | null>(null);
  const filmTexts = useFilmTexts();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!filmTitle) {
      setLoading(false);
      return;
    }

    const loadMovieData = async () => {
      try {
        // Fetch movie metadata from local file
        const metadataResponse = await fetch(
          chrome.runtime.getURL("movie_metadata.json")
        );

        if (!metadataResponse.ok) {
          throw new Error(`HTTP error! status: ${metadataResponse.status}`);
        }

        const metadataData: MovieMetadataData = await metadataResponse.json();

        // Find the film by title (case-insensitive)
        const filmKey = Object.keys(metadataData).find(
          (key) => key.toLowerCase() === filmTitle.toLowerCase()
        );

        if (filmKey) {
          const metadata = metadataData[filmKey];
          setFilm({
            key: filmKey,
            metadata,
            quoteIndex: Math.floor(Math.random() * metadata.quotes.length),
          });
        } else {
          console.warn(`No metadata found for film: ${filmTitle}`);
          setFilm(null);
        }

        setLoading(false);
      } catch (error) {
        console.error("Error loading movie data:", error);
        setLoading(false);
      }
    };

    loadMovieData();
  }, [filmTitle]);

  const metadata = film?.metadata;
  const text = film ? filmTexts?.[film.key] : undefined;
  const quoteIndex = film?.quoteIndex ?? 0;

  return {
    titlejp: metadata?.titlejp || "",
    title: text?.title || metadata?.title || "",
    year: metadata?.year || "",
    screentime: text?.screentime || metadata?.screentime || "",
    quote: text?.quotes?.[quoteIndex] || metadata?.quotes[quoteIndex] || "",
    loading: loading || !filmTexts,
  };
};
