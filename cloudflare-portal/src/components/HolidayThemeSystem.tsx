import React, {useEffect} from 'react';
import type {AdaView, HolidayTheme, LanguageCode} from '../types/ada';

export type HolidayBannerContext =
  | AdaView
  | 'portal-profile'
  | 'portal-payments'
  | 'portal-penalties'
  | 'portal-trips'
  | 'portal-aid';

export const ALL_HOLIDAY_THEMES: HolidayTheme[] = [
  'none',
  'christmas',
  'resurrection',
  'enkutatash',
  'irreecha',
  'meskel',
  'timket',
  'genna',
  'eid',
  'adwa',
];

export function resolveHolidayTheme(
  primary?: HolidayTheme,
  fallback?: HolidayTheme
): HolidayTheme {
  const val = primary && primary !== 'none' ? primary : fallback;
  if (
    val === 'christmas' ||
    val === 'resurrection' ||
    val === 'enkutatash' ||
    val === 'irreecha' ||
    val === 'meskel' ||
    val === 'timket' ||
    val === 'genna' ||
    val === 'eid' ||
    val === 'adwa'
  ) {
    return val;
  }
  return 'none';
}

/* =========================================================================
   AUTHENTIC CULTURAL & FESTIVE INLINE SVG ILLUSTRATIONS
   ========================================================================= */

/* 1. Christmas: Santa, Elf, Candy Cane, Stocking */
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
    <path
      d="M42 24a10 10 0 1 0-20 0v28"
      stroke="#FFFFFF"
      strokeWidth="9"
      strokeLinecap="round"
    />
    <path
      d="M42 24a10 10 0 1 0-20 0v28"
      stroke="#DC2626"
      strokeWidth="9"
      strokeLinecap="round"
      strokeDasharray="6 8"
    />
    <path d="M22 24v28" stroke="#16A34A" strokeWidth="2.5" strokeDasharray="3 11" />
  </svg>
);

export const StockingSvg: React.FC<{className?: string}> = ({className = 'h-7 w-7'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <path
      d="M22 14h20v20l8 7a7 7 0 0 1-5 12H26a8 8 0 0 1-8-8V14h4z"
      fill="#DC2626"
    />
    <rect x="19" y="10" width="26" height="9" rx="3.5" fill="#FFFFFF" />
    <path d="M20 44a8 8 0 0 0 8 8h4a8 8 0 0 0-12-8z" fill="#15803D" />
    <path d="M32 23l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z" fill="#FACC15" />
  </svg>
);

/* 2. Resurrection: Calvary Cross, Last Supper Chalice, Open Bible */
export const CalvaryCrossSvg: React.FC<{className?: string}> = ({className = 'h-8 w-8'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <circle cx="32" cy="24" r="19" fill="url(#calvaryDawn)" opacity="0.85" />
    <rect x="29.5" y="9" width="5" height="40" rx="1.5" fill="#FEF3C7" />
    <rect x="17" y="19" width="30" height="5" rx="1.5" fill="#FEF3C7" />
    <path d="M10 52c8-6 15-8 22-8s14 2 22 8H10z" fill="#78350F" />
    <defs>
      <radialGradient id="calvaryDawn" cx="50%" cy="50%" r="50%">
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

/* 3. Enkutatash: Blooming Adey Abeba Golden Daisy */
export const AdeyAbebaSvg: React.FC<{className?: string}> = ({className = 'h-8 w-8'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <ellipse cx="32" cy="14" rx="5.5" ry="11" fill="#FACC15" stroke="#EAB308" strokeWidth="0.8" />
    <ellipse cx="32" cy="50" rx="5.5" ry="11" fill="#FACC15" stroke="#EAB308" strokeWidth="0.8" />
    <ellipse cx="14" cy="32" rx="11" ry="5.5" fill="#FACC15" stroke="#EAB308" strokeWidth="0.8" />
    <ellipse cx="50" cy="32" rx="11" ry="5.5" fill="#FACC15" stroke="#EAB308" strokeWidth="0.8" />
    <ellipse cx="19" cy="19" rx="10" ry="5.5" transform="rotate(45 19 19)" fill="#FBBF24" stroke="#EAB308" strokeWidth="0.8" />
    <ellipse cx="45" cy="45" rx="10" ry="5.5" transform="rotate(45 45 45)" fill="#FBBF24" stroke="#EAB308" strokeWidth="0.8" />
    <ellipse cx="45" cy="19" rx="10" ry="5.5" transform="rotate(-45 45 19)" fill="#FBBF24" stroke="#EAB308" strokeWidth="0.8" />
    <ellipse cx="19" cy="45" rx="10" ry="5.5" transform="rotate(-45 19 45)" fill="#FBBF24" stroke="#EAB308" strokeWidth="0.8" />
    <circle cx="32" cy="32" r="6.5" fill="#78350F" />
    <circle cx="32" cy="32" r="4.5" fill="#B45309" />
    <circle cx="32" cy="32" r="2.5" fill="#FDE68A" opacity="0.85" />
  </svg>
);

/* 4. Irreecha: Fresh Sacred Coqorsa Grass Sheaf & Lake Peace */
export const IrreechaGrassSvg: React.FC<{className?: string}> = ({className = 'h-8 w-8'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <path d="M12 54C20 40 24 22 20 10c10 10 12 28 8 44H12z" fill="#15803D" />
    <path d="M32 54C30 36 34 20 32 8c8 12 8 30 4 46h-4z" fill="#22C55E" />
    <path d="M52 54C44 40 40 22 44 10c-10 10-12 28-8 44h16z" fill="#16A34A" />
    <path d="M22 40h20" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />
    <ellipse cx="32" cy="28" rx="3" ry="3" fill="#FACC15" />
    <circle cx="27" cy="20" r="1.8" fill="#38BDF8" opacity="0.9" />
    <circle cx="37" cy="22" r="1.8" fill="#38BDF8" opacity="0.9" />
    <path d="M10 56c12 2 32 2 44 0" stroke="#0D9488" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

/* 5. Meskel: Demera Bonfire Flame with True Cross atop */
export const MeskelFlameSvg: React.FC<{className?: string}> = ({className = 'h-8 w-8'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <rect x="29.5" y="6" width="5" height="20" rx="1" fill="#FEF08A" />
    <rect x="22" y="11" width="20" height="5" rx="1" fill="#FEF08A" />
    <path d="M32 18c6 10 16 18 16 28 0 10-7 16-16 16s-16-6-16-16c0-10 10-18 16-28z" fill="#EA580C" opacity="0.9" />
    <path d="M32 26c4 6 10 12 10 18 0 6-4 11-10 11s-10-5-10-11c0-6 6-12 10-18z" fill="#F59E0B" />
    <path d="M32 34c2.5 4 6 8 6 12 0 4-2.5 7-6 7s-6-3-6-7c0-4 3.5-8 6-12z" fill="#FEF08A" />
    <path d="M14 54l36 0" stroke="#78350F" strokeWidth="4.5" strokeLinecap="round" />
    <path d="M18 58l28 0" stroke="#451A03" strokeWidth="4" strokeLinecap="round" />
    <circle cx="46" cy="18" r="1.5" fill="#FDE047" />
    <circle cx="18" cy="22" r="1.5" fill="#F97316" />
  </svg>
);

/* 6. Timket: Debab Ceremonial Umbrella & Baptismal Waters */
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

/* 7. Genna: Lalibela Beeswax Tuwaf Candle & White Netela */
export const GennaCandleSvg: React.FC<{className?: string}> = ({className = 'h-8 w-8'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <rect x="29.5" y="8" width="5" height="34" rx="1.2" fill="#B45309" opacity="0.65" />
    <rect x="18" y="16" width="28" height="5" rx="1.2" fill="#B45309" opacity="0.65" />
    <circle cx="32" cy="18.5" r="9" stroke="#F59E0B" strokeWidth="1.5" opacity="0.65" fill="none" />
    <rect x="27" y="30" width="10" height="26" rx="2" fill="#FDE68A" stroke="#D97706" strokeWidth="1.2" />
    <path d="M29 36c2 1 4 1 6 0M29 44c2 1 4 1 6 0" stroke="#B45309" strokeWidth="1.2" />
    <path d="M32 30v-5" stroke="#78350F" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M32 17c3 3 4 5 4 7a4 4 0 1 1-8 0c0-2 1-4 4-7z" fill="#F59E0B" />
    <path d="M32 21c1.5 1.5 2 2.5 2 3.5a2 2 0 1 1-4 0c0-1 .5-2 2-3.5z" fill="#FEF08A" />
    <path d="M14 56h36" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
    <path d="M14 59h36" stroke="#DC2626" strokeWidth="1.2" strokeLinecap="round" strokeDasharray="3 3" />
  </svg>
);

/* 8. Eid: Ramadan & Eid Fanoos Lantern & Crescent Moon */
export const EidLanternSvg: React.FC<{className?: string}> = ({className = 'h-8 w-8'}) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    <circle cx="32" cy="8" r="4" stroke="#F59E0B" strokeWidth="1.8" fill="none" />
    <path d="M22 14h20l-3 7H25l-3-7z" fill="#D97706" />
    <path d="M25 21h14l4 19H21l4-19z" fill="#047857" stroke="#F59E0B" strokeWidth="1.5" />
    <ellipse cx="32" cy="30" rx="5" ry="6.5" fill="#FEF3C7" />
    <path d="M33 26a4 4 0 1 0 0 8 4.8 4.8 0 0 1 0-8z" fill="#065F46" />
    <polygon points="34,29 35,30 34,31 33,30" fill="#F59E0B" />
    <path d="M21 40h22l-2 8H23l-2-8z" fill="#B45309" />
    <rect x="20" y="48" width="24" height="4" rx="1" fill="#F59E0B" />
  </svg>
);

/* 9. Adwa: Pan-African Tricolor Shield & Roasted Buna Jebena */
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

/* =========================================================================
   HOLIDAY ATMOSPHERE OVERLAY (WITH AUTOMATIC HTML ROOT ATTRIBUTE BINDING)
   ========================================================================= */

const SNOWFLAKES = [
  {left: '3%', delay: '0s', dur: '11s', size: 14, variant: 'a'},
  {left: '9%', delay: '3.2s', dur: '14s', size: 18, variant: 'b'},
  {left: '16%', delay: '1.5s', dur: '12.5s', size: 12, variant: 'a'},
  {left: '23%', delay: '6s', dur: '15s', size: 20, variant: 'b'},
  {left: '31%', delay: '2.1s', dur: '10.5s', size: 15, variant: 'a'},
  {left: '39%', delay: '4.8s', dur: '13s', size: 17, variant: 'b'},
  {left: '47%', delay: '0.8s', dur: '12s', size: 13, variant: 'a'},
  {left: '55%', delay: '5.5s', dur: '14.5s', size: 19, variant: 'b'},
  {left: '63%', delay: '1.9s', dur: '11.5s', size: 14, variant: 'a'},
  {left: '71%', delay: '4.1s', dur: '13.5s', size: 18, variant: 'b'},
  {left: '79%', delay: '0.4s', dur: '12s', size: 16, variant: 'a'},
  {left: '86%', delay: '3.7s', dur: '10s', size: 14, variant: 'b'},
  {left: '93%', delay: '2.6s', dur: '13s', size: 18, variant: 'a'},
  {left: '97%', delay: '6.4s', dur: '15s', size: 12, variant: 'b'},
];

const DAISY_PETALS = [
  {left: '5%', delay: '0.5s', dur: '12s', size: 16},
  {left: '18%', delay: '3.1s', dur: '14s', size: 20},
  {left: '33%', delay: '1.2s', dur: '11s', size: 15},
  {left: '52%', delay: '4.5s', dur: '13s', size: 18},
  {left: '70%', delay: '2.0s', dur: '15s', size: 16},
  {left: '85%', delay: '5.2s', dur: '10.5s', size: 19},
  {left: '94%', delay: '1.8s', dur: '13.5s', size: 14},
];

const BONFIRE_EMBERS = [
  {left: '8%', delay: '0.2s', dur: '7s', size: 8},
  {left: '22%', delay: '2.4s', dur: '8.5s', size: 11},
  {left: '42%', delay: '1.1s', dur: '6.5s', size: 9},
  {left: '58%', delay: '3.6s', dur: '9s', size: 12},
  {left: '76%', delay: '0.8s', dur: '7.5s', size: 8},
  {left: '91%', delay: '2.8s', dur: '8s', size: 10},
];

export const HolidayAtmosphereOverlay: React.FC<{theme: HolidayTheme}> = ({theme}) => {
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-holiday-theme', theme || 'none');
    }
  }, [theme]);

  if (theme === 'none') return null;

  if (theme === 'christmas') {
    return (
      <div
        className="no-print pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
        aria-hidden="true"
      >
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
              className="text-sky-200/85 drop-shadow-[0_1px_3px_rgba(15,23,42,0.35)] dark:text-white/80"
            >
              <path
                d="M12 2v20M4.93 7l14.14 10M19.07 7L4.93 17M9 4l3 3 3-3M9 20l3-3 3 3"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </div>
        ))}
        <div className="ada-float-gentle hidden sm:flex items-center gap-1.5 fixed bottom-3 right-3 rounded-2xl border border-red-400/40 bg-gradient-to-r from-red-900/85 via-red-800/85 to-emerald-900/85 px-3 py-1.5 shadow-lg backdrop-blur-xs">
          <SantaBadgeSvg className="h-6 w-6" />
          <CandyCaneSvg className="h-5 w-5" />
          <StockingSvg className="h-5 w-5" />
          <ElfBadgeSvg className="h-6 w-6" />
        </div>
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
            <AdeyAbebaSvg className="h-4 w-4 drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)]" />
          </div>
        ))}
        <div className="ada-float-gentle hidden sm:flex items-center gap-2 fixed bottom-3 right-3 rounded-2xl border border-yellow-400/50 bg-gradient-to-r from-[#122B17]/90 via-[#1C4224]/90 to-[#122B17]/90 px-3 py-1.5 shadow-lg backdrop-blur-xs text-amber-200">
          <AdeyAbebaSvg className="h-6 w-6" />
          <span className="font-display text-xs font-bold text-yellow-300">Enkutatash · መስከረም 1</span>
        </div>
      </div>
    );
  }

  if (theme === 'meskel') {
    return (
      <div
        className="no-print pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
        aria-hidden="true"
      >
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
              className="rounded-full bg-gradient-to-t from-orange-500 via-amber-300 to-yellow-100 shadow-[0_0_8px_#f97316]"
              style={{width: ember.size, height: ember.size}}
            />
          </div>
        ))}
        <div className="ada-float-gentle hidden sm:flex items-center gap-2 fixed bottom-3 right-3 rounded-2xl border border-orange-400/50 bg-gradient-to-r from-[#260C05]/90 via-[#3C160B]/90 to-[#260C05]/90 px-3 py-1.5 shadow-lg backdrop-blur-xs text-amber-200">
          <MeskelFlameSvg className="h-6 w-6" />
          <span className="font-display text-xs font-bold text-orange-300">Meskel Demera · ደመራ</span>
        </div>
      </div>
    );
  }

  if (theme === 'irreecha') {
    return (
      <div
        className="no-print pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
        aria-hidden="true"
      >
        <div className="ada-glow-orb absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-emerald-400/18 via-teal-500/8 to-transparent" />
        <div className="ada-float-gentle hidden sm:flex items-center gap-2 fixed bottom-3 right-3 rounded-2xl border border-emerald-400/50 bg-gradient-to-r from-[#071F17]/90 via-[#133D2D]/90 to-[#071F17]/90 px-3 py-1.5 shadow-lg backdrop-blur-xs text-emerald-200">
          <IrreechaGrassSvg className="h-6 w-6" />
          <span className="font-display text-xs font-bold text-emerald-300">Irreechaa · Hora Arsadii</span>
        </div>
      </div>
    );
  }

  if (theme === 'timket') {
    return (
      <div
        className="no-print pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
        aria-hidden="true"
      >
        <div className="ada-glow-orb absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-blue-400/20 via-sky-500/8 to-transparent" />
        <div className="ada-float-gentle hidden sm:flex items-center gap-2 fixed bottom-3 right-3 rounded-2xl border border-sky-400/50 bg-gradient-to-r from-[#061327]/90 via-[#102B5A]/90 to-[#061327]/90 px-3 py-1.5 shadow-lg backdrop-blur-xs text-sky-200">
          <TimketUmbrellaSvg className="h-6 w-6" />
          <span className="font-display text-xs font-bold text-sky-300">Timket · Epiphany · ጥምቀት</span>
        </div>
      </div>
    );
  }

  if (theme === 'genna') {
    return (
      <div
        className="no-print pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
        aria-hidden="true"
      >
        <div className="ada-dawn-pulse absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-amber-400/15 via-yellow-500/6 to-transparent" />
        <div className="ada-float-gentle hidden sm:flex items-center gap-2 fixed bottom-3 right-3 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-[#191410]/90 via-[#33261C]/90 to-[#191410]/90 px-3 py-1.5 shadow-lg backdrop-blur-xs text-amber-200">
          <GennaCandleSvg className="h-6 w-6" />
          <span className="font-display text-xs font-bold text-amber-300">Genna · Lalibela · ታኅሣሥ 29</span>
        </div>
      </div>
    );
  }

  if (theme === 'eid') {
    return (
      <div
        className="no-print pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
        aria-hidden="true"
      >
        <div className="ada-glow-orb absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-emerald-500/18 via-amber-400/8 to-transparent" />
        <div className="ada-float-gentle hidden sm:flex items-center gap-2 fixed bottom-3 right-3 rounded-2xl border border-emerald-400/50 bg-gradient-to-r from-[#041811]/90 via-[#0E3B2A]/90 to-[#041811]/90 px-3 py-1.5 shadow-lg backdrop-blur-xs text-emerald-200">
          <EidLanternSvg className="h-6 w-6" />
          <span className="font-display text-xs font-bold text-emerald-300">Eid Mubarak · ኢድ ሙባረክ</span>
        </div>
      </div>
    );
  }

  if (theme === 'adwa') {
    return (
      <div
        className="no-print pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
        aria-hidden="true"
      >
        <div className="ada-dawn-pulse absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-amber-500/15 via-emerald-600/8 to-transparent" />
        <div className="ada-float-gentle hidden sm:flex items-center gap-2 fixed bottom-3 right-3 rounded-2xl border border-yellow-400/50 bg-gradient-to-r from-[#16120E]/90 via-[#2E241C]/90 to-[#16120E]/90 px-3 py-1.5 shadow-lg backdrop-blur-xs text-amber-200">
          <AdwaTricolorSvg className="h-6 w-6" />
          <span className="font-display text-xs font-bold text-amber-300">Adwa Victory · የካቲት 23</span>
        </div>
      </div>
    );
  }

  // Fallback / Resurrection
  return (
    <div
      className="no-print pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
      aria-hidden="true"
    >
      <div className="ada-dawn-pulse absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-amber-300/18 via-amber-100/8 to-transparent dark:from-amber-500/12 dark:via-amber-400/5" />
      <div className="ada-float-gentle hidden sm:flex items-center gap-1.5 fixed bottom-3 right-3 rounded-2xl border border-amber-400/45 bg-gradient-to-r from-[#2D1810]/85 via-[#4A2511]/85 to-[#78350F]/85 px-3 py-1.5 shadow-lg backdrop-blur-xs">
        <CalvaryCrossSvg className="h-6 w-6" />
        <LastSupperChaliceSvg className="h-5 w-5" />
        <OpenBibleSvg className="h-5 w-5" />
      </div>
    </div>
  );
};

/* =========================================================================
   TRILINGUAL THEME COPY (ENGLISH, AMHARIC, AFAN OROMO)
   ========================================================================= */

export interface ThemeMetaCopy {
  name: string;
  seasonBadge: string;
  bannerTitle: string;
  bannerSub: string;
  quote?: string;
  gradientClass: string;
  borderClass: string;
}

export function getThemeBannerMeta(
  theme: HolidayTheme,
  context: HolidayBannerContext,
  lang: LanguageCode = 'en'
): ThemeMetaCopy {
  const isAm = lang === 'am';
  const isOm = lang === 'om';

  switch (theme) {
    case 'christmas':
      return {
        name: isAm ? 'የገና በዓል (ዌስተርን)' : isOm ? 'Ayyaana Qillee' : 'Western Christmas',
        seasonBadge: isAm ? 'የገና በዓል' : isOm ? 'Kilaastimaas' : 'Christmas Edition',
        bannerTitle: isAm
          ? 'የሳንታና የኤልቭስ ማኅበር ማውጫ · የገና በረከት'
          : isOm
            ? 'Galmee Miseensotaa fi Ayyaana Qillee'
            : "Santa's Heavy Truck Guild & Elves' Festive Registry",
        bannerSub: isAm
          ? 'በረዶ፣ ከረሜላና የበዓል ስጦታ ለእያንዳንዱ የከባድ መኪና አሽከርካሪ ቤተሰብ'
          : isOm
            ? 'Baga ayyaana Qilleetin nagaan geessan, eebbi maatii keessaniif haa baayʼatu'
            : 'Snowflakes, Candy-Canes & Stocking Blessings for Every Heavy Truck Driver Family',
        quote: isAm ? 'ሰላም በምድር ለሰውም በጎ ፈቃድ!' : isOm ? 'Nagaan lafarra haa taʼu!' : 'Peace on earth and goodwill to all!',
        gradientClass: 'bg-gradient-to-r from-[#7F1D1D] via-[#991B1B] to-[#065F46]',
        borderClass: 'border-red-400/70',
      };

    case 'enkutatash':
      return {
        name: isAm ? 'እንቁጣጣሽ · አዲስ ዓመት' : isOm ? 'Ayyaana Enquxaaxash · Bara Haaraa' : 'Enkutatash · New Year',
        seasonBadge: isAm ? 'መስከረም 1' : isOm ? 'Fulbaana 1' : 'Meskerem 1',
        bannerTitle: isAm
          ? 'እንቁጣጣሽ · እንኳን ለአዲሱ የኢትዮጵያ ዓመት በሰላም አደረሳችሁ'
          : isOm
            ? 'Baga Bara Haaraa Itoophiyaatiin Isin Gaʼe · Enquxaaxash'
            : 'Enkutatash · Happy Ethiopian New Year (Meskerem 1)',
        bannerSub: isAm
          ? 'አደይ አበባ በየሜዳው ፈክቷል፤ ለአዳማ ከባድ መኪና አሽከርካሪዎች የብልጽግናና የሰላም ዘመን ይሁንልን'
          : isOm
            ? 'Abaaboon Adey Abeba hundi daraaree jira; bara nagaa fi badhaadhinaa isiniif haa taʼu'
            : 'Adey Abeba daisies in full golden bloom; ushering in peace and harvest for our Adama fleet',
        quote: isAm ? 'እንኳን አደረሳችሁ · አዲስ ተስፋና ብርሃን' : isOm ? 'Baga geessan · Abdii haaraa' : 'Golden blossoms of renewal & unity',
        gradientClass: 'bg-gradient-to-r from-[#0F2213] via-[#1C4224] to-[#0A1A0E]',
        borderClass: 'border-yellow-400/70',
      };

    case 'irreecha':
      return {
        name: isAm ? 'ኢሬቻ · የምስጋናና የሰላም በዓል' : isOm ? 'Ayyaana Irreechaa · Galata Waaqaa' : 'Irreecha · Thanksgiving',
        seasonBadge: isAm ? 'ሆራ አርሰዲ' : isOm ? 'Hora Arsadii' : 'Hora Arsadii',
        bannerTitle: isAm
          ? 'ኢሬቻ · ለፈጣሪ ምስጋና የሚቀርብበት የሰላምና የእርቅ በዓል'
          : isOm
            ? 'Irreechaa Malkaa fi Hora Arsadii · Galata Waaqaa fi Nagaa'
            : 'Irreecha · Sacred Oromo Thanksgiving at Hora Arsadii',
        bannerSub: isAm
          ? 'በኮቆርሳ ለምለም ሳርና በውኃ ምርቃት ወንድማማችነትና ፍቅር የደመቀበት የአዳማ ኩራት'
          : isOm
            ? 'Coqorsa jiidhaan, bishaan malkaatin nagaa fi tokkummaan kan itti eebbifamu'
            : 'Coqorsa grass, tranquil waters, and prayers of peace, unity, and brotherhood',
        quote: isAm ? 'ሰላም፣ እርቅና ልማት ለሁላችን!' : isOm ? 'Nagaa, tokkummaa fi jaalala!' : 'Peace, reconciliation, and divine gratitude',
        gradientClass: 'bg-gradient-to-r from-[#071F17] via-[#133D2D] to-[#061812]',
        borderClass: 'border-emerald-400/70',
      };

    case 'meskel':
      return {
        name: isAm ? 'መስቀልና ደመራ' : isOm ? 'Ayyaana Masqalaa fi Daameraa' : 'Meskel & Demera',
        seasonBadge: isAm ? 'ደመራ' : isOm ? 'Daameraa' : 'Demera Bonfire',
        bannerTitle: isAm
          ? 'መስቀል · የመስቀል ደመራ የብርሃንና የድል በዓል'
          : isOm
            ? 'Ayyaana Masqalaa · Ibsaa Daameraa fi Eebba Fannoo'
            : 'Meskel · Finding of the True Cross & Demera Flame',
        bannerSub: isAm
          ? 'የደመራው እሳት ወገግታና ፍሙ በጎዳናችን ላይ ሰላምና ደህንነትን ያብራልን'
          : isOm
            ? 'Qaanqeen daameraa ifee karaa konkolaachistoota keenyaa haa eebbisu'
            : 'Ascending Demera embers illuminating safety and brotherly fellowship on every road',
        quote: isAm ? 'እንኳን ለመስቀል በዓል በሰላም አደረሳችሁ!' : isOm ? 'Baga ayyaana Masqalaatin geessan!' : 'Glory, illumination, and truth',
        gradientClass: 'bg-gradient-to-r from-[#200B05] via-[#3C160B] to-[#170603]',
        borderClass: 'border-orange-400/70',
      };

    case 'timket':
      return {
        name: isAm ? 'ጥምቀት · ኤጲፋንያ' : isOm ? 'Ayyaana Cuuphaa' : 'Timket · Epiphany',
        seasonBadge: isAm ? 'ጥምቀት' : isOm ? 'Cuuphaa' : 'Royal Epiphany',
        bannerTitle: isAm
          ? 'ጥምቀት · የተባረከው የባሕረ ጥምቀትና የደባብ በዓል'
          : isOm
            ? 'Ayyaana Cuuphaa · Yaaʼii Bishaanii fi Eebba Waaqaa'
            : 'Timket · Ethiopian Epiphany & Royal Baptismal Waters',
        bannerSub: isAm
          ? 'የካህናት ዝማሬ፣ የደባብ ጃንጥላዎች ድምቀትና የተረጨው የተቀደሰ ውኃ ሰላም ያድለን'
          : isOm
            ? 'Bishaan cuuphaa eebbifamaa, faarfannaa fi kabaja ayyaana cuuphaatin baga geessan'
            : 'Debab ceremonial umbrellas, sacred baptismal waters, and peaceful fellowship',
        quote: isAm ? 'መልካም የጥምቀት በዓል!' : isOm ? 'Baga ayyaana Cuuphaatin geessan!' : 'Renewal by living waters',
        gradientClass: 'bg-gradient-to-r from-[#061327] via-[#102B5A] to-[#040C1A]',
        borderClass: 'border-blue-400/70',
      };

    case 'genna':
      return {
        name: isAm ? 'የገና በዓል (ታኅሣሥ 29)' : isOm ? 'Ayyaana Qillee Itoophiyaa' : 'Ethiopian Genna',
        seasonBadge: isAm ? 'ታኅሣሥ 29' : isOm ? 'Muddee 29' : 'Tahsas 29',
        bannerTitle: isAm
          ? 'የገና በዓል (ታኅሣሥ 29) · የላሊበላ ገዳም የጧፍ ብርሃን'
          : isOm
            ? 'Ayyaana Qillee Itoophiyaa · Dhaloota Gooftaa'
            : 'Ethiopian Genna · Orthodox Christmas at Lalibela',
        bannerSub: isAm
          ? 'በንጹሕ ነጭ ነጠላና በሚያበራው የጧፍ ሻማ የታጀበ የበረከትና የፍቅር በዓል'
          : isOm
            ? 'Uffata aadaa adii fi ibsaa xuwaafiitiin dhaloota kabajna'
            : 'Sacred beeswax tuwaf candles, rock-hewn Lalibela sanctuary, and netela reverence',
        quote: isAm ? 'እንኳን ለብርሃነ ልደቱ አደረሳችሁ!' : isOm ? 'Baga dhaloota Gooftaatiin geessan!' : 'Light shining in the sanctuary',
        gradientClass: 'bg-gradient-to-r from-[#191410] via-[#33261C] to-[#120E0B]',
        borderClass: 'border-amber-400/70',
      };

    case 'eid':
      return {
        name: isAm ? 'ረመዳንና ኢድ ሙባረክ' : isOm ? 'Ramadaana fi Iid Mubaarak' : 'Ramadan & Eid',
        seasonBadge: isAm ? 'ኢድ ሙባረክ' : isOm ? 'Iid Mubaarak' : 'Eid Mubarak',
        bannerTitle: isAm
          ? 'ረመዳንና ኢድ ሙባረክ · የተባረከው የበጎ አድራጎትና የሰላም በዓል'
          : isOm
            ? 'Ayyaana Iid Mubaarak · Tokkummaa fi Arjummaa'
            : 'Ramadan & Eid Mubarak · Sacred Crescent & Fanoos Lanterns',
        bannerSub: isAm
          ? 'የሚያበሩ የፋኑስ መብራቶች፣ ጾምና ምጽዋት፣ የአሽከርካሪዎች ማኅበር አንድነት በረከት'
          : isOm
            ? 'Ibsaa faanuusii, soomaa fi gargaarsa obbolummaa guutuu waliin'
            : 'Gilded brass fanoos lanterns, generosity, fasting virtues, and joyful brotherhood',
        quote: isAm ? 'ኢድ ሙባረክ · የተባረከ በዓል!' : isOm ? 'Baga ayyaana Iiditiin geessan!' : 'Taqabbalallahu minna wa minkum',
        gradientClass: 'bg-gradient-to-r from-[#041811] via-[#0E3B2A] to-[#020F0A]',
        borderClass: 'border-emerald-400/70',
      };

    case 'adwa':
      return {
        name: isAm ? 'የዓድዋ ድል (የካቲት 23)' : isOm ? 'Injifannoo Aduwaa' : 'Victory of Adwa',
        seasonBadge: isAm ? 'የካቲት 23' : isOm ? 'Guraandhala 23' : 'Yekatit 23',
        bannerTitle: isAm
          ? 'የዓድዋ ድል በዓል (የካቲት 23) · የኢትዮጵያ ኩራትና የነጻነት ሰንደቅ'
          : isOm
            ? 'Guyyaa Injifannoo Aduwaa · Gootummaa fi Tokkummaa'
            : 'Victory of Adwa & Ethiopian Pride (Yekatit 23)',
        bannerSub: isAm
          ? 'የአረንጓዴ፣ ቢጫና ቀይ ሰንደቅ ክብር፣ የተቆላ ቡና ጀበና መዓዛና የጀግኖች ታሪክ'
          : isOm
            ? 'Alaabaa keenya, aadaa bunaa fi gootummaa abbootii keenyaa haa yaadannu'
            : 'Pan-African tricolor flags, aromatic roast buna coffee, and indomitable unity',
        quote: isAm ? 'ክብር ለዓድዋ ጀግኖች!' : isOm ? 'Ulfina gootota Aduwaatiif!' : 'Sovereignty, valor, and enduring dignity',
        gradientClass: 'bg-gradient-to-r from-[#16120E] via-[#2E241C] to-[#0F0C09]',
        borderClass: 'border-yellow-400/70',
      };

    case 'resurrection':
    default:
      return {
        name: isAm ? "ትንሣኤ / ፋሲካ" : isOm ? "Du'aa Ka'uu Kiristoos" : "Christ's Resurrection",
        seasonBadge: isAm ? 'ትንሣኤ' : isOm ? 'Faasikaa' : 'Holy Easter',
        bannerTitle: isAm
          ? 'ትንሣኤ · ክርስቶስ ተነሥቷል! የትንሣኤ ብርሃንና የሕይወት ቃል'
          : isOm
            ? "Du'aa Ka'uu Kiristoos · Kiristoos Ka'eera!"
            : "Christ Is Risen · The Resurrection & Covenant Life",
        bannerSub: isAm
          ? 'በቀራንዮ መስቀል ፍቅር፣ በመጨረሻው ራት ኅብረትና በቅዱስ መጽሐፍ ቃል የተመራ ማኅበር'
          : isOm
            ? 'Fannoo Qaraaniyootti, hirmaannaa maaddii fi sagalee Macaafa Qulqulluutiin'
            : 'Guided by the Cross of Calvary, Last Supper covenant, and Holy Scripture truth',
        quote: isAm
          ? '«ትንሣኤና ሕይወት እኔ ነኝ፤ የሚያምንብኝ ቢሞት እንኳ በሕይወት ይኖራል።» — ዮሐንስ 11:25'
          : isOm
            ? '«Ani duʼaa kaʼuu fi jireenya; namni anatti amanu yoo duʼe iyyuu ni jiraata.» — Yohannis 11:25'
            : '"I am the resurrection and the life. Whoever believes in me will live." — John 11:25',
        gradientClass: 'bg-gradient-to-r from-[#2D1810] via-[#4A2511] to-[#78350F]',
        borderClass: 'border-amber-400/70',
      };
  }
}

/* =========================================================================
   HOLIDAY VIEW BANNER COMPONENT
   ========================================================================= */

export const HolidayViewBanner: React.FC<{
  theme: HolidayTheme;
  context: HolidayBannerContext;
  lang?: LanguageCode;
}> = ({theme, context, lang = 'en'}) => {
  if (theme === 'none') return null;

  const meta = getThemeBannerMeta(theme, context, lang);

  const renderLeftEmblem = () => {
    switch (theme) {
      case 'christmas':
        return <SantaBadgeSvg className="h-8 w-8" />;
      case 'enkutatash':
        return <AdeyAbebaSvg className="h-8 w-8" />;
      case 'irreecha':
        return <IrreechaGrassSvg className="h-8 w-8" />;
      case 'meskel':
        return <MeskelFlameSvg className="h-8 w-8" />;
      case 'timket':
        return <TimketUmbrellaSvg className="h-8 w-8" />;
      case 'genna':
        return <GennaCandleSvg className="h-8 w-8" />;
      case 'eid':
        return <EidLanternSvg className="h-8 w-8" />;
      case 'adwa':
        return <AdwaTricolorSvg className="h-8 w-8" />;
      case 'resurrection':
      default:
        return context === 'mutual-aid' || context === 'ledger' || context === 'payments' ? (
          <LastSupperChaliceSvg className="h-8 w-8" />
        ) : (
          <CalvaryCrossSvg className="h-8 w-8" />
        );
    }
  };

  const renderRightAccents = () => {
    switch (theme) {
      case 'christmas':
        return (
          <>
            <ElfBadgeSvg className="h-5 w-5" />
            <CandyCaneSvg className="h-5 w-5" />
            <StockingSvg className="h-5 w-5" />
          </>
        );
      case 'enkutatash':
        return (
          <>
            <AdeyAbebaSvg className="h-5 w-5" />
            <AdeyAbebaSvg className="h-4 w-4 opacity-80" />
          </>
        );
      case 'irreecha':
        return (
          <>
            <IrreechaGrassSvg className="h-5 w-5" />
            <AdeyAbebaSvg className="h-4 w-4" />
          </>
        );
      case 'meskel':
        return (
          <>
            <MeskelFlameSvg className="h-5 w-5" />
            <CalvaryCrossSvg className="h-4 w-4" />
          </>
        );
      case 'timket':
        return (
          <>
            <TimketUmbrellaSvg className="h-5 w-5" />
            <CalvaryCrossSvg className="h-4 w-4" />
          </>
        );
      case 'genna':
        return (
          <>
            <GennaCandleSvg className="h-5 w-5" />
            <OpenBibleSvg className="h-4 w-4" />
          </>
        );
      case 'eid':
        return (
          <>
            <EidLanternSvg className="h-5 w-5" />
            <span className="text-amber-300 font-bold">☪</span>
          </>
        );
      case 'adwa':
        return (
          <>
            <AdwaTricolorSvg className="h-5 w-5" />
            <span className="text-xs font-mono font-bold text-yellow-300">1896</span>
          </>
        );
      case 'resurrection':
      default:
        return (
          <>
            <CalvaryCrossSvg className="h-5 w-5" />
            <LastSupperChaliceSvg className="h-5 w-5" />
            <OpenBibleSvg className="h-5 w-5" />
          </>
        );
    }
  };

  return (
    <div className={`no-print mb-5 overflow-hidden rounded-2xl border ${meta.borderClass} shadow-md`}>
      <div className="holiday-gold-stripe h-1.5 w-full" />
      <div className={`relative overflow-hidden ${meta.gradientClass} px-4 py-3.5 text-white sm:px-5`}>
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/10 backdrop-blur-xs">
              {renderLeftEmblem()}
            </div>
            <div className="min-w-0">
              <p className="font-display text-xs font-extrabold tracking-wide text-amber-200 sm:text-sm">
                {meta.bannerTitle}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-amber-100/90 line-clamp-2">
                {meta.bannerSub}
              </p>
              {meta.quote && (
                <p className="mt-1 font-serif text-[11px] italic text-amber-200/95">
                  {meta.quote}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/20 bg-black/30 px-3 py-1.5 backdrop-blur-xs shrink-0">
            {renderRightAccents()}
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-200">
              {meta.seasonBadge}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
   HOLIDAY LOGIN SHOWCASE COMPONENT
   ========================================================================= */

export const HolidayLoginShowcase: React.FC<{
  theme: HolidayTheme;
  lang?: LanguageCode;
}> = ({theme, lang = 'en'}) => {
  if (theme === 'none') return null;

  const meta = getThemeBannerMeta(theme, 'overview', lang);

  const renderEmblem = () => {
    switch (theme) {
      case 'christmas':
        return <SantaBadgeSvg className="h-7 w-7 shrink-0" />;
      case 'enkutatash':
        return <AdeyAbebaSvg className="h-7 w-7 shrink-0" />;
      case 'irreecha':
        return <IrreechaGrassSvg className="h-7 w-7 shrink-0" />;
      case 'meskel':
        return <MeskelFlameSvg className="h-7 w-7 shrink-0" />;
      case 'timket':
        return <TimketUmbrellaSvg className="h-7 w-7 shrink-0" />;
      case 'genna':
        return <GennaCandleSvg className="h-7 w-7 shrink-0" />;
      case 'eid':
        return <EidLanternSvg className="h-7 w-7 shrink-0" />;
      case 'adwa':
        return <AdwaTricolorSvg className="h-7 w-7 shrink-0" />;
      case 'resurrection':
      default:
        return <CalvaryCrossSvg className="h-7 w-7 shrink-0" />;
    }
  };

  return (
    <div className={`relative overflow-hidden border-b ${meta.borderClass} ${meta.gradientClass} px-4 py-3 text-white`}>
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {renderEmblem()}
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
              {meta.name}
            </p>
            <p className="truncate text-[10px] text-amber-100">
              {meta.bannerSub}
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-md border border-white/20 bg-black/30 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-amber-300">
          {meta.seasonBadge}
        </span>
      </div>
    </div>
  );
};

/* =========================================================================
   HOLIDAY SIDEBAR CARD COMPONENT
   ========================================================================= */

export const HolidaySidebarCard: React.FC<{
  theme: HolidayTheme;
  lang?: LanguageCode;
}> = ({theme, lang = 'en'}) => {
  if (theme === 'none') return null;

  const meta = getThemeBannerMeta(theme, 'settings', lang);

  const renderIcon = () => {
    switch (theme) {
      case 'christmas':
        return <SantaBadgeSvg className="h-6 w-6 shrink-0" />;
      case 'enkutatash':
        return <AdeyAbebaSvg className="h-6 w-6 shrink-0" />;
      case 'irreecha':
        return <IrreechaGrassSvg className="h-6 w-6 shrink-0" />;
      case 'meskel':
        return <MeskelFlameSvg className="h-6 w-6 shrink-0" />;
      case 'timket':
        return <TimketUmbrellaSvg className="h-6 w-6 shrink-0" />;
      case 'genna':
        return <GennaCandleSvg className="h-6 w-6 shrink-0" />;
      case 'eid':
        return <EidLanternSvg className="h-6 w-6 shrink-0" />;
      case 'adwa':
        return <AdwaTricolorSvg className="h-6 w-6 shrink-0" />;
      case 'resurrection':
      default:
        return <CalvaryCrossSvg className="h-6 w-6 shrink-0" />;
    }
  };

  return (
    <div className={`mx-3 mb-3 overflow-hidden rounded-xl border ${meta.borderClass} ${meta.gradientClass} text-white shadow-sm`}>
      <div className="holiday-gold-stripe h-1 w-full" />
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          {renderIcon()}
          <div className="min-w-0">
            <p className="truncate text-[10px] font-extrabold uppercase tracking-wide text-amber-200">
              {meta.name}
            </p>
            <p className="truncate text-[10px] text-amber-100/90">
              {meta.seasonBadge}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
