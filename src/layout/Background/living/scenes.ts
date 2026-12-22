import type { LivingId } from "../../../config/livingBackgrounds";

// What is alive in each still, in the still's own pixels.
export const WIDTH = 1920;
export const HEIGHT = 1038;

export type Point = [number, number];
export type Colour = [number, number, number];

export interface Shape {
  points: Point[];
  strength?: number;
}

export interface Eye {
  /** A point on the pupil. Everything else is measured from the still. */
  at: Point;
  /** The pupil's radii, when it is not a plain dot. */
  pupil?: [number, number];
  /** The eye's own edge, when its outline is too faint to stop at (an
   *  ellipse) or its lids cover part of the iris (a trace). */
  opening?: { centre: Point; radii: [number, number] } | { trace: Point[] };
}

export interface Paint {
  crest: Colour;
  trough: Colour;
  /** Inked waves: flat colour with an outline this thick, as in Ponyo. */
  ink?: Colour;
  line?: number;
  /** Painted waves: soft washes from `crest` to `tint`, as in Spirited Away.
   *  `rim` thins them in the middle. */
  tint?: Colour;
  rim?: number;
}

export interface Scene {
  /** Where the water plane meets the sky, and how steeply it is seen. */
  horizon?: number;
  tilt?: { near: number; squash: number };
  /** How big the waves are. */
  swell?: number;
  /** How strongly brush marks show on still water. */
  idle?: number;
  steam?: number;
  paint?: Paint;
  water?: Shape[];
  waterKeep?: Point[][];
  /** Bobs on the water, lifted by the waves passing under `rides`. */
  float?: Shape[];
  floatMove?: number;
  rides?: Point;
  eyes?: Eye[];
}

export const SCENES: Record<LivingId, Scene> = {
  // Sea railway
  chihiro043: {
    horizon: 790,
    swell: 1.6,
    idle: 0.4,
    paint: { crest: [1, 0.8, 0.8], tint: [0.8, 0.79, 1], trough: [0.5, 0.47, 0.72], rim: 0.35 },
    water: [
      { points: [[-20, 794], [1940, 794], [1940, 1074], [-20, 1074]] },
    ],
    waterKeep: [[[288, 690], [1578, 690], [1578, 808], [288, 808]]],
  },
  // Bubble
  ponyo005: {
    horizon: 610,
    swell: 2.4,
    idle: 0.5,
    floatMove: 5,
    rides: [660, 785],
    paint: { crest: [0.62, 0.82, 0.92], trough: [0.06, 0.35, 0.51], ink: [0.14, 0.12, 0.12], line: 1.6 },
    water: [
      { points: [[-20, 624], [318, 632], [335, 704], [985, 704], [1003, 652], [1160, 660], [1540, 690], [1940, 708], [1940, 1060], [-20, 1060]] },
    ],
    float: [{ points: [[322, 690], [345, 610], [420, 530], [540, 480], [660, 464], [780, 478], [900, 535], [975, 610], [998, 690]] }],
  },
  // Bathhouse
  chihiro015: {
    tilt: { near: 3, squash: 0.6 },
    swell: 1,
    steam: 1,
    paint: { crest: [0.76, 0.93, 0.87], tint: [0.9, 0.96, 0.8], trough: [0.36, 0.55, 0.5] },
    water: [
      { points: [[1205, 288], [1250, 288], [1310, 304], [1345, 327], [1385, 337], [1430, 360], [1453, 387], [1470, 412], [1482, 437], [1488, 475], [1480, 498], [1462, 518], [1438, 537], [1412, 552], [1406, 543], [1387, 545], [1382, 520], [1364, 500], [1372, 480], [1355, 463], [1312, 450], [1292, 425], [1268, 408], [1287, 392], [1286, 373], [1255, 355], [1230, 342]] },
      { points: [[1682, 690], [1687, 658], [1700, 668], [1750, 678], [1790, 708], [1813, 722], [1826, 745], [1821, 768], [1803, 786], [1768, 802], [1753, 825], [1749, 850], [1764, 877], [1773, 920], [1770, 960], [1750, 1000], [1748, 1060], [1240, 1060], [1235, 1023], [1312, 1008], [1348, 988], [1388, 958], [1452, 945], [1502, 925], [1547, 898], [1573, 872], [1593, 847], [1613, 817], [1618, 802], [1635, 788], [1643, 768], [1673, 744], [1683, 725]], strength: 0.6 },
    ],
    eyes: [
      { at: [402, 223] },
      { at: [549, 190] },
      { at: [712, 414] },
      { at: [898, 457] },
      { at: [594, 412] },
      { at: [1218, 377] },
      { at: [1222, 524] },
      { at: [940, 613] },
      { at: [1187, 612] },
      { at: [1008, 70] },
      { at: [1155, 88] },
      { at: [1360, 161] },
      { at: [1503, 146] },
      { at: [1732, 295] },
      { at: [1885, 274] },
      { at: [262, 917] },
      { at: [467, 928] },
      { at: [974, 1022] },
    ],
  },
  // Soot sprites
  chihiro014: {
    eyes: [
      { at: [254, 187] },
      { at: [296, 194] },
      { at: [825, 62] },
      { at: [879, 57] },
      { at: [762, 170] },
      { at: [749, 209] },
      { at: [1164, 173] },
      { at: [1209, 164] },
      { at: [1387, 120] },
      { at: [1406, 162] },
      { at: [1050, 265] },
      { at: [1084, 240] },
      { at: [1176, 341] },
      { at: [1228, 325] },
      { at: [337, 358] },
      { at: [349, 383] },
      { at: [295, 545] },
      { at: [351, 521] },
      { at: [554, 572] },
      { at: [596, 555] },
      { at: [915, 631] },
      { at: [909, 674] },
      { at: [1213, 557] },
      { at: [1267, 564] },
      { at: [549, 841] },
      { at: [606, 843] },
      { at: [1075, 876] },
      { at: [1128, 862] },
      { at: [1316, 856] },
      { at: [1369, 847] },
      { at: [1461, 912] },
      { at: [1521, 918] },
      { at: [1694, 773] },
      { at: [1697, 807] },
    ],
  },
  // Totoro
  totoro030: {
    eyes: [
      { at: [549, 323], pupil: [36, 39] },
      { at: [1270, 265], pupil: [43, 37] },
    ],
  },
  // Catbus
  totoro044: {
    eyes: [
      { at: [440.5, 596.2], pupil: [5.5, 29.2], opening: { centre: [418, 585], radii: [47, 48] } },
      { at: [672, 532.5], pupil: [5.5, 30], opening: { centre: [660, 518], radii: [38, 54] } },
      { at: [984, 363] },
      { at: [1093, 368] },
    ],
  },
  // Ponyo in the bucket
  ponyo016: {
    tilt: { near: 3, squash: 0.8 },
    swell: 2,
    paint: { crest: [0.62, 0.84, 0.76], trough: [0.3, 0.57, 0.51], ink: [0.17, 0.14, 0.12], line: 1.6 },
    water: [
      { points: [[250, 700], [262, 590], [330, 450], [450, 350], [620, 275], [790, 238], [760, 330], [730, 400], [728, 480], [735, 505], [655, 540], [643, 610], [552, 680], [548, 712], [662, 726], [685, 805], [755, 875], [850, 906], [980, 925], [1085, 905], [1155, 825], [1180, 718], [1310, 718], [1364, 702], [1348, 650], [1295, 600], [1190, 540], [1192, 400], [1178, 330], [1135, 290], [1130, 252], [1260, 275], [1420, 350], [1530, 460], [1588, 590], [1600, 720], [1585, 840], [1535, 945], [1420, 1045], [450, 1045], [330, 945], [262, 850]] },
    ],
    eyes: [
      { at: [805, 466], pupil: [17, 18] },
      { at: [1119, 463], pupil: [17, 18] },
    ],
  },
  // Ponyo up close
  ponyo042: {
    eyes: [
      { at: [313, 415], pupil: [57, 57] },
      { at: [1586, 410], pupil: [57, 57] },
    ],
  },
  // Yubaba
  chihiro016: {
    eyes: [
      { at: [738, 521], pupil: [32, 26], opening: { trace: [[623, 539], [650, 520], [675, 506], [700, 497], [725, 494], [750, 497], [765, 505], [790, 518], [815, 533], [830, 545], [830, 552], [815, 558], [790, 556], [760, 552], [725, 549], [690, 548], [650, 551], [635, 552]] } },
      { at: [1173.5, 521.5], pupil: [30, 25], opening: { trace: [[1076, 552], [1078, 545], [1090, 533], [1110, 520], [1130, 509], [1150, 502], [1170, 498], [1190, 498], [1215, 501], [1245, 509], [1262, 520], [1278, 533], [1272, 539], [1250, 543], [1215, 544], [1190, 544], [1165, 546], [1140, 553], [1110, 559], [1085, 558]] } },
    ],
  },
};
