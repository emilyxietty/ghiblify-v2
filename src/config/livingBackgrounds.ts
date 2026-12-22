// Stills that move by themselves and react to the cursor. WebGL has to read
// their pixels, which ghibli.jp does not allow, so they are served from
// emilyxietty.github.io/ghiblify/backgrounds, named by their ghibli.jp id. The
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
  const name = /\/backgrounds\/(?:[\w-]+\/)?(\w+)\.jpg(?:[?#]|$)/.exec(
    url,
  )?.[1];
  return LIVING_IDS.find((id) => id === name) ?? null;
};
