"use client";

import React from "react";

// Lightweight, dependency-free cat mark for Neko-chan.
// Decorative: the surrounding control supplies the accessible name.
export default function NekoMascot({ size = 32, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role="presentation"
      aria-hidden="true"
      focusable="false"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g
        fill="var(--surface, #ffffff)"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {/* ears */}
        <path d="M15.5 24 17 9.5 29.5 16.5" />
        <path d="M48.5 24 47 9.5 34.5 16.5" />
        {/* head */}
        <path d="M32 13c13.3 0 22 8.3 22 20.5C54 46 43.9 54 32 54S10 46 10 33.5C10 21.3 18.7 13 32 13Z" />
      </g>

      {/* inner ears */}
      <g fill="currentColor" opacity="0.16">
        <path d="M18.6 20.6 19.3 13.8 25.6 17.3Z" />
        <path d="M45.4 20.6 44.7 13.8 38.4 17.3Z" />
      </g>

      {/* eyes */}
      <g fill="currentColor">
        <circle cx="24.2" cy="31.4" r="2.7" />
        <circle cx="39.8" cy="31.4" r="2.7" />
      </g>

      {/* nose + smile */}
      <path d="M32 35.6l2.6 2.4h-5.2z" fill="currentColor" />
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      >
        <path d="M32 38v2.2" />
        <path d="M32 40.2c-1.3 1.9-3.4 2.2-4.9 0.9" />
        <path d="M32 40.2c1.3 1.9 3.4 2.2 4.9 0.9" />
      </g>

      {/* whiskers */}
      <g
        fill="none"
        stroke="var(--muted, #64748b)"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.75"
      >
        <path d="M2.5 30.5h6.2" />
        <path d="M3 38.5h5.7" />
        <path d="M55.3 30.5h6.2" />
        <path d="M55.4 38.5h5.7" />
      </g>
    </svg>
  );
}
