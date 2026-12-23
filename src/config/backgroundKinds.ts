import { livingIdOf } from "./livingBackgrounds";

export const BACKGROUND_KINDS = ["still", "animated", "interactive"] as const;

export type BackgroundKind = (typeof BACKGROUND_KINDS)[number];

/** `animated` is whether background.json lists the image under `animated`,
 *  which holds the interactive ones too. */
export const backgroundKind = (
  url: string,
  animated: boolean,
): BackgroundKind =>
  livingIdOf(url) ? "interactive" : animated ? "animated" : "still";

/** Switch one kind on or off. The last one on stays on: with none there
 *  would be nothing to show. */
export const toggleKind = (
  shown: readonly BackgroundKind[],
  kind: BackgroundKind,
): BackgroundKind[] => {
  const next = BACKGROUND_KINDS.filter(
    (k) => shown.includes(k) !== (k === kind),
  );
  return next.length ? next : [...shown];
};
