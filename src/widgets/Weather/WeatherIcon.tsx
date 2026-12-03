import React, { useState } from "react";
import { codeToIconName, iconUrl } from "./weatherIcons";

interface WeatherIconProps {
  code: number;
  isDay: boolean;
  iconStyle: "animated" | "still";
  className?: string;
  size?: number;
}

/** The still file takes over under reduced motion from out here, in the
 *  page: SMIL inside an <img> never sees that setting. `contents` on the
 *  wrapper and `hidden` on the <source> (which browsers lay out as an
 *  empty box) leave the <img> as the only flex / grid item. */
const WeatherIcon: React.FC<WeatherIconProps> = ({
  code,
  isDay,
  iconStyle,
  className,
  size,
}) => {
  const name = codeToIconName(code, isDay);
  // A cached icon has already played and stays at rest. Switching
  // animation back on asks for a fresh copy, so the switch shows.
  const [last, setLast] = useState({ iconStyle, switches: 0 });
  if (last.iconStyle !== iconStyle) {
    setLast({ iconStyle, switches: last.switches + 1 });
  }
  const replay =
    iconStyle === "animated" && last.switches ? `?play=${last.switches}` : "";
  return (
    <picture style={{ display: "contents" }}>
      {iconStyle === "animated" && (
        <source
          hidden
          media="(prefers-reduced-motion: reduce)"
          srcSet={iconUrl(name, "still")}
        />
      )}
      <img
        src={iconUrl(name, iconStyle) + replay}
        alt=""
        aria-hidden="true"
        draggable={false}
        className={className}
        style={size ? { width: size, height: size } : undefined}
      />
    </picture>
  );
};

export default WeatherIcon;
