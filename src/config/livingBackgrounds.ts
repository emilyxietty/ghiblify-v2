// Stills that move by themselves and react to the cursor. The library lists
// them by their ghibli.jp address like any other image, but WebGL may not read
// pixels from that host, so each also ships in public/assets/backgrounds. The
// recipes are in layout/Background/living/scenes.ts, loaded only when needed.
export const LIVING_IDS = [
  "chihiro043",
  "ponyo005",
  "chihiro015",
  "chihiro014",
  "totoro030",
  "totoro044",
  "ponyo016",
  "ponyo042",
  "chihiro016",
] as const;

export type LivingId = (typeof LIVING_IDS)[number];

export const livingIdOf = (url: string): LivingId | null => {
  const name = /(?:ghibli\.jp\/gallery|assets\/backgrounds)\/(\w+)\.jpg(?:[?#]|$)/.exec(
    url,
  )?.[1];
  return LIVING_IDS.find((id) => id === name) ?? null;
};
