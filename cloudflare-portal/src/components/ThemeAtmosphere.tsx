import React, {useEffect} from 'react';
import {
  applyThemeToDocument,
  THEME_ARTWORK,
  THEME_DEFINITIONS,
} from '../themes/themes';
import type {HolidayTheme} from '../types/ada';

/* =========================================================================
   AUTHENTIC CULTURAL & FESTIVE INLINE SVG ILLUSTRATIONS
   ========================================================================= */

export const HeavyTruckWatermarkSvg: React.FC<{className?: string}> = ({className = 'h-24 w-48'}) => (
  <svg viewBox="0 0 220 96" fill="none" className={className} aria-hidden="true">
    <rect x="8" y="22" width="122" height="44" rx="5" stroke="currentColor" strokeWidth="2.5" />
    <path d="M134 32h34l18 16v18h-52V32z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M144 38h20l12 11h-32V38z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    <circle cx="38" cy="74" r="10" stroke="currentColor" strokeWidth="2.5" />
    <circle cx="104" cy="74" r="10" stroke="currentColor" strokeWidth="2.5" />
    <circle cx="166" cy="74" r="10" stroke="currentColor" strokeWidth="2.5" />
    <line x1="2" y1="86" x2="218" y2="86" stroke="currentColor" strokeWidth="2" strokeDasharray="8 6" />
  </svg>
);

/* 1. Christmas: Santa, Sleigh/Reindeer Silhouette, Elf, Candy Cane, Stocking */
export const SantaBadgeSvg: React.FC<{className?: string}> = ({className = 'h-8 w-8'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <circle cx="32" cy="36" r="17" fill="#FDE68A" />
    <path d="M16 34c0 12 7 21 16 21s16-9 16-21H16z" fill="#FFFFFF" />
    <circle cx="26" cy="30" r="2.2" fill="#1E293B" />
    <circle cx="38" cy="30" r="2.2" fill="#1E293B" />
    <circle cx="32" cy="34" r="2.8" fill="#EF4444" />
    <path d="M14 27C16 14 28 8 42 12c6 2 10 8 11 15H14z" fill="#DC2626" />
    <rect x="13" y="23" width="38" height="6.5" rx="3.25" fill="#FFFFFF" />
    <circle cx="53" cy="24" r="4.5" fill="#FFFFFF" />
  </svg>
);

export const SantaSleighSilhouetteSvg: React.FC<{className?: string}> = ({className = 'h-8 w-40'}) => (
  <svg viewBox="0 0 240 48" fill="none" className={className} aria-hidden="true">
    {/* Sleigh */}
    <path d="M16 34h46c6 0 10-4 12-10h-8c-2 4-5 5-10 5H28l-4-12h-8l4 17z" fill="currentColor" opacity="0.9" />
    <path d="M10 39h56c7 0 11-3 14-7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />
    <circle cx="34" cy="18" r="5" fill="currentColor" opacity="0.9" />
    {/* Reins */}
    <path d="M70 25 Q115 30 164 21" stroke="currentColor" strokeWidth="1.3" strokeDasharray="3 2" opacity="0.7" />
    {/* Reindeer */}
    <path d="M164 25c6-3 14-3 20 1l6-7 4 2-3 7 8 4-2 3-9-2-4 7h-4l2-8-10 1-4 7h-4l2-15z" fill="currentColor" opacity="0.92" />
    <path d="M188 14l-3-6m3 6l4-5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.92" />
    <circle cx="198" cy="24" r="2.4" fill="#EF4444" />
  </svg>
);

export const ElfBadgeSvg: React.FC<{className?: string}> = ({className = 'h-7 w-7'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <path d="M12 36C16 20 26 10 38 10c10 0 15 10 14 26H12z" fill="#15803D" />
    <path d="M10 36c6-4 12 4 22-2s16 4 22 2l-4 7c-7 2-12-3-18 1-6-4-11 1-18-1l-4-7z" fill="#DC2626" />
    <circle cx="39" cy="10" r="4" fill="#FACC15" />
    <circle cx="32" cy="46" r="11" fill="#FDE68A" />
    <circle cx="28" cy="45" r="1.8" fill="#1E293B" />
    <circle cx="36" cy="45" r="1.8" fill="#1E293B" />
    <path d="M28 50c2.5 2 5.5 2 8 0" stroke="#B91C1C" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const CandyCaneSvg: React.FC<{className?: string}> = ({className = 'h-7 w-7'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <path d="M42 24a10 10 0 1 0-20 0v28" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" />
    <path d="M42 24a10 10 0 1 0-20 0v28" stroke="#DC2626" strokeWidth="9" strokeLinecap="round" strokeDasharray="6 8" />
    <path d="M22 24v28" stroke="#16A34A" strokeWidth="2.5" strokeDasharray="3 11" />
  </svg>
);

export const StockingSvg: React.FC<{className?: string}> = ({className = 'h-7 w-7'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <path d="M22 14h20v20l8 7a7 7 0 0 1-5 12H26a8 8 0 0 1-8-8V14h4z" fill="#DC2626" />
    <rect x="19" y="10" width="26" height="9" rx="3.5" fill="#FFFFFF" />
    <path d="M20 44a8 8 0 0 0 8 8h4a8 8 0 0 0-12-8z" fill="#15803D" />
    <path d="M32 23l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z" fill="#FACC15" />
  </svg>
);

/* 2. Resurrection: Calvary Cross, Last Supper Chalice & Bread, Open Bible */
export const CalvaryCrossSvg: React.FC<{className?: string}> = ({className = 'h-8 w-8'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <circle cx="32" cy="24" r="19" fill="url(#calvaryDawnGrad)" opacity="0.9" />
    <rect x="29.5" y="9" width="5" height="40" rx="1.5" fill="#FEF3C7" />
    <rect x="17" y="19" width="30" height="5" rx="1.5" fill="#FEF3C7" />
    <path d="M10 52c8-6 15-8 22-8s14 2 22 8H10z" fill="#78350F" />
    <defs>
      <radialGradient id="calvaryDawnGrad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#FDE68A" />
        <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
      </radialGradient>
    </defs>
  </svg>
);

export const LastSupperChaliceSvg: React.FC<{className?: string}> = ({className = 'h-7 w-7'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <path d="M20 14h24c0 12-5 19-12 21-7-2-12-9-12-21z" fill="#F59E0B" />
    <rect x="29.5" y="34" width="5" height="14" fill="#FBBF24" />
    <rect x="21" y="48" width="22" height="5" rx="2.5" fill="#D97706" />
    <ellipse cx="44" cy="48" rx="12" ry="6" fill="#FDE68A" stroke="#B45309" strokeWidth="1.5" />
    <path d="M39 47l5 2M44 45l-2 5" stroke="#92400E" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export const OpenBibleSvg: React.FC<{className?: string}> = ({className = 'h-7 w-7'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <path d="M8 18c8-3 17-2 24 3 7-5 16-6 24-3v30c-8-3-17-2-24 3-7-5-16-6-24-3V18z" fill="#FEFCE8" stroke="#D97706" strokeWidth="2.5" />
    <line x1="32" y1="21" x2="32" y2="51" stroke="#B45309" strokeWidth="2" />
    <path d="M20 26v12M16 30h8" stroke="#B91C1C" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M39 28h10M39 34h10M39 40h7" stroke="#92400E" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

/* 3. Enkutatash: Adey Abeba & Highland Hills */
export const AdeyAbebaSvg: React.FC<{className?: string}> = ({className = 'h-8 w-8'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <ellipse cx="32" cy="14" rx="5.5" ry="11" fill="#FACC15" stroke="#CA8A04" strokeWidth="0.9" />
    <ellipse cx="32" cy="50" rx="5.5" ry="11" fill="#FACC15" stroke="#CA8A04" strokeWidth="0.9" />
    <ellipse cx="14" cy="32" rx="11" ry="5.5" fill="#FACC15" stroke="#CA8A04" strokeWidth="0.9" />
    <ellipse cx="50" cy="32" rx="11" ry="5.5" fill="#FACC15" stroke="#CA8A04" strokeWidth="0.9" />
    <ellipse cx="19" cy="19" rx="10" ry="5.5" transform="rotate(45 19 19)" fill="#FBBF24" stroke="#CA8A04" strokeWidth="0.9" />
    <ellipse cx="45" cy="45" rx="10" ry="5.5" transform="rotate(45 45 45)" fill="#FBBF24" stroke="#CA8A04" strokeWidth="0.9" />
    <ellipse cx="45" cy="19" rx="10" ry="5.5" transform="rotate(-45 45 19)" fill="#FBBF24" stroke="#CA8A04" strokeWidth="0.9" />
    <ellipse cx="19" cy="45" rx="10" ry="5.5" transform="rotate(-45 19 45)" fill="#FBBF24" stroke="#CA8A04" strokeWidth="0.9" />
    <circle cx="32" cy="32" r="6.5" fill="#78350F" />
    <circle cx="32" cy="32" r="4.5" fill="#B45309" />
    <circle cx="32" cy="32" r="2.5" fill="#FDE68A" opacity="0.9" />
  </svg>
);

/* 4. Irreecha: Odaa Sycamore Tree & Coqorsa Grass */
export const OdaaTreeSvg: React.FC<{className?: string}> = ({className = 'h-8 w-8'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <path d="M28 54V36l-6-7m14 25V36l6-7" stroke="#78350F" strokeWidth="3.5" strokeLinecap="round" />
    <rect x="29" y="34" width="6" height="20" fill="#78350F" />
    <ellipse cx="32" cy="23" rx="22" ry="13" fill="#15803D" />
    <ellipse cx="22" cy="26" rx="13" ry="9" fill="#16A34A" />
    <ellipse cx="42" cy="26" rx="13" ry="9" fill="#16A34A" />
    <path d="M12 55c12 2 28 2 40 0" stroke="#0D9488" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export const IrreechaGrassSvg: React.FC<{className?: string}> = ({className = 'h-8 w-8'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <path d="M12 54C20 40 24 22 20 10c10 10 12 28 8 44H12z" fill="#15803D" />
    <path d="M32 54C30 36 34 20 32 8c8 12 8 30 4 46h-4z" fill="#22C55E" />
    <path d="M52 54C44 40 40 22 44 10c-10 10-12 28-8 44h16z" fill="#16A34A" />
    <path d="M22 40h20" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />
    <ellipse cx="32" cy="28" rx="3" ry="3" fill="#FACC15" />
    <path d="M10 56c12 2 32 2 44 0" stroke="#0D9488" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

/* 5. Meskel: Demera Flame + Meskel Cross */
export const MeskelFlameSvg: React.FC<{className?: string}> = ({className = 'h-8 w-8'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <rect x="29.5" y="6" width="5" height="20" rx="1" fill="#FEF08A" />
    <rect x="22" y="11" width="20" height="5" rx="1" fill="#FEF08A" />
    <path d="M32 18c6 10 16 18 16 28 0 10-7 16-16 16s-16-6-16-16c0-10 10-18 16-28z" fill="#EA580C" opacity="0.92" />
    <path d="M32 26c4 6 10 12 10 18 0 6-4 11-10 11s-10-5-10-11c0-6 6-12 10-18z" fill="#F59E0B" />
    <path d="M32 34c2.5 4 6 8 6 12 0 4-2.5 7-6 7s-6-3-6-7c0-4 3.5-8 6-12z" fill="#FEF08A" />
    <path d="M14 54h36" stroke="#78350F" strokeWidth="4.5" strokeLinecap="round" />
    <path d="M18 58h28" stroke="#451A03" strokeWidth="4" strokeLinecap="round" />
  </svg>
);

/* 6. Timket: Debab Ceremonial Umbrella */
export const TimketUmbrellaSvg: React.FC<{className?: string}> = ({className = 'h-8 w-8'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <path d="M32 7v5" stroke="#FACC15" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M30 9h4" stroke="#FACC15" strokeWidth="2" strokeLinecap="round" />
    <path d="M8 32C10 18 20 12 32 12s22 6 24 20H8z" fill="#1E40AF" />
    <path d="M18 16c4 6 8 16 8 16M46 16c-4 6-8 16-8 16M32 12v20" stroke="#FACC15" strokeWidth="1.5" />
    <path d="M8 32c3 3 6 3 9 0 3 3 6 3 9 0 3 3 6 3 9 0 3 3 6 3 9 0 3 3 6 3 9 0" fill="#DC2626" stroke="#FACC15" strokeWidth="1.2" />
    <rect x="30.5" y="32" width="3" height="24" rx="1.5" fill="#D97706" />
    <path d="M12 56c8-3 16 3 24 0 6-2 12 2 18 0" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);

/* 7. Genna: Beeswax Tuwaf Candle, Biete Giyorgis Cross & Lalibela Sanctuary Artwork */
export const GennaCandleSvg: React.FC<{className?: string}> = ({className = 'h-8 w-8'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <rect x="29.5" y="8" width="5" height="34" rx="1.2" fill="#B45309" opacity="0.7" />
    <rect x="18" y="16" width="28" height="5" rx="1.2" fill="#B45309" opacity="0.7" />
    <circle cx="32" cy="18.5" r="9" stroke="#F59E0B" strokeWidth="1.5" opacity="0.75" fill="none" />
    <rect x="27" y="30" width="10" height="26" rx="2" fill="#FDE68A" stroke="#D97706" strokeWidth="1.2" />
    <path d="M32 30v-5" stroke="#78350F" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M32 17c3 3 4 5 4 7a4 4 0 1 1-8 0c0-2 1-4 4-7z" fill="#F59E0B" />
    <path d="M32 21c1.5 1.5 2 2.5 2 3.5a2 2 0 1 1-4 0c0-1 .5-2 2-3.5z" fill="#FEF08A" />
    <path d="M14 56h36" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
    <path d="M14 59h36" stroke="#DC2626" strokeWidth="1.2" strokeLinecap="round" strokeDasharray="3 3" />
  </svg>
);

export const BieteGiyorgisPlanSvg: React.FC<{className?: string}> = ({className = 'h-28 w-28'}) => (
  <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
    <path d="M44 12h32v32h32v32H76v32H44V76H12V44h32V12z" stroke="currentColor" strokeWidth="2.5" />
    <path d="M49 18h22v31h31v22H71v31H49V71H18V49h31V18z" stroke="currentColor" strokeWidth="1.6" />
    <path d="M54 25h12v29h29v12H66v29H54V66H25V54h29V25z" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

export const LalibelaSanctuaryHeroSvg: React.FC<{className?: string}> = ({
  className = 'h-full w-full',
}) => (
  <svg
    viewBox="0 0 360 200"
    preserveAspectRatio="xMidYMid slice"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="lalibelaBg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#431407" />
        <stop offset="52%" stopColor="#7C2D12" />
        <stop offset="100%" stopColor="#9A3412" />
      </linearGradient>
      <radialGradient id="candleHalo" cx="50%" cy="48%" r="45%">
        <stop offset="0%" stopColor="#FDE047" stopOpacity="0.65" />
        <stop offset="60%" stopColor="#F59E0B" stopOpacity="0.22" />
        <stop offset="100%" stopColor="#7C2D12" stopOpacity="0" />
      </radialGradient>
    </defs>
    <rect width="360" height="200" fill="url(#lalibelaBg)" />
    <circle cx="180" cy="96" r="105" fill="url(#candleHalo)" />
    {/* Carved stone courtyard terrace */}
    <path d="M0 160L360 160L360 200L0 200Z" fill="#29120A" opacity="0.65" />
    {/* Monolithic Cross Roof of Biete Giyorgis */}
    <g transform="translate(115, 28)">
      <path d="M44 6h42v42h42v42H86v42H44V90H2V48h42V6z" fill="#B45309" stroke="#FDE68A" strokeWidth="2.5" />
      <path d="M51 14h28v40h40v28H79v40H51V82H11V54h40V14z" fill="#7C2D12" stroke="#FBBF24" strokeWidth="1.5" />
      <path d="M58 23h14v37h37v14H72v37H58V74H21V60h37V23z" fill="#431407" stroke="#FEF08A" strokeWidth="1.2" />
    </g>
    {/* Liturgical Beeswax Tuwaf Candles flanking the courtyard */}
    {[48, 82, 278, 312].map((cx, i) => (
      <g key={cx}>
        <circle cx={cx} cy={i % 2 === 0 ? 112 : 122} r="22" fill="#FDE047" opacity="0.2" />
        <rect x={cx - 5} y={i % 2 === 0 ? 124 : 132} width="10" height={i % 2 === 0 ? 44 : 36} rx="2" fill="#FDE68A" stroke="#D97706" />
        <path
          d={`M${cx} ${i % 2 === 0 ? 108 : 116} c4 5 5 8 5 11 a5 5 0 1 1 -10 0 c0-3 1-6 5-11z`}
          fill="#F59E0B"
        />
        <circle cx={cx} cy={i % 2 === 0 ? 117 : 125} r="2.2" fill="#FEF9C3" />
      </g>
    ))}
    {/* Netela cotton tibeb ribbon along bottom */}
    <rect x="0" y="182" width="360" height="10" fill="#FAF7F2" opacity="0.92" />
    <rect x="0" y="185" width="360" height="4" fill="#DC2626" opacity="0.75" />
  </svg>
);

/* 8. Eid: Brass Fanoos Lantern */
export const EidLanternSvg: React.FC<{className?: string}> = ({className = 'h-8 w-8'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <circle cx="32" cy="8" r="4" stroke="#F59E0B" strokeWidth="1.8" fill="none" />
    <path d="M22 14h20l-3 7H25l-3-7z" fill="#D97706" />
    <path d="M25 21h14l4 19H21l4-19z" fill="#047857" stroke="#F59E0B" strokeWidth="1.5" />
    <ellipse cx="32" cy="30" rx="5" ry="6.5" fill="#FEF3C7" />
    <path d="M33 26a4 4 0 1 0 0 8 4.8 4.8 0 0 1 0-8z" fill="#065F46" />
    <path d="M21 40h22l-2 8H23l-2-8z" fill="#B45309" />
    <rect x="20" y="48" width="24" height="4" rx="1" fill="#F59E0B" />
  </svg>
);

/* 9. Adwa: Tricolor Shield & Pouring Jebena Buna */
export const AdwaTricolorSvg: React.FC<{className?: string}> = ({className = 'h-8 w-8'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <line x1="12" y1="52" x2="52" y2="12" stroke="#B45309" strokeWidth="2.5" strokeLinecap="round" />
    <line x1="52" y1="52" x2="12" y2="12" stroke="#B45309" strokeWidth="2.5" strokeLinecap="round" />
    <path
      d="M32 14c12 0 18 8 18 20 0 14-10 21-18 24-8-3-18-10-18-24 0-12 6-20 18-20z"
      fill="#1E1610"
      stroke="#FACC15"
      strokeWidth="2"
    />
    <path d="M16 28c4-4 10-6 16-6s12 2 16 6H16z" fill="#16A34A" />
    <path d="M14 36c2-4 8-8 18-8s16 4 18 8H14z" fill="#FACC15" />
    <path d="M15 44c4 4 10 7 17 8 7-1 13-4 17-8H15z" fill="#DC2626" />
    <circle cx="32" cy="34" r="3.5" fill="#FEF08A" stroke="#78350F" strokeWidth="1" />
  </svg>
);

export const JebenaCoffeeSvg: React.FC<{className?: string}> = ({className = 'h-8 w-8'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <ellipse cx="32" cy="43" rx="13" ry="12" fill="#3E2723" stroke="#D97706" strokeWidth="1.2" />
    <rect x="28" y="18" width="8" height="16" rx="2" fill="#4E342E" />
    <path d="M26 18h12l-2-5h-8l-2 5z" fill="#D97706" />
    <path d="M36 37l12-10" stroke="#4E342E" strokeWidth="3.5" strokeLinecap="round" />
    <path d="M21 38c-7 0-9-9-2-14" stroke="#4E342E" strokeWidth="3" strokeLinecap="round" fill="none" />
    <path d="M48 27c2 6 3 14 3 22" stroke="#1C0F0A" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M45 50h12l-2 7h-8l-2-7z" fill="#FDF8F0" stroke="#B45309" strokeWidth="1.2" />
    <path d="M49 46c-2-3 2-5 0-8" stroke="#FDE68A" strokeWidth="1.6" strokeLinecap="round" className="ada-steam-wisp" />
    <path d="M53 46c2-3-2-5 0-8" stroke="#FDE68A" strokeWidth="1.6" strokeLinecap="round" className="ada-steam-wisp" />
  </svg>
);

/* =========================================================================
   THEME SECTION DIVIDER (CULTURAL LINE ART BETWEEN SECTIONS)
   ========================================================================= */

export const ThemeSectionDivider: React.FC<{theme: HolidayTheme; className?: string}> = ({
  theme,
  className = '',
}) => {
  if (theme === 'none') {
    return <div className={`my-4 border-t border-dashed border-slate-300 dark:border-slate-700 ${className}`} aria-hidden="true" />;
  }
  if (theme === 'christmas') {
    return <div className={`my-4 h-1.5 rounded-full holiday-candy-stripe opacity-95 ${className}`} aria-hidden="true" />;
  }
  if (theme === 'resurrection') {
    return (
      <div className={`my-4 flex items-center gap-3 text-amber-700/85 ${className}`} aria-hidden="true">
        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-700/55 to-amber-700/80" />
        <LastSupperChaliceSvg className="h-5 w-5 shrink-0" />
        <CalvaryCrossSvg className="h-5 w-5 shrink-0" />
        <OpenBibleSvg className="h-5 w-5 shrink-0" />
        <div className="h-px flex-1 bg-gradient-to-l from-transparent via-amber-700/55 to-amber-700/80" />
      </div>
    );
  }
  if (theme === 'enkutatash' || theme === 'genna') {
    return <div className={`my-4 theme-tibeb-border rounded-full ${className}`} aria-hidden="true" />;
  }
  if (theme === 'irreecha') {
    return <div className={`my-4 theme-gadaa-trim rounded-full ${className}`} aria-hidden="true" />;
  }
  if (theme === 'timket') {
    return (
      <svg viewBox="0 0 600 18" className={`my-4 h-3.5 w-full text-sky-600/70 ${className}`} preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M0 9 Q 25 2 50 9 T 100 9 T 150 9 T 200 9 T 250 9 T 300 9 T 350 9 T 400 9 T 450 9 T 500 9 T 550 9 T 600 9"
          stroke="currentColor"
          strokeWidth="2.5"
          fill="none"
        />
      </svg>
    );
  }
  if (theme === 'adwa') {
    return <div className={`my-4 theme-adwa-ribbon rounded-full ${className}`} aria-hidden="true" />;
  }
  return <div className={`my-4 h-1.5 rounded-full holiday-gold-stripe opacity-90 ${className}`} aria-hidden="true" />;
};

/* =========================================================================
   THEME ATMOSPHERE STAGE (<ThemeAtmosphere />)
   Bold, unmistakably visible yet non-blocking (pointer-events: none) layer
   ========================================================================= */

const SNOWFLAKES = [
  {left: '2%', delay: '0s', dur: '9.5s', size: 18, variant: 'a'},
  {left: '6%', delay: '2.4s', dur: '11.5s', size: 22, variant: 'b'},
  {left: '10%', delay: '1.1s', dur: '10.2s', size: 15, variant: 'a'},
  {left: '14%', delay: '4.1s', dur: '12.5s', size: 24, variant: 'b'},
  {left: '19%', delay: '0.5s', dur: '9.8s', size: 16, variant: 'a'},
  {left: '23%', delay: '3.2s', dur: '11.8s', size: 26, variant: 'b'},
  {left: '28%', delay: '1.6s', dur: '10.5s', size: 18, variant: 'a'},
  {left: '32%', delay: '4.8s', dur: '12.8s', size: 20, variant: 'b'},
  {left: '36%', delay: '0.9s', dur: '9.2s', size: 25, variant: 'a'},
  {left: '41%', delay: '2.8s', dur: '11.2s', size: 15, variant: 'b'},
  {left: '45%', delay: '1.9s', dur: '10.8s', size: 21, variant: 'a'},
  {left: '49%', delay: '3.9s', dur: '12.0s', size: 27, variant: 'b'},
  {left: '54%', delay: '0.3s', dur: '9.6s', size: 17, variant: 'a'},
  {left: '58%', delay: '2.1s', dur: '11.4s', size: 23, variant: 'b'},
  {left: '63%', delay: '4.5s', dur: '12.4s', size: 16, variant: 'a'},
  {left: '67%', delay: '1.3s', dur: '10.0s', size: 25, variant: 'b'},
  {left: '72%', delay: '3.6s', dur: '11.6s', size: 19, variant: 'a'},
  {left: '76%', delay: '0.7s', dur: '9.4s', size: 28, variant: 'b'},
  {left: '81%', delay: '2.6s', dur: '11.0s', size: 17, variant: 'a'},
  {left: '85%', delay: '4.3s', dur: '12.2s', size: 22, variant: 'b'},
  {left: '89%', delay: '1.4s', dur: '10.4s', size: 24, variant: 'a'},
  {left: '93%', delay: '3.1s', dur: '11.9s', size: 18, variant: 'b'},
  {left: '96%', delay: '0.2s', dur: '9.9s', size: 21, variant: 'a'},
  {left: '98%', delay: '2.9s', dur: '10.6s', size: 16, variant: 'b'},
];

const DAISY_PETALS = [
  {left: '3%', delay: '0.2s', dur: '10s', size: 22},
  {left: '9%', delay: '2.5s', dur: '12s', size: 26},
  {left: '15%', delay: '1.0s', dur: '11s', size: 19},
  {left: '21%', delay: '3.8s', dur: '13s', size: 24},
  {left: '27%', delay: '0.6s', dur: '10.5s', size: 28},
  {left: '33%', delay: '2.9s', dur: '12.5s', size: 20},
  {left: '39%', delay: '1.5s', dur: '11.2s', size: 25},
  {left: '45%', delay: '4.2s', dur: '13.2s', size: 21},
  {left: '52%', delay: '0.8s', dur: '10.4s', size: 27},
  {left: '58%', delay: '3.1s', dur: '11.8s', size: 18},
  {left: '64%', delay: '1.8s', dur: '12.4s', size: 24},
  {left: '70%', delay: '4.6s', dur: '13.5s', size: 22},
  {left: '76%', delay: '0.4s', dur: '10.8s', size: 26},
  {left: '82%', delay: '2.2s', dur: '11.6s', size: 20},
  {left: '87%', delay: '3.5s', dur: '12.8s', size: 25},
  {left: '92%', delay: '1.2s', dur: '10.9s', size: 23},
  {left: '96%', delay: '2.7s', dur: '12.1s', size: 19},
  {left: '50%', delay: '5.0s', dur: '11.4s', size: 24},
];

const BONFIRE_EMBERS = [
  {left: '4%', delay: '0.2s', dur: '5.6s', size: 10},
  {left: '9%', delay: '1.9s', dur: '6.8s', size: 13},
  {left: '14%', delay: '0.8s', dur: '5.9s', size: 9},
  {left: '19%', delay: '2.8s', dur: '7.2s', size: 14},
  {left: '24%', delay: '0.4s', dur: '6.1s', size: 11},
  {left: '29%', delay: '3.2s', dur: '7.5s', size: 15},
  {left: '34%', delay: '1.3s', dur: '5.4s', size: 8},
  {left: '39%', delay: '2.4s', dur: '6.9s', size: 12},
  {left: '44%', delay: '0.7s', dur: '5.8s', size: 14},
  {left: '49%', delay: '3.5s', dur: '7.1s', size: 10},
  {left: '54%', delay: '1.6s', dur: '6.2s', size: 13},
  {left: '59%', delay: '2.9s', dur: '7.4s', size: 9},
  {left: '64%', delay: '0.3s', dur: '5.5s', size: 12},
  {left: '69%', delay: '2.1s', dur: '6.6s', size: 15},
  {left: '74%', delay: '1.1s', dur: '6.0s', size: 10},
  {left: '79%', delay: '3.4s', dur: '7.3s', size: 13},
  {left: '84%', delay: '0.6s', dur: '5.7s', size: 11},
  {left: '89%', delay: '2.5s', dur: '6.7s', size: 14},
  {left: '93%', delay: '1.4s', dur: '6.3s', size: 9},
  {left: '97%', delay: '3.0s', dur: '7.0s', size: 12},
  {left: '17%', delay: '4.1s', dur: '6.4s', size: 11},
  {left: '47%', delay: '4.4s', dur: '5.9s', size: 13},
  {left: '71%', delay: '4.0s', dur: '6.5s', size: 10},
  {left: '87%', delay: '4.6s', dur: '6.2s', size: 12},
];

const RISING_MOTES = [
  {left: '7%', delay: '0.4s', dur: '7.2s', size: 10},
  {left: '15%', delay: '2.2s', dur: '8.5s', size: 12},
  {left: '24%', delay: '1.0s', dur: '7.8s', size: 9},
  {left: '33%', delay: '3.4s', dur: '9.0s', size: 13},
  {left: '42%', delay: '0.6s', dur: '7.5s', size: 11},
  {left: '51%', delay: '2.7s', dur: '8.2s', size: 14},
  {left: '59%', delay: '1.5s', dur: '7.9s', size: 9},
  {left: '68%', delay: '3.8s', dur: '8.8s', size: 12},
  {left: '76%', delay: '0.9s', dur: '7.4s', size: 11},
  {left: '84%', delay: '2.5s', dur: '8.4s', size: 13},
  {left: '91%', delay: '1.3s', dur: '7.6s', size: 10},
  {left: '96%', delay: '3.1s', dur: '8.6s', size: 12},
  {left: '29%', delay: '4.4s', dur: '8.1s', size: 11},
  {left: '63%', delay: '4.7s', dur: '7.7s', size: 12},
];

const TWINKLING_STARS = [
  {top: '10%', left: '7%', delay: '0s', size: 16},
  {top: '16%', left: '19%', delay: '0.8s', size: 12},
  {top: '8%', left: '32%', delay: '1.5s', size: 18},
  {top: '21%', left: '44%', delay: '0.4s', size: 14},
  {top: '12%', left: '57%', delay: '2.1s', size: 17},
  {top: '25%', left: '68%', delay: '1.1s', size: 13},
  {top: '9%', left: '78%', delay: '0.6s', size: 19},
  {top: '19%', left: '91%', delay: '1.8s', size: 15},
  {top: '38%', left: '5%', delay: '2.4s', size: 14},
  {top: '44%', left: '94%', delay: '0.9s', size: 16},
  {top: '58%', left: '8%', delay: '1.3s', size: 13},
  {top: '62%', left: '89%', delay: '2.0s', size: 17},
  {top: '74%', left: '14%', delay: '0.5s', size: 15},
  {top: '78%', left: '72%', delay: '1.7s', size: 14},
  {top: '86%', left: '36%', delay: '2.6s', size: 16},
  {top: '84%', left: '55%', delay: '0.7s', size: 12},
  {top: '32%', left: '25%', delay: '1.9s', size: 12},
  {top: '68%', left: '82%', delay: '0.3s', size: 15},
];

const WATER_DROPLETS = [
  {left: '5%', delay: '0.2s', dur: '6.2s', size: 13},
  {left: '12%', delay: '1.8s', dur: '7.4s', size: 16},
  {left: '20%', delay: '0.7s', dur: '6.8s', size: 12},
  {left: '28%', delay: '2.6s', dur: '7.8s', size: 15},
  {left: '36%', delay: '1.1s', dur: '6.4s', size: 14},
  {left: '44%', delay: '3.2s', dur: '7.5s', size: 17},
  {left: '52%', delay: '0.5s', dur: '6.6s', size: 13},
  {left: '60%', delay: '2.1s', dur: '7.1s', size: 16},
  {left: '68%', delay: '1.4s', dur: '6.9s', size: 14},
  {left: '75%', delay: '2.9s', dur: '7.6s', size: 15},
  {left: '82%', delay: '0.9s', dur: '6.3s', size: 17},
  {left: '88%', delay: '2.4s', dur: '7.2s', size: 13},
  {left: '93%', delay: '1.6s', dur: '6.7s', size: 15},
  {left: '97%', delay: '3.4s', dur: '7.3s', size: 12},
  {left: '32%', delay: '3.9s', dur: '6.5s', size: 14},
  {left: '72%', delay: '4.1s', dur: '7.0s', size: 16},
];

const ADWA_TRICOLOR_RIBBONS = [
  {left: '5%', delay: '0.3s', dur: '9.5s', color: '#16A34A'},
  {left: '13%', delay: '2.1s', dur: '11s', color: '#FACC15'},
  {left: '22%', delay: '0.9s', dur: '10s', color: '#DC2626'},
  {left: '31%', delay: '3.0s', dur: '11.8s', color: '#16A34A'},
  {left: '40%', delay: '1.4s', dur: '10.4s', color: '#FACC15'},
  {left: '49%', delay: '3.7s', dur: '11.4s', color: '#DC2626'},
  {left: '58%', delay: '0.6s', dur: '9.8s', color: '#16A34A'},
  {left: '66%', delay: '2.5s', dur: '11.2s', color: '#FACC15'},
  {left: '74%', delay: '1.2s', dur: '10.2s', color: '#DC2626'},
  {left: '82%', delay: '3.3s', dur: '11.6s', color: '#16A34A'},
  {left: '89%', delay: '0.8s', dur: '10.1s', color: '#FACC15'},
  {left: '95%', delay: '2.8s', dur: '10.9s', color: '#DC2626'},
  {left: '44%', delay: '4.4s', dur: '10.6s', color: '#FACC15'},
  {left: '78%', delay: '4.1s', dur: '10.7s', color: '#DC2626'},
];

const COQORSA_LEAVES = [
  {left: '6%', delay: '0.4s', dur: '10.2s', color: '#16A34A'},
  {left: '14%', delay: '2.3s', dur: '11.5s', color: '#0D9488'},
  {left: '23%', delay: '1.1s', dur: '10.8s', color: '#22C55E'},
  {left: '32%', delay: '3.2s', dur: '12.0s', color: '#15803D'},
  {left: '41%', delay: '0.7s', dur: '10.4s', color: '#0D9488'},
  {left: '50%', delay: '2.8s', dur: '11.6s', color: '#16A34A'},
  {left: '59%', delay: '1.6s', dur: '10.9s', color: '#22C55E'},
  {left: '68%', delay: '3.6s', dur: '12.2s', color: '#0D9488'},
  {left: '76%', delay: '0.9s', dur: '10.5s', color: '#16A34A'},
  {left: '84%', delay: '2.5s', dur: '11.8s', color: '#B91C1C'},
  {left: '91%', delay: '1.3s', dur: '10.7s', color: '#15803D'},
  {left: '96%', delay: '3.0s', dur: '11.3s', color: '#0D9488'},
  {left: '28%', delay: '4.2s', dur: '11.1s', color: '#22C55E'},
  {left: '72%', delay: '4.5s', dur: '11.4s', color: '#16A34A'},
];

const FLOATING_DOCK_THEME_CLASSES: Record<Exclude<HolidayTheme, 'none'>, string> = {
  christmas:
    'border-amber-300/70 bg-gradient-to-r from-[#7F1D1D]/95 via-[#991B1B]/95 to-[#0B3B24]/95 text-amber-100',
  resurrection:
    'border-amber-400/75 bg-gradient-to-r from-[#421014]/95 via-[#7F1D1D]/95 to-[#92400E]/95 text-amber-100',
  enkutatash:
    'border-yellow-300/75 bg-gradient-to-r from-[#0F3D22]/95 via-[#15803D]/95 to-[#854D0E]/95 text-yellow-100',
  irreecha:
    'border-teal-300/75 bg-gradient-to-r from-[#171717]/95 via-[#0F766E]/95 to-[#14532D]/95 text-teal-100',
  meskel:
    'border-orange-300/75 bg-gradient-to-r from-[#1C1917]/95 via-[#9A3412]/95 to-[#B45309]/95 text-amber-100',
  timket:
    'border-yellow-300/75 bg-gradient-to-r from-[#172554]/95 via-[#1E3A8A]/95 to-[#991B1B]/95 text-sky-100',
  genna:
    'border-amber-300/75 bg-gradient-to-r from-[#431407]/95 via-[#9A3412]/95 to-[#78350F]/95 text-amber-100',
  eid:
    'border-amber-300/75 bg-gradient-to-r from-[#0F172A]/95 via-[#064E3B]/95 to-[#047857]/95 text-amber-100',
  adwa:
    'border-yellow-300/75 bg-gradient-to-r from-[#2A1815]/95 via-[#14532D]/95 to-[#7F1D1D]/95 text-yellow-100',
};

const ThemeFloatingArtworkDock: React.FC<{
  theme: Exclude<HolidayTheme, 'none'>;
  icons: React.ReactNode;
}> = ({theme, icons}) => {
  const def = THEME_DEFINITIONS[theme];
  const artwork = THEME_ARTWORK[theme];
  const primaryImage = artwork.emblemImage || artwork.heroImage;
  const secondaryImage =
    artwork.heroImage && artwork.emblemImage && artwork.heroImage !== artwork.emblemImage
      ? artwork.heroImage
      : null;

  return (
    <div
      className={`ada-float-gentle hidden sm:flex items-center gap-2.5 fixed bottom-3 right-3 rounded-2xl border px-3 py-2 shadow-2xl backdrop-blur-xs ${FLOATING_DOCK_THEME_CLASSES[theme]}`}
    >
      {primaryImage && (
        <img
          src={primaryImage}
          alt=""
          referrerPolicy="no-referrer"
          className="h-10 w-14 rounded-lg object-cover border border-amber-300/70 shadow-sm"
        />
      )}
      {secondaryImage && (
        <img
          src={secondaryImage}
          alt=""
          referrerPolicy="no-referrer"
          className="hidden md:block h-10 w-10 rounded-lg object-cover border border-amber-300/60 shadow-sm"
        />
      )}
      <div className="flex items-center gap-1.5">{icons}</div>
      <div className="hidden md:flex flex-col pr-0.5 leading-tight">
        <span className="font-display text-[11px] font-extrabold text-amber-200">
          {def.englishName}
        </span>
        <span className="text-[10px] font-medium opacity-90">{def.amharicName}</span>
      </div>
    </div>
  );
};

export const ThemeAtmosphere: React.FC<{
  theme: HolidayTheme;
  paused?: boolean;
}> = ({theme, paused}) => {
  useEffect(() => {
    applyThemeToDocument(theme, paused);
  }, [theme, paused]);

  if (theme === 'none') {
    return (
      <div
        className="no-print pointer-events-none fixed inset-0 z-10 overflow-hidden select-none"
        aria-hidden="true"
      >
        <HeavyTruckWatermarkSvg className="fixed bottom-4 right-5 h-24 w-52 text-slate-900 opacity-[0.12] dark:text-slate-200 dark:opacity-[0.14]" />
      </div>
    );
  }

  if (theme === 'christmas') {
    return (
      <div
        className="no-print pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
        aria-hidden="true"
      >
        <SantaSleighSilhouetteSvg className="ada-sleigh-glide fixed top-2 right-24 hidden lg:block h-9 w-48 text-amber-200 drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)] opacity-90" />
        {SNOWFLAKES.map((flake, i) => (
          <div
            key={i}
            className={flake.variant === 'a' ? 'ada-snowflake-a absolute -top-8' : 'ada-snowflake-b absolute -top-8'}
            style={{
              left: flake.left,
              animationDelay: flake.delay,
              animationDuration: flake.dur,
            }}
          >
            <svg
              width={flake.size}
              height={flake.size}
              viewBox="0 0 24 24"
              fill="none"
              className="text-white drop-shadow-[0_2px_5px_rgba(11,59,36,0.75)]"
            >
              <circle cx="12" cy="12" r="2.2" fill="#E0F2FE" />
              <path
                d="M12 2v20M4.93 7l14.14 10M19.07 7L4.93 17M9 4l3 3 3-3M9 20l3-3 3 3M4 10l3 2-3 2M20 10l-3 2 3 2"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        ))}
        <ThemeFloatingArtworkDock
          theme="christmas"
          icons={
            <>
              <SantaBadgeSvg className="h-6 w-6" />
              <CandyCaneSvg className="h-5 w-5" />
              <StockingSvg className="h-5 w-5" />
              <ElfBadgeSvg className="h-5 w-5" />
            </>
          }
        />
      </div>
    );
  }

  if (theme === 'resurrection') {
    return (
      <div
        className="no-print pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
        aria-hidden="true"
      >
        <div className="ada-dawn-pulse absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,0.42),transparent_70%)]" />
        <CalvaryCrossSvg className="ada-float-gentle fixed top-16 right-6 hidden lg:block h-16 w-16 opacity-90 drop-shadow-[0_0_14px_rgba(251,191,36,0.65)]" />
        {RISING_MOTES.map((mote, i) => (
          <div
            key={i}
            className="ada-mote-rise absolute bottom-0"
            style={{
              left: mote.left,
              animationDelay: mote.delay,
              animationDuration: mote.dur,
            }}
          >
            <div
              className="rounded-full bg-gradient-to-t from-amber-400 via-yellow-200 to-white shadow-[0_0_14px_rgba(251,191,36,0.9)]"
              style={{width: mote.size, height: mote.size}}
            />
          </div>
        ))}
        <ThemeFloatingArtworkDock
          theme="resurrection"
          icons={
            <>
              <CalvaryCrossSvg className="h-6 w-6" />
              <LastSupperChaliceSvg className="h-5 w-5" />
              <OpenBibleSvg className="h-5 w-5" />
            </>
          }
        />
      </div>
    );
  }

  if (theme === 'enkutatash') {
    return (
      <div
        className="no-print pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
        aria-hidden="true"
      >
        {DAISY_PETALS.map((petal, i) => (
          <div
            key={i}
            className="ada-daisy-flake absolute -top-8"
            style={{
              left: petal.left,
              animationDelay: petal.delay,
              animationDuration: petal.dur,
            }}
          >
            <div style={{width: petal.size, height: petal.size}}>
              <AdeyAbebaSvg className="h-full w-full drop-shadow-[0_2px_6px_rgba(250,204,21,0.55)]" />
            </div>
          </div>
        ))}
        <AdeyAbebaSvg className="ada-float-gentle fixed top-16 right-6 hidden lg:block h-16 w-16 opacity-90 drop-shadow-[0_0_12px_rgba(250,204,21,0.6)]" />
        <svg
          viewBox="0 0 1440 90"
          preserveAspectRatio="none"
          className="fixed bottom-0 inset-x-0 h-16 w-full text-emerald-400/30"
        >
          <path
            d="M0 90V52C210 18 420 74 680 42C940 12 1190 66 1440 36V90H0Z"
            fill="currentColor"
          />
        </svg>
        <ThemeFloatingArtworkDock
          theme="enkutatash"
          icons={
            <>
              <AdeyAbebaSvg className="h-6 w-6" />
              <AdeyAbebaSvg className="h-5 w-5 opacity-90" />
            </>
          }
        />
      </div>
    );
  }

  if (theme === 'irreecha') {
    return (
      <div
        className="no-print pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
        aria-hidden="true"
      >
        {COQORSA_LEAVES.map((leaf, i) => (
          <div
            key={i}
            className="ada-ribbon-drift absolute -top-8"
            style={{
              left: leaf.left,
              animationDelay: leaf.delay,
              animationDuration: leaf.dur,
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2C7 7 5 14 12 22C19 14 17 7 12 2Z"
                fill={leaf.color}
                opacity="0.92"
              />
            </svg>
          </div>
        ))}
        <OdaaTreeSvg className="fixed top-16 right-6 hidden md:block h-20 w-20 opacity-85 drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]" />
        <div className="fixed -bottom-12 right-12 h-52 w-52">
          <div className="ada-water-ripple absolute inset-0 rounded-full border-[3px] border-teal-300/55" />
          <div
            className="ada-water-ripple absolute inset-6 rounded-full border-[3px] border-emerald-300/50"
            style={{animationDelay: '1.6s'}}
          />
          <div
            className="ada-water-ripple absolute inset-12 rounded-full border-2 border-teal-200/60"
            style={{animationDelay: '3.2s'}}
          />
        </div>
        <ThemeFloatingArtworkDock
          theme="irreecha"
          icons={
            <>
              <OdaaTreeSvg className="h-6 w-6" />
              <IrreechaGrassSvg className="h-6 w-6" />
            </>
          }
        />
      </div>
    );
  }

  if (theme === 'meskel') {
    return (
      <div
        className="no-print pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
        aria-hidden="true"
      >
        <div className="ada-dawn-pulse fixed inset-x-0 bottom-0 h-32 bg-[radial-gradient(ellipse_at_bottom,rgba(234,88,12,0.52),transparent_72%)]" />
        <MeskelFlameSvg className="ada-float-gentle fixed top-16 right-6 hidden lg:block h-16 w-16 opacity-90 drop-shadow-[0_0_14px_rgba(245,158,11,0.7)]" />
        {BONFIRE_EMBERS.map((ember, i) => (
          <div
            key={i}
            className="ada-ember-spark absolute bottom-0"
            style={{
              left: ember.left,
              animationDelay: ember.delay,
              animationDuration: ember.dur,
            }}
          >
            <div
              className="rounded-full bg-gradient-to-t from-orange-600 via-amber-300 to-yellow-100 shadow-[0_0_14px_#f97316]"
              style={{width: ember.size, height: ember.size}}
            />
          </div>
        ))}
        <ThemeFloatingArtworkDock
          theme="meskel"
          icons={
            <>
              <MeskelFlameSvg className="h-6 w-6" />
              <CalvaryCrossSvg className="h-5 w-5" />
            </>
          }
        />
      </div>
    );
  }

  if (theme === 'timket') {
    return (
      <div
        className="no-print pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
        aria-hidden="true"
      >
        {WATER_DROPLETS.map((drop, i) => (
          <div
            key={i}
            className="ada-droplet-fall absolute -top-6"
            style={{
              left: drop.left,
              animationDelay: drop.delay,
              animationDuration: drop.dur,
            }}
          >
            <svg width={drop.size} height={drop.size} viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2C12 2 5 10.5 5 15a7 7 0 0 0 14 0C19 10.5 12 2 12 2z"
                fill={i % 3 === 0 ? '#FACC15' : '#38BDF8'}
                opacity="0.88"
              />
            </svg>
          </div>
        ))}
        <div className="fixed -bottom-10 right-12 h-44 w-44">
          <div className="ada-water-ripple absolute inset-0 rounded-full border-[3px] border-sky-300/55" />
          <div
            className="ada-water-ripple absolute inset-6 rounded-full border-2 border-amber-300/60"
            style={{animationDelay: '1.8s'}}
          />
        </div>
        <TimketUmbrellaSvg className="ada-float-gentle fixed top-16 right-6 hidden lg:block h-16 w-16 opacity-90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]" />
        <ThemeFloatingArtworkDock
          theme="timket"
          icons={
            <>
              <TimketUmbrellaSvg className="h-6 w-6" />
              <CalvaryCrossSvg className="h-5 w-5" />
            </>
          }
        />
      </div>
    );
  }

  if (theme === 'genna') {
    return (
      <div
        className="no-print pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
        aria-hidden="true"
      >
        <div className="ada-dawn-pulse absolute inset-x-0 top-0 h-52 bg-gradient-to-b from-amber-400/28 to-transparent" />
        {RISING_MOTES.map((mote, i) => (
          <div
            key={i}
            className="ada-mote-rise absolute bottom-0"
            style={{
              left: mote.left,
              animationDelay: mote.delay,
              animationDuration: mote.dur,
            }}
          >
            <div
              className="rounded-full bg-gradient-to-t from-amber-500 via-amber-200 to-yellow-50 shadow-[0_0_14px_rgba(251,191,36,0.88)]"
              style={{width: mote.size, height: mote.size}}
            />
          </div>
        ))}
        <BieteGiyorgisPlanSvg className="fixed bottom-16 right-6 h-28 w-28 text-amber-200 opacity-30" />
        <GennaCandleSvg className="ada-float-gentle fixed top-16 right-6 hidden lg:block h-16 w-16 opacity-95 drop-shadow-[0_0_14px_rgba(245,158,11,0.65)]" />
        <ThemeFloatingArtworkDock
          theme="genna"
          icons={
            <>
              <GennaCandleSvg className="h-6 w-6" />
              <BieteGiyorgisPlanSvg className="h-5 w-5 text-amber-200" />
            </>
          }
        />
      </div>
    );
  }

  if (theme === 'eid') {
    return (
      <div
        className="no-print pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
        aria-hidden="true"
      >
        {TWINKLING_STARS.map((star, i) => (
          <div
            key={i}
            className="ada-star-twinkle fixed"
            style={{
              top: star.top,
              left: star.left,
              animationDelay: star.delay,
            }}
          >
            <svg width={star.size} height={star.size} viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z"
                fill="#FCD34D"
                className="drop-shadow-[0_0_6px_rgba(245,158,11,0.85)]"
              />
            </svg>
          </div>
        ))}
        <div className="fixed top-14 right-6 hidden md:flex items-start gap-5">
          <div className="ada-lantern-sway flex flex-col items-center">
            <div className="h-6 w-px bg-amber-300/80" />
            <EidLanternSvg className="h-11 w-11 drop-shadow-[0_0_14px_rgba(245,158,11,0.75)]" />
          </div>
          <div className="ada-lantern-sway flex flex-col items-center" style={{animationDelay: '1.2s'}}>
            <div className="h-10 w-px bg-amber-300/80" />
            <EidLanternSvg className="h-9 w-9 drop-shadow-[0_0_12px_rgba(245,158,11,0.65)]" />
          </div>
          <div className="ada-lantern-sway flex flex-col items-center" style={{animationDelay: '2.3s'}}>
            <div className="h-4 w-px bg-amber-300/75" />
            <EidLanternSvg className="h-8 w-8 opacity-90 drop-shadow-[0_0_10px_rgba(245,158,11,0.55)]" />
          </div>
        </div>
        <svg viewBox="0 0 260 64" className="fixed bottom-0 right-4 h-16 w-64 text-amber-300/40" fill="currentColor">
          <path d="M180 64V36c0-10 14-18 22-22 8 4 22 12 22 22v28h-44zm-32 0V20l5-10 5 10v44h-10zm88 0V24l4-9 4 9v40h-8z" />
          <path d="M40 16a10 10 0 1 0 10 14 11 11 0 0 1-10-14z" />
        </svg>
        <ThemeFloatingArtworkDock
          theme="eid"
          icons={
            <>
              <EidLanternSvg className="h-6 w-6" />
              <span className="text-base font-bold text-amber-300" aria-hidden="true">
                ☪
              </span>
            </>
          }
        />
      </div>
    );
  }

  // Adwa
  return (
    <div
      className="no-print pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
      aria-hidden="true"
    >
      {ADWA_TRICOLOR_RIBBONS.map((spark, i) => (
        <div
          key={i}
          className="ada-ribbon-drift absolute -top-6"
          style={{
            left: spark.left,
            animationDelay: spark.delay,
            animationDuration: spark.dur,
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 2L14.8 8.8L22 9.4L16.5 14L18.2 21L12 17.2L5.8 21L7.5 14L2 9.4L9.2 8.8L12 2Z"
              fill={spark.color}
              opacity="0.92"
            />
          </svg>
        </div>
      ))}
      <AdwaTricolorSvg className="ada-float-gentle fixed top-16 right-6 hidden lg:block h-16 w-16 opacity-90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]" />
      <svg
        viewBox="0 0 1440 80"
        preserveAspectRatio="none"
        className="fixed bottom-0 inset-x-0 h-16 w-full text-amber-300/20"
        fill="currentColor"
      >
        <path d="M0 80L140 34L270 64L430 20L610 68L790 26L980 62L1170 18L1340 58L1440 38V80H0Z" />
      </svg>
      <ThemeFloatingArtworkDock
        theme="adwa"
        icons={
          <>
            <AdwaTricolorSvg className="h-6 w-6" />
            <JebenaCoffeeSvg className="h-6 w-6" />
          </>
        }
      />
    </div>
  );
};
