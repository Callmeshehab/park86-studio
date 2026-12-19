import React from 'react';

// Subtle, curated hand-drawn chalk SVG flourishes used tastefully across the studio UI

export const ChalkUnderline: React.FC<{ color?: string; className?: string }> = ({
  color = '#7CC4FA',
  className = 'w-24 h-2',
}) => (
  <svg viewBox="0 0 120 12" fill="none" aria-hidden="true" className={className}>
    <path
      d="M 3 8 C 32 3, 76 3, 117 7"
      stroke={color}
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    <path
      d="M 14 10.5 C 44 7.5, 82 7.5, 106 9.5"
      stroke={color}
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeOpacity="0.55"
    />
  </svg>
);

export const ChalkSparkle: React.FC<{ color?: string; className?: string }> = ({
  color = '#F59E0B',
  className = 'w-4 h-4',
}) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
    <path
      d="M 12 2.5 C 12.2 8.2, 12.2 15.8, 12 21.5 M 2.5 12 C 8.2 11.8, 15.8 11.8, 21.5 12 M 6 6 L 9 9 M 18 6 L 15 9 M 6 18 L 9 15 M 18 18 L 15 15"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

export const ChalkCurvedArrow: React.FC<{
  color?: string;
  className?: string;
  flip?: boolean;
}> = ({ color = '#0071E3', className = 'w-9 h-6', flip = false }) => (
  <svg
    viewBox="0 0 48 28"
    fill="none"
    aria-hidden="true"
    className={`${className} ${flip ? '-scale-x-100' : ''}`}
  >
    <path
      d="M 4 20 C 14 6, 30 6, 42 15"
      stroke={color}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeDasharray="1 0"
    />
    <path
      d="M 34 8 L 43 15.5 L 33 19"
      stroke={color}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const ChalkSquiggle: React.FC<{ color?: string; className?: string }> = ({
  color = '#7BE3B5',
  className = 'w-14 h-3',
}) => (
  <svg viewBox="0 0 72 14" fill="none" aria-hidden="true" className={className}>
    <path
      d="M 3 8 Q 11 2, 19 8 T 35 8 T 51 8 T 69 7"
      stroke={color}
      strokeWidth="2.2"
      strokeLinecap="round"
      fill="none"
    />
  </svg>
);

