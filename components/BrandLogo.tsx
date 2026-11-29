import { useId } from "react";

export default function BrandLogo({ size = 42 }: { size?: number }) {
  const uid = useId().replace(/:/g, "");
  const bgId = `airally-bg-${uid}`;
  const leafId = `airally-leaf-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className="brand-logo-svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#14b8a6" />
          <stop offset="55%" stopColor="#0f766e" />
          <stop offset="100%" stopColor="#0369a1" />
        </linearGradient>
        <linearGradient id={leafId} x1="28" y1="8" x2="42" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#bef264" />
          <stop offset="100%" stopColor="#22c55e" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
      <rect x="3" y="3" width="58" height="58" rx="15" stroke="#ffffff" strokeOpacity="0.24" strokeWidth="1.5" />
      <path
        d="M32 21V15.5M32 16.5C32 13 35.5 10.5 39.5 11.5C39.2 15.2 35.8 17.8 32 17.5M32 17.5C28.4 17.8 25 15.4 24.7 11.8C28.5 10.8 32 13.2 32 16.5Z"
        fill={`url(#${leafId})`}
        stroke="#ecfdf5"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.5 43.5H45C48.87 43.5 52 40.37 52 36.5C52 32.92 49.31 29.97 45.84 29.55C44.78 24.13 40 20 34.25 20C28.65 20 23.97 23.92 22.75 29.15C17.8 29.54 14 33.66 14 38.68C14 41.4 16.46 43.5 19.5 43.5Z"
        fill="#ffffff"
      />
      <path
        d="M21 35.5H37.5C39.43 35.5 41 33.93 41 32C41 30.2 39.55 28.8 37.8 28.8C36.6 28.8 35.7 29.5 35.4 30.3M19 39.5H32.5C34.15 39.5 35.5 40.7 35.5 42.2"
        stroke="#0f766e"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M17 49.2C22 47.4 27.5 47.4 32.5 49.2C37.5 51 42.5 51 47 49"
        stroke="#99f6e4"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
