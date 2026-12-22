#!/usr/bin/env node
// Checks that every public/film_text/<locale>.json covers the same films,
// running times and quotes as public/movie_metadata.json.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (...path) =>
  JSON.parse(readFileSync(join(root, ...path), "utf8"));

const problems = [];
const minutes = (text) => text.replace(/\D/g, "");
const isBlank = (text) => typeof text !== "string" || !text.trim();

const english = readJson("public", "movie_metadata.json");
for (const [film, { title }] of Object.entries(english)) {
  // useBackground hands out the English title and useInfoConfig looks it up.
  if (title.toLowerCase() !== film) problems.push(`en: "${film}" key != title`);
}

const locales = readdirSync(join(root, "src/i18n/locales"))
  .map((file) => file.replace(".json", ""))
  .filter((locale) => locale !== "en");

for (const locale of locales) {
  let texts;
  try {
    texts = readJson("public", "film_text", `${locale}.json`);
  } catch (err) {
    problems.push(`${locale}: ${err.message}`);
    continue;
  }
  for (const film of Object.keys(texts)) {
    if (!english[film]) problems.push(`${locale}: unknown film "${film}"`);
  }
  for (const [film, source] of Object.entries(english)) {
    const text = texts[film];
    if (!text) {
      problems.push(`${locale}: missing "${film}"`);
      continue;
    }
    if (isBlank(text.title)) problems.push(`${locale}: "${film}" has no title`);
    if (minutes(text.screentime ?? "") !== minutes(source.screentime)) {
      problems.push(`${locale}: "${film}" running time differs`);
    }
    if (text.quotes?.length !== source.quotes.length) {
      problems.push(
        `${locale}: "${film}" has ${text.quotes?.length ?? 0} quotes, not ${source.quotes.length}`,
      );
    }
    text.quotes?.forEach((quote, i) => {
      if (isBlank(quote) || !/\S - \S/.test(quote)) {
        problems.push(`${locale}: "${film}" quote ${i} is blank or has no speaker`);
      }
    });
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
const quotes = Object.values(english).flatMap((film) => film.quotes).length;
console.log(
  `${locales.length} locales match: ${Object.keys(english).length} films, ${quotes} quotes each`,
);
