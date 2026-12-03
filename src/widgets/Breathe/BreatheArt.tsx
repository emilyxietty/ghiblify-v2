import React from "react";

/** The paper charm that rides the wave: a flat cut-paper doll, with a
 *  second tone for the sides turned from the light. */
export const PaperCharm: React.FC = () => (
  <svg className="breathe-charm" viewBox="0 0 96 96" aria-hidden="true">
    <path d="M4 64 78 13 85 23 11 74Z" fill="#e3d8c0" />
    <path d="M4 64 45 35.8 52 45.8 11 74 9 69Z" fill="#f4ebd8" />
    <path d="M36 42C32 54 32 68 37 80 43 70 46 59 45 48Z" fill="#d6cab0" />
    <path d="M38 40C55 50 64 69 60 94 47 80 37 62 36 45Z" fill="#fbf5e7" />
    <circle cx="36" cy="32" r="11" fill="#fbf5e7" />
    <path d="M36 21a11 11 0 0 1 0 22 14 14 0 0 0 0-22" fill="#e6dcc6" />
  </svg>
);

const Fan: React.FC = () => (
  <g stroke="#8a5a1f" strokeWidth="1.4" strokeLinejoin="round">
    <path d="M0 0-13-17Q0-27 13-17Z" fill="#f0b93f" />
    <path d="M0 0-6.5-20.5M0 0V-22M0 0 6.5-20.5" fill="none" strokeWidth=".9" />
    <circle cy="-14" r="4" fill="#cf3d33" stroke="none" />
  </g>
);

interface RadishSpiritProps {
  leftArm: React.Ref<SVGGElement>;
  rightArm: React.Ref<SVGGElement>;
  belly: React.Ref<SVGGElement>;
  holding: boolean;
}

/** The radish spirit for Reset: fans up to breathe in, down to breathe
 *  out, folded while holding. Breathe.tsx turns the arms and belly. */
export const RadishSpirit: React.FC<RadishSpiritProps> = ({
  leftArm,
  rightArm,
  belly,
  holding,
}) => (
  <svg
    className={`breathe-radish${holding ? " is-holding" : ""}`}
    viewBox="-8 2 176 148"
    aria-hidden="true"
  >
    <g
      stroke="#7d6f55"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d="M62 126Q56 143 60 146H75Q78 138 77 128Z" fill="#e5dabf" />
      <path d="M98 126Q104 143 100 146H85Q82 138 83 128Z" fill="#e5dabf" />
      <g className="breathe-radish-arms">
        <g ref={leftArm} className="breathe-arm-left">
          <path
            d="M55 70Q38 88 27 109Q30 119 39 114Q52 100 65 86Z"
            fill="#efe6cf"
          />
          <g transform="translate(31 113) rotate(212)">
            <Fan />
          </g>
        </g>
        <g ref={rightArm} className="breathe-arm-right">
          <path
            d="M105 70Q122 88 133 109Q130 119 121 114Q108 100 95 86Z"
            fill="#efe6cf"
          />
          <g transform="translate(129 113) rotate(148)">
            <Fan />
          </g>
        </g>
      </g>
      <g ref={belly} className="breathe-radish-body">
        <path
          d="M80 22C61 22 57 39 56 54C55 66 45 78 44 100C43 122 58 135 80 135S117 122 116 100C115 78 105 66 104 54C103 39 99 22 80 22Z"
          fill="#f3ebd6"
        />
        <path
          d="M54 108Q80 124 106 108"
          fill="none"
          stroke="#b8a988"
          strokeWidth="1.6"
        />
        <path
          d="M66 121H94L91 137Q80 141 69 137Z"
          fill="#c8392f"
          stroke="#8f241d"
        />
        <path
          d="M58 60Q66 66 70 54Q75 44 80 44T90 54Q94 66 102 60"
          fill="none"
          stroke="#9d8d6c"
        />
        <path
          d="M70 56Q66 72 59 77M90 56Q94 72 101 77"
          fill="none"
          stroke="#9d8d6c"
        />
        <path d="M65 45H71M89 45H95" stroke="#3b332a" strokeWidth="2.6" />
        <path
          d="M54 33Q80 24 106 33L103 37Q80 30 57 37Z"
          fill="#a92c24"
          stroke="#7c1d17"
        />
        <path
          d="M60 30Q62 12 80 12T100 30Q80 23 60 30Z"
          fill="#cf3d33"
          stroke="#7c1d17"
        />
      </g>
      <g className="breathe-radish-folded">
        <path d="M52 78Q60 98 88 97Q94 90 87 87Q70 86 64 74Z" fill="#efe6cf" />
        <path
          d="M108 78Q100 98 72 97Q66 90 73 87Q90 86 96 74Z"
          fill="#efe6cf"
        />
        <g transform="translate(90 92) rotate(32)">
          <Fan />
        </g>
        <g transform="translate(70 92) rotate(-32)">
          <Fan />
        </g>
      </g>
    </g>
  </svg>
);

export const KodamaIcon: React.FC = () => (
  <svg viewBox="-70 -62 140 176" aria-hidden="true">
    <g
      fill="#fcfbf5"
      stroke="#758069"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M-13 50C-24 55-33 63-37 73C-40 80-32 84-29 78C-26 71-21 67-15 64ZM13 50C24 55 33 63 37 73C40 80 32 84 29 78C26 71 21 67 15 64ZM-11 96C-12 104-13 110-15 116C-17 122-8 125-7 119C-6 113-4 106-3 100ZM11 96C12 104 13 110 15 116C17 122 8 125 7 119C6 113 4 106 3 100Z" />
      <path d="M-13 38C-18 60-21 82-16 99C-6 104 6 104 16 99C21 82 18 60 13 38Z" />
      <g transform="rotate(-12 0 40)">
        <path d="M-54 6C-58-26-38-48-6-47C4-54 22-50 30-44C50-38 60-16 56 8C53 32 30 46 2 45C-28 46-52 34-54 6Z" />
        <g stroke="none" fill="#3b4338">
          <ellipse cx="-18" cy="6" rx="9" ry="11" />
          <ellipse cx="17" cy="4" rx="8.5" ry="10.5" />
          <ellipse cx="0" cy="26" rx="4.5" ry="5.5" />
        </g>
      </g>
    </g>
  </svg>
);

export const CicadaIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M8 6Q12 2.5 16 6L15 9H9Z" fill="#7f9060" />
    <circle cx="7.8" cy="6.2" r="1.5" fill="#d98b4a" />
    <circle cx="16.2" cy="6.2" r="1.5" fill="#d98b4a" />
    <path d="M9 8H15L14 18 12 21 10 18Z" fill="#5d6b45" />
    <path
      d="M9.5 8.5C5 11 3.8 17 6 21.5 9.5 19 11.2 14 11.2 9Z"
      fill="#cfdcae"
      opacity=".9"
    />
    <path
      d="M14.5 8.5C19 11 20.2 17 18 21.5 14.5 19 12.8 14 12.8 9Z"
      fill="#cfdcae"
      opacity=".9"
    />
    <path
      d="M10.3 10Q8 14 6.6 19M13.7 10Q16 14 17.4 19"
      fill="none"
      stroke="#7f9060"
      strokeWidth=".8"
    />
  </svg>
);
