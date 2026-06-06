/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface LogoProps {
  className?: string;
  size?: number;
  theme?: 'light' | 'dark';
}

export default function Logo({ className = '', size = 48, theme = 'light' }: LogoProps) {
  return (
    <div className={`flex items-center gap-3 select-none ${className}`}>
      <div className="relative" style={{ width: size, height: size }}>
        {/* Deep Ambient Aura Glow */}
        <div className="absolute inset-0 rounded-full bg-indigo-500/15 blur-xl pointer-events-none"></div>
        <svg
          viewBox="0 0 100 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="relative w-full h-full drop-shadow-lg"
        >
          <defs>
            {/* Outer Hexagon Tech Gradient */}
            <linearGradient id="cyberHexGrad" x1="15" y1="15" x2="85" y2="85" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1e5bf2" /> {/* Electrifying Blue */}
              <stop offset="50%" stopColor="#8b5cf6" /> {/* Indigo Purple */}
              <stop offset="100%" stopColor="#ec4899" /> {/* Vivid Pink/Magenta */}
            </linearGradient>

            {/* A-Monogram Neon Gradient */}
            <linearGradient id="neonMonogramGrad" x1="50" y1="20" x2="52" y2="80" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#00f2fe" /> {/* Neon Cyan */}
              <stop offset="50%" stopColor="#4facfe" /> {/* Bright Sky Blue */}
              <stop offset="100%" stopColor="#2563eb" /> {/* Vivid Royal Blue */}
            </linearGradient>

            {/* Glowing Instant Delivery Lightning Core Gradient */}
            <linearGradient id="lightningCoreGrad" x1="38" y1="50" x2="65" y2="50" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f59e0b" /> {/* Sunshine Amber */}
              <stop offset="50%" stopColor="#e11d48" /> {/* Vibrant Rose Red */}
              <stop offset="100%" stopColor="#a855f7" /> {/* Neon Purple */}
            </linearGradient>

            <filter id="eliteGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#8b5cf6" floodOpacity="0.35" />
            </filter>
          </defs>

          <g filter="url(#eliteGlow)">
            {/* 1. Outer Glowing Hexagonal Tech Ring (Elite VIP Subscriptions feel) */}
            <polygon
              points="50,14 84,33 84,71 50,90 16,71 16,33"
              fill="none"
              stroke="url(#cyberHexGrad)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="4 2"
              className="opacity-45"
            />
            {/* Solid accent corners of the hexagon */}
            <polygon
              points="50,14 84,33 84,71 50,90 16,71 16,33"
              fill="none"
              stroke="url(#cyberHexGrad)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="opacity-90"
            />

            {/* 2. Inner Stylized "A" Monogram of Aloraibi */}
            <path
              d="M 50,23 
                 C 51.5,23 52.5,23.8 53.5,25.8
                 L 71,61 
                 C 73,65 71,70 67,70 
                 L 61,70 
                 C 59,70 57.5,68.8 56.5,66.8
                 L 50,53
                 L 43.5,66.8
                 C 42.5,68.8 41,70 39,70
                 L 33,70
                 C 29,70 27,65 29,61
                 L 46.5,25.8
                 C 47.5,23.8 48.5,23 50,23 Z"
              fill="url(#neonMonogramGrad)"
              className="drop-shadow-sm"
            />

            {/* 3. Dynamic Lightning Bolt Crossbar (Instant Delivery Symbol) */}
            <path
              d="M 37,52
                 L 63,45
                 L 51,55
                 L 60,54"
              stroke="url(#lightningCoreGrad)"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Spark Dot details */}
            <circle cx="50" cy="53" r="2" fill="#ffffff" className="animate-pulse" />
          </g>
        </svg>
      </div>
      {/* Brand Text forced Left-To-Right (LTR) so RTL does not flip '.Store Aloraibi' */}
      <div className="flex flex-col text-left font-sans" dir="ltr">
        <h1 className={`font-black tracking-tight leading-none ${size >= 48 ? 'text-2xl md:text-3xl' : size >= 40 ? 'text-xl md:text-2xl' : 'text-lg md:text-xl'} ${theme === 'dark' ? 'text-white' : 'text-slate-900'}`}>
          Aloraibi<span className="text-indigo-600 font-black">.Store</span>
        </h1>
        <p className={`font-extrabold uppercase tracking-widest leading-none mt-1.5 ${size >= 48 ? 'text-[10px]' : 'text-[8.5px]'} ${theme === 'dark' ? 'text-cyan-400' : 'text-indigo-600'}`}>
          Digital Subscriptions
        </p>
      </div>
    </div>
  );
}
