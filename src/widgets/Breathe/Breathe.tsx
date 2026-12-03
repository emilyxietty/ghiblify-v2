import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  CloseIcon,
  InfoOutlinedIcon,
  MusicOffIcon,
  PauseCircleIcon,
  PlayCircleFilledWhiteIcon,
} from "../../components/ui/Icons/Icons";
import {
  BREATHE_MINUTES,
  BREATHE_MODES,
  BREATHE_SOUNDS,
  isBreatheMode,
  type BreatheMinutes,
  type BreatheMode,
  type BreatheSound,
} from "../../config/widgetConfig";
import { useWidgetSettings } from "../../hooks/useWidgetSettings";
import { useT } from "../../i18n/i18n";
import { playBreatheSound } from "../../utils/breatheSound";
import {
  isHighlightTextColor,
  resolveForeground,
} from "../../utils/textHighlight";
import { useScaledPx } from "../../utils/viewportScale";
import { CicadaIcon, KodamaIcon, PaperCharm, RadishSpirit } from "./BreatheArt";
import {
  BREATHE_PATTERNS,
  cycleSeconds,
  fullness,
  momentAt,
  sessionSeconds,
  wavePath,
  type BreathePhase,
} from "./breathePattern";
import "./Breathe.css";

type Status = "idle" | "running" | "paused" | "done";

/** Seconds of wave on screen, half either side of the charm. */
const WINDOW_SECONDS = 12;

const SOUND_ICONS: Record<BreatheSound, React.ReactNode> = {
  forest: <KodamaIcon />,
  cicada: <CicadaIcon />,
  none: <MusicOffIcon />,
};

const formatTime = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** The wave, one cycle plus a screenful, gold while breathing in and
 *  lavender while breathing out. Breathe.tsx slides it under the charm. */
const Wave = React.memo<{
  mode: BreatheMode;
  svgRef: React.Ref<SVGSVGElement>;
}>(({ mode, svgRef }) => {
  const half = WINDOW_SECONDS / 2;
  const cycle = cycleSeconds(mode);
  const gradientId = React.useId();
  const stops = useMemo(() => {
    let at = 0;
    return BREATHE_PATTERNS[mode].flatMap(({ phase, seconds }) => {
      const from = at;
      at += seconds;
      return [0.25, 0.75].map((part) => ({
        phase,
        offset: (from + seconds * part) / cycle,
      }));
    });
  }, [mode, cycle]);
  return (
    <svg
      ref={svgRef}
      className="breathe-wave"
      viewBox={`${-half} 0 ${cycle + WINDOW_SECONDS} 1`}
      preserveAspectRatio="none"
      style={{ width: `${((cycle + WINDOW_SECONDS) / WINDOW_SECONDS) * 100}%` }}
      aria-hidden="true"
    >
      <linearGradient
        id={gradientId}
        gradientUnits="userSpaceOnUse"
        x1="0"
        x2={cycle}
        y1="0"
        y2="0"
        spreadMethod="repeat"
      >
        {stops.map(({ phase, offset }) => (
          <stop
            key={offset}
            offset={offset}
            className={`breathe-stop-${phase}`}
          />
        ))}
      </linearGradient>
      <path
        d={wavePath(mode, -half, cycle + half)}
        stroke={`url(#${gradientId})`}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
});
Wave.displayName = "Wave";

export const Breathe: React.FC = () => {
  const t = useT();
  const { settings, updateSettings } = useWidgetSettings("breathe");
  const mode: BreatheMode = isBreatheMode(settings.mode)
    ? settings.mode
    : "flow";
  const minutes: BreatheMinutes = settings.minutes === 6 ? 6 : 3;
  const sound: BreatheSound = BREATHE_SOUNDS.includes(settings.sound)
    ? settings.sound
    : "none";
  const total = sessionSeconds(mode, minutes);
  const width = useScaledPx(settings.width);
  const height = useScaledPx(settings.height);

  const [status, setStatus] = useState<Status>("idle");
  const [showInfo, setShowInfo] = useState(false);
  const [phase, setPhase] = useState<BreathePhase>("in");
  const [phaseLeft, setPhaseLeft] = useState(0);
  const [sessionLeft, setSessionLeft] = useState(total);

  /** Seconds into the session. */
  const elapsedRef = useRef(0);
  const waveRef = useRef<SVGSVGElement>(null);
  const riderRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const leftArmRef = useRef<SVGGElement>(null);
  const rightArmRef = useRef<SVGGElement>(null);
  const bellyRef = useRef<SVGGElement>(null);

  // Written straight to the elements: this runs every frame.
  const paint = useCallback(
    (time: number) => {
      const moment = momentAt(mode, time);
      const full = fullness(moment);
      const cycle = cycleSeconds(mode);
      const set = (
        ref: React.RefObject<HTMLElement | SVGElement | null>,
        transform: string,
      ) => {
        if (ref.current) ref.current.style.transform = transform;
      };
      set(
        waveRef,
        `translateX(${(-(time % cycle) / (cycle + WINDOW_SECONDS)) * 100}%)`,
      );
      set(riderRef, `translateY(${(1 - full) * 100}%)`);
      const lean =
        moment.phase === "hold"
          ? 0
          : Math.sin(Math.PI * moment.progress) *
            (moment.phase === "in" ? -9 : 9);
      set(tiltRef, `rotate(${lean + Math.sin(time * 1.3) * 2.5}deg)`);
      set(leftArmRef, `rotate(${full * 106}deg)`);
      set(rightArmRef, `rotate(${full * -106}deg)`);
      set(bellyRef, `scale(${1 + full * 0.045}, ${1 + full * 0.015})`);
      setPhase(moment.phase);
      setPhaseLeft(Math.ceil(moment.left));
      setSessionLeft(Math.ceil(total - time));
    },
    [mode, total],
  );

  const finish = useCallback(() => {
    elapsedRef.current = 0;
    setStatus("done");
  }, []);

  // At rest, whenever the pattern changes, and when the scene comes back
  // from behind the instructions.
  useLayoutEffect(() => {
    if (status !== "running") paint(elapsedRef.current);
  }, [status, paint, showInfo]);

  useEffect(() => {
    if (status !== "running") return;
    const startedAt = performance.now() - elapsedRef.current * 1000;
    let frame = 0;
    const step = () => {
      const time = (performance.now() - startedAt) / 1000;
      if (time >= total) return finish();
      elapsedRef.current = time;
      paint(time);
      frame = requestAnimationFrame(step);
    };
    step();
    // Frames stop in a hidden tab; the session still ends on time there.
    const end = window.setTimeout(finish, (total - elapsedRef.current) * 1000);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(end);
    };
  }, [status, total, paint, finish]);

  const running = status === "running";
  useEffect(() => {
    playBreatheSound(running ? sound : "none");
  }, [running, sound]);
  useEffect(() => () => playBreatheSound("none"), []);

  const pause = () => {
    // Pick up again at the start of this breath, not halfway through.
    elapsedRef.current = momentAt(mode, elapsedRef.current).breathStart;
    setStatus("paused");
  };

  // Pomodoro's focus mode hides this widget, controls and all.
  useEffect(() => {
    if (!running) return;
    const onFocus = (e: Event) => {
      if ((e as CustomEvent<boolean>).detail === true) pause();
    };
    window.addEventListener("ghiblify:pomodoro:focus", onFocus);
    return () => window.removeEventListener("ghiblify:pomodoro:focus", onFocus);
  }, [running, mode]);

  const toggleInfo = () => {
    if (running) pause();
    setShowInfo((open) => !open);
  };

  /** A new pattern or length starts its session over, still running if
   *  it was. */
  const restartWith = (patch: Partial<typeof settings>) => {
    elapsedRef.current = 0;
    if (!running) setStatus("idle");
    updateSettings(patch);
  };

  const ink =
    typeof settings.surfaceColor === "string"
      ? resolveForeground(
          settings.surfaceColor,
          isHighlightTextColor(settings.textColor)
            ? settings.textColor
            : "auto",
        )
      : settings.textColor === "light"
        ? "#f7f3ea"
        : settings.textColor === "dark"
          ? "#1f2420"
          : null;

  const label =
    status === "idle"
      ? t("breathe.ready")
      : status === "paused"
        ? t("breathe.paused")
        : status === "done"
          ? t("breathe.done")
          : t(`breathe.phase.${phase}`);

  return (
    <div
      className={`breathe-widget widget-header${running ? " is-running" : ""}${
        typeof settings.surfaceColor === "string" ? " custom-card" : ""
      }`}
      style={
        {
          width: `${width}px`,
          height: `${height}px`,
          ...(typeof settings.surfaceColor === "string"
            ? { "--breathe-card": settings.surfaceColor }
            : {}),
          ...(ink ? { "--light": ink } : {}),
        } as React.CSSProperties
      }
    >
      <div className="breathe-inner">
        <div className="breathe-header">
          <div
            className="breathe-modes"
            role="group"
            aria-label={t("breathe.modeAria")}
          >
            {BREATHE_MODES.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={mode === key}
                onClick={() => restartWith({ mode: key })}
              >
                {t(`breathe.mode.${key}`)}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="breathe-info-btn"
            aria-expanded={showInfo}
            aria-label={showInfo ? t("breathe.infoClose") : t("breathe.info")}
            onClick={toggleInfo}
          >
            {showInfo ? <CloseIcon /> : <InfoOutlinedIcon />}
          </button>
        </div>

        {showInfo ? (
          <div className="breathe-info">
            <p>{t("breathe.help.posture")}</p>
            <p>{t(`breathe.help.${mode}`)}</p>
            <p>
              {t(`breathe.help.${mode === "reset" ? "followReset" : "follow"}`)}
            </p>
            <p>{t("breathe.help.ease")}</p>
          </div>
        ) : (
          <>
            <div className="breathe-body">
              <button
                type="button"
                className="breathe-tile breathe-play"
                aria-label={running ? t("breathe.pause") : t("breathe.play")}
                onClick={running ? pause : () => setStatus("running")}
              >
                {running ? <PauseCircleIcon /> : <PlayCircleFilledWhiteIcon />}
              </button>
              <div className="breathe-scene">
                <div className="breathe-track">
                  <div className="breathe-horizon">
                    <Wave mode={mode} svgRef={waveRef} />
                  </div>
                  <div ref={riderRef} className="breathe-rider">
                    <div ref={tiltRef} className="breathe-tilt">
                      {mode !== "reset" && <PaperCharm />}
                    </div>
                  </div>
                </div>
                {mode === "reset" && (
                  <RadishSpirit
                    leftArm={leftArmRef}
                    rightArm={rightArmRef}
                    belly={bellyRef}
                    holding={running && phase === "hold"}
                  />
                )}
              </div>
              <div
                className="breathe-sounds"
                role="group"
                aria-label={t("breathe.soundAria")}
              >
                {BREATHE_SOUNDS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    className="breathe-tile"
                    aria-pressed={sound === key}
                    aria-label={t(`breathe.sound.${key}`)}
                    data-tooltip={t(`breathe.sound.${key}`)}
                    onClick={() => updateSettings({ sound: key })}
                  >
                    {SOUND_ICONS[key]}
                  </button>
                ))}
              </div>
            </div>
            <div className="breathe-label">
              <span role="status">{label}</span>
              {running && <span aria-hidden="true"> {phaseLeft}</span>}
            </div>
            <div
              className="breathe-lengths"
              role="group"
              aria-label={t("breathe.lengthAria")}
            >
              {BREATHE_MINUTES.map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={minutes === key}
                  aria-label={t("breathe.minutes", { count: key })}
                  onClick={() => restartWith({ minutes: key })}
                >
                  {minutes === key && (running || status === "paused")
                    ? formatTime(sessionLeft)
                    : t("breathe.minutes", { count: key })}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
