import React from 'react';

export type MascotPose = 'ready' | 'alert' | 'guide';

interface Mascot86Props {
  pose?: MascotPose;
  size?: number;
  className?: string;
  label?: string;
}

/**
 * Pip-86 — Original Smart Parking 360 Hand-Drawn Chalkboard Engineer Mascot.
 * Inspired by indie concept-art sketch sheets: organic imperfect chalk/pencil linework,
 * traffic-engineer peaked cap with sensor pin, stitched poncho with 3 signal dots,
 * and expressive minimal eyes harmonized with the dashboard's chalk palette.
 */
export const Mascot86: React.FC<Mascot86Props> = ({
  pose = 'ready',
  size = 46,
  className = '',
  label = 'Pip-86 Smart Parking Assistant',
}) => {
  const eyeColor =
    pose === 'alert' ? '#FF8B7B' : pose === 'guide' ? '#FDE08D' : '#7CC4FA';
  const wandTip =
    pose === 'alert' ? '#FF8B7B' : pose === 'guide' ? '#FDE08D' : '#7BE3B5';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 88 96"
      fill="none"
      role="img"
      aria-label={label}
      className={`shrink-0 select-none ${className}`}
    >
      {/* Subtle sketched ground shadow */}
      <path
        d="M 22 88 C 34 85, 54 85, 66 88"
        stroke="currentColor"
        strokeOpacity="0.22"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Little sketched boots / feet */}
      <path
        d="M 35 76 L 34 85 C 31 86, 28 86, 27 84 M 52 76 L 53 85 C 56 86, 59 86, 60 84"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Hand-drawn Traffic Engineer Poncho / Cloak with loose sketch double-stroke */}
      <path
        d="M 24 48 C 20 58, 17 69, 19 75 C 31 78, 57 78, 69 75 C 71 69, 68 58, 63 48 C 55 44, 33 44, 24 48 Z"
        fill="#222733"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Loose secondary sketch line & poncho hem stitching */}
      <path
        d="M 22 71 C 34 73.5, 54 73.5, 66 71"
        stroke="#7CC4FA"
        strokeWidth="1.5"
        strokeDasharray="4 4"
        strokeLinecap="round"
        opacity="0.7"
      />
      {/* Subtle diagonal pencil cross-hatch shading on right fold */}
      <path
        d="M 55 55 L 61 52 M 56 61 L 63 58 M 57 67 L 64 64"
        stroke="currentColor"
        strokeOpacity="0.24"
        strokeWidth="1.3"
        strokeLinecap="round"
      />

      {/* Three tiny traffic-signal lapel dots on poncho chest (Coral, Butter, Mint) */}
      <circle cx="44" cy="54" r="2.2" fill="#FF8B7B" />
      <circle cx="44" cy="60.5" r="2.2" fill="#FDE08D" />
      <circle cx="44" cy="67" r="2.2" fill="#7BE3B5" />

      {/* Expressive Left Arm & Prop depending on pose */}
      {pose === 'ready' && (
        <g>
          {/* Waving left arm */}
          <path
            d="M 23 54 C 15 48, 11 41, 13 35"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="13" cy="34" r="2.6" fill="#F4F1E8" stroke="currentColor" strokeWidth="1.5" />
          {/* Right arm holding mini glowing traffic guide wand */}
          <path
            d="M 65 54 C 72 52, 75 48, 76 44"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path d="M 76 44 L 81 26" stroke="#F4F1E8" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="81.5" cy="24" r="3.4" fill={wandTip} />
          <path
            d="M 76 18 L 78 15 M 85 18 L 87 16"
            stroke={wandTip}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </g>
      )}

      {pose === 'alert' && (
        <g>
          {/* Both arms raised attentively */}
          <path
            d="M 22 54 C 14 47, 11 40, 14 33"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M 66 54 C 73 47, 76 40, 74 33"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          {/* Tiny hand-drawn '?!' alert callout beside cap */}
          <text
            x="72"
            y="24"
            fontFamily="'Kalam', 'Patrick Hand', cursive"
            fontSize="15"
            fontWeight="700"
            fill="#FF8B7B"
          >
            ?!
          </text>
        </g>
      )}

      {pose === 'guide' && (
        <g>
          {/* Left arm holding tiny sketched engineering clipboard */}
          <path
            d="M 22 55 C 16 57, 14 61, 16 65"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <rect
            x="7"
            y="55"
            width="13"
            height="17"
            rx="2.5"
            fill="#191D26"
            stroke="#FDE08D"
            strokeWidth="1.6"
            transform="rotate(-8 13 63)"
          />
          <path d="M 10 61 L 16 60 M 10 65 L 15 64" stroke="#7CC4FA" strokeWidth="1.3" strokeLinecap="round" />
          {/* Right arm pointing gracefully */}
          <path
            d="M 65 55 C 73 53, 78 50, 82 47"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Expressive Shadowed Sketch Head Silhouette (Inspired by indie concept sheets) */}
      <path
        d="M 27 33 C 26 23, 33 17, 44 17 C 55 17, 62 23, 61 34 C 60 43, 53 48, 44 48 C 34 48, 28 43, 27 33 Z"
        fill="#151820"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* Loose wispy hair / sketch tufts peeking under engineer cap */}
      <path
        d="M 27 31 C 23 33, 23 38, 26 40 M 61 31 C 65 33, 65 38, 62 40"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Luminous Minimal Sketched Eyes */}
      <ellipse cx="38" cy="34" rx="3.4" ry="4" fill={eyeColor} />
      <ellipse cx="50" cy="34" rx="3.4" ry="4" fill={eyeColor} />
      <circle cx="39" cy="32.5" r="1.1" fill="#151820" />
      <circle cx="51" cy="32.5" r="1.1" fill="#151820" />
      {/* Tiny calm mouth / expression */}
      {pose === 'alert' ? (
        <circle cx="44" cy="42" r="2.2" stroke="#F4F1E8" strokeWidth="1.6" />
      ) : (
        <path
          d="M 41 41.5 Q 44 44, 47 41.5"
          stroke="#F4F1E8"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      )}

      {/* Traffic-Engineer Peaked Cap with Miniature Sensor Ping & 'P' Pin */}
      <path
        d="M 24 23 C 28 13, 58 13, 63 22 C 65 24, 68 25, 69 27 C 56 24, 32 24, 21 26 C 22 25, 23 24, 24 23 Z"
        fill="#2A3140"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Tiny 'P' badge on cap crown */}
      <text
        x="44"
        y="21"
        textAnchor="middle"
        fontFamily="'Patrick Hand', cursive"
        fontSize="9"
        fontWeight="700"
        fill="#7BE3B5"
      >
        P
      </text>
      {/* Miniature ultrasonic sensor antenna ping on cap top */}
      <path d="M 44 13 L 44 8" stroke="#7CC4FA" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="44" cy="6.5" r="2.2" fill={wandTip} />
      <path
        d="M 38 6 C 41 3, 47 3, 50 6"
        stroke={wandTip}
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity="0.7"
      />
    </svg>
  );
};

