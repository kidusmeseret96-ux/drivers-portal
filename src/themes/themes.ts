import type {HolidayTheme} from '../types/ada';

export const THEME_STORAGE_KEY = 'routeledger_holiday_theme';
export const THEME_ANIMATIONS_PAUSED_KEY = 'routeledger_theme_animations_paused';
export const THEME_FONT_LINK_ID = 'ada-theme-google-fonts';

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

export interface ThemeCssVariables {
  '--bg-main': string;
  '--bg-card': string;
  '--bg-infobox': string;
  '--card-top-accent': string;
  '--bg-sidebar': string;
  '--bg-header': string;
  '--text-primary': string;
  '--text-muted': string;
  '--canvas-text': string;
  '--canvas-muted': string;
  '--accent-primary': string;
  '--accent-secondary': string;
  '--font-heading': string;
  '--font-body': string;
  '--font-ethiopic': string;
  '--card-border': string;
}

export interface ThemeArtworkSpec {
  heroImage?: string;
  emblemImage?: string;
  alt: string;
}

export const THEME_ARTWORK: Record<HolidayTheme, ThemeArtworkSpec> = {
  none: {
    alt: 'Adama Heavy Truck Drivers Association official fleet emblem',
  },
  christmas: {
    heroImage: '/themes/christmas_hero.jpg',
    emblemImage: '/themes/christmas_emblem.jpg',
    alt: 'Santa Claus, Christmas elves, stockings, and glowing winter hearth',
  },
  resurrection: {
    heroImage: '/themes/resurrection_calvary.jpg',
    emblemImage: '/themes/resurrection_supper.jpg',
    alt: 'Calvary Cross dawn sunrise and Last Supper covenant table',
  },
  enkutatash: {
    heroImage: '/themes/enkutatash_hero.jpg',
    emblemImage: '/themes/enkutatash_hero.jpg',
    alt: 'Ethiopian highlands blooming with golden yellow Adey Abeba daisies at sunrise',
  },
  irreecha: {
    heroImage: '/themes/irreecha_hero.jpg',
    emblemImage: '/themes/irreecha_hero.jpg',
    alt: 'Sacred Odaa sycamore tree and fresh green Coqorsa beside Lake Hora Arsadii',
  },
  meskel: {
    heroImage: '/themes/meskel_hero.jpg',
    emblemImage: '/themes/meskel_hero.jpg',
    alt: 'Blazing Demera bonfire crowned with a glowing Ethiopian Meskel Cross under starry sky',
  },
  timket: {
    heroImage: '/themes/timket_hero.jpg',
    emblemImage: '/themes/timket_hero.jpg',
    alt: 'Royal embroidered Debab umbrellas beside shimmering Timket baptismal waters',
  },
  genna: {
    heroImage: '/themes/genna_hero.jpg',
    emblemImage: '/themes/genna_hero.jpg',
    alt: 'Carved monolithic Lalibela sanctuary and beeswax Tuwaf candlelight',
  },
  eid: {
    heroImage: '/themes/eid_hero.jpg',
    emblemImage: '/themes/eid_hero.jpg',
    alt: 'Glowing brass Fanoos lanterns and golden Hilal crescent moon over emerald sky',
  },
  adwa: {
    heroImage: '/themes/adwa_hero.jpg',
    emblemImage: '/themes/adwa_hero.jpg',
    alt: 'Adwa highland peaks at golden hour with traditional Jebena buna coffee ceremony',
  },
};

export interface ThemeFontPairing {
  headingLabel: string;
  bodyLabel: string;
  ethiopicLabel: 'Noto Sans Ethiopic' | 'Noto Serif Ethiopic';
  googleFontFamilies: string[];
}

export interface ThemeDefinition {
  id: HolidayTheme;
  englishName: string;
  amharicName: string;
  oromoName: string;
  categoryLabel: string;
  previewSwatches: [string, string, string, string];
  isCeremonialSerif: boolean;
  hasAmbientMotion: boolean;
  fonts: ThemeFontPairing;
  tokens: ThemeCssVariables;
}

const ETHIOPIC_SANS = "'Noto Sans Ethiopic', 'Ebrima', 'Nyala', sans-serif";
const ETHIOPIC_SERIF = "'Noto Serif Ethiopic', 'Noto Sans Ethiopic', 'Nyala', serif";

export const THEME_DEFINITIONS: Record<HolidayTheme, ThemeDefinition> = {
  none: {
    id: 'none',
    englishName: 'Standard Official Desk',
    amharicName: 'መደበኛ',
    oromoName: 'Idilee',
    categoryLabel: 'Official Dispatch',
    previewSwatches: ['#F8FAFC', '#0F172A', '#1E40AF', '#D97706'],
    isCeremonialSerif: false,
    hasAmbientMotion: false,
    fonts: {
      headingLabel: 'Inter',
      bodyLabel: 'Inter',
      ethiopicLabel: 'Noto Sans Ethiopic',
      googleFontFamilies: [
        'Inter:wght@400;500;600;700;800',
        'Noto+Sans+Ethiopic:wght@400;500;600;700;800',
      ],
    },
    tokens: {
      '--bg-main': '#F8FAFC',
      '--bg-card': 'linear-gradient(160deg, #FFFFFF 0%, #F1F5F9 100%)',
      '--bg-infobox': '#EFF6FF',
      '--card-top-accent': '#1E40AF',
      '--bg-sidebar': '#F1F5F9',
      '--bg-header': '#0F172A',
      '--text-primary': '#0F172A',
      '--text-muted': '#475569',
      '--canvas-text': '#0F172A',
      '--canvas-muted': '#475569',
      '--accent-primary': '#1E40AF',
      '--accent-secondary': '#D97706',
      '--font-heading': `'Inter', ${ETHIOPIC_SANS}`,
      '--font-body': `'Inter', ${ETHIOPIC_SANS}`,
      '--font-ethiopic': ETHIOPIC_SANS,
      '--card-border': '1px solid #CBD5E1',
    },
  },
  christmas: {
    id: 'christmas',
    englishName: 'Christmas',
    amharicName: 'የገና በዓል',
    oromoName: 'Qillee',
    categoryLabel: 'Winter Festive',
    previewSwatches: ['#0B3B24', '#B91C1C', '#FFE4E6', '#F59E0B'],
    isCeremonialSerif: true,
    hasAmbientMotion: true,
    fonts: {
      headingLabel: 'Playfair Display',
      bodyLabel: 'Plus Jakarta Sans',
      ethiopicLabel: 'Noto Serif Ethiopic',
      googleFontFamilies: [
        'Playfair+Display:ital,wght@0,600;0,700;0,800;1,600',
        'Plus+Jakarta+Sans:wght@400;500;600;700',
        'Noto+Serif+Ethiopic:wght@400;500;600;700;800',
      ],
    },
    tokens: {
      '--bg-main': '#0B3B24',
      '--bg-card': 'linear-gradient(155deg, #FFE4E6 0%, #FECDD3 48%, #D1FAE5 100%)',
      '--bg-infobox': 'linear-gradient(145deg, #FECDD3 0%, #BBF7D0 100%)',
      '--card-top-accent': '#B91C1C',
      '--bg-sidebar': '#082C1B',
      '--bg-header': '#7F1D1D',
      '--text-primary': '#14261C',
      '--text-muted': '#374151',
      '--canvas-text': '#FEF2F2',
      '--canvas-muted': '#A7F3D0',
      '--accent-primary': '#B91C1C',
      '--accent-secondary': '#F59E0B',
      '--font-heading': `'Playfair Display', ${ETHIOPIC_SERIF}`,
      '--font-body': `'Plus Jakarta Sans', ${ETHIOPIC_SERIF}`,
      '--font-ethiopic': ETHIOPIC_SERIF,
      '--card-border': '1.5px solid rgba(185, 28, 28, 0.42)',
    },
  },
  resurrection: {
    id: 'resurrection',
    englishName: 'Resurrection',
    amharicName: 'ትንሣኤ / ፋሲካ',
    oromoName: "Du'aa Ka'uu",
    categoryLabel: 'Sacred Dawn',
    previewSwatches: ['#581115', '#D97706', '#FEF3C7', '#7F1D1D'],
    isCeremonialSerif: true,
    hasAmbientMotion: true,
    fonts: {
      headingLabel: 'Cormorant Garamond',
      bodyLabel: 'Lora',
      ethiopicLabel: 'Noto Serif Ethiopic',
      googleFontFamilies: [
        'Cormorant+Garamond:ital,wght@0,600;0,700;1,600',
        'Lora:ital,wght@0,400;0,500;0,600;0,700;1,400',
        'Noto+Serif+Ethiopic:wght@400;500;600;700;800',
      ],
    },
    tokens: {
      '--bg-main': '#581115',
      '--bg-card': 'linear-gradient(155deg, #FEF3C7 0%, #FDE68A 55%, #FCD9B6 100%)',
      '--bg-infobox': 'linear-gradient(145deg, #FDE68A 0%, #FDBA74 100%)',
      '--card-top-accent': '#D97706',
      '--bg-sidebar': '#421014',
      '--bg-header': '#6B141A',
      '--text-primary': '#292524',
      '--text-muted': '#44403C',
      '--canvas-text': '#FEF3C7',
      '--canvas-muted': '#FDE68A',
      '--accent-primary': '#7F1D1D',
      '--accent-secondary': '#D97706',
      '--font-heading': `'Cormorant Garamond', ${ETHIOPIC_SERIF}`,
      '--font-body': `'Lora', ${ETHIOPIC_SERIF}`,
      '--font-ethiopic': ETHIOPIC_SERIF,
      '--card-border': '1.5px solid rgba(217, 119, 6, 0.5)',
    },
  },
  enkutatash: {
    id: 'enkutatash',
    englishName: 'Enkutatash',
    amharicName: 'መስከረም 1 · እንቁጣጣሽ',
    oromoName: 'Bara Haaraa',
    categoryLabel: 'Ethiopian New Year',
    previewSwatches: ['#14532D', '#FACC15', '#FEF9C3', '#15803D'],
    isCeremonialSerif: false,
    hasAmbientMotion: true,
    fonts: {
      headingLabel: 'Plus Jakarta Sans',
      bodyLabel: 'Plus Jakarta Sans',
      ethiopicLabel: 'Noto Sans Ethiopic',
      googleFontFamilies: [
        'Plus+Jakarta+Sans:wght@400;500;600;700;800',
        'Noto+Sans+Ethiopic:wght@400;500;600;700;800',
      ],
    },
    tokens: {
      '--bg-main': '#14532D',
      '--bg-card': 'linear-gradient(155deg, #FEF9C3 0%, #FEF08A 52%, #DCFCE7 100%)',
      '--bg-infobox': 'linear-gradient(145deg, #FEF08A 0%, #BBF7D0 100%)',
      '--card-top-accent': '#15803D',
      '--bg-sidebar': '#0F3D22',
      '--bg-header': '#166534',
      '--text-primary': '#3B2305',
      '--text-muted': '#4D3B16',
      '--canvas-text': '#FEFCE8',
      '--canvas-muted': '#FEF08A',
      '--accent-primary': '#15803D',
      '--accent-secondary': '#FACC15',
      '--font-heading': `'Plus Jakarta Sans', ${ETHIOPIC_SANS}`,
      '--font-body': `'Plus Jakarta Sans', ${ETHIOPIC_SANS}`,
      '--font-ethiopic': ETHIOPIC_SANS,
      '--card-border': '1.5px solid rgba(250, 204, 21, 0.55)',
    },
  },
  irreecha: {
    id: 'irreecha',
    englishName: 'Irreecha',
    amharicName: 'ሆራ አርሰዲ · ኢሬቻ',
    oromoName: 'Galata Waaqaa',
    categoryLabel: 'Hora Arsadii Thanksgiving',
    previewSwatches: ['#0F4C4C', '#B91C1C', '#CCFBF1', '#16A34A'],
    isCeremonialSerif: false,
    hasAmbientMotion: true,
    fonts: {
      headingLabel: 'Montserrat',
      bodyLabel: 'Plus Jakarta Sans',
      ethiopicLabel: 'Noto Sans Ethiopic',
      googleFontFamilies: [
        'Montserrat:wght@500;600;700;800',
        'Plus+Jakarta+Sans:wght@400;500;600;700',
        'Noto+Sans+Ethiopic:wght@400;500;600;700;800',
      ],
    },
    tokens: {
      '--bg-main': '#0F4C4C',
      '--bg-card': 'linear-gradient(155deg, #CCFBF1 0%, #99F6E4 54%, #DCFCE7 100%)',
      '--bg-infobox': 'linear-gradient(145deg, #99F6E4 0%, #BBF7D0 100%)',
      '--card-top-accent': '#B91C1C',
      '--bg-sidebar': '#171717',
      '--bg-header': '#171717',
      '--text-primary': '#111827',
      '--text-muted': '#1F2937',
      '--canvas-text': '#F0FDFA',
      '--canvas-muted': '#99F6E4',
      '--accent-primary': '#B91C1C',
      '--accent-secondary': '#0D9488',
      '--font-heading': `'Montserrat', ${ETHIOPIC_SANS}`,
      '--font-body': `'Plus Jakarta Sans', ${ETHIOPIC_SANS}`,
      '--font-ethiopic': ETHIOPIC_SANS,
      '--card-border': '1.5px solid rgba(13, 148, 136, 0.55)',
    },
  },
  meskel: {
    id: 'meskel',
    englishName: 'Meskel',
    amharicName: 'ደመራ · የመስቀል ደመራ',
    oromoName: 'Masqala',
    categoryLabel: 'Demera Flame',
    previewSwatches: ['#1C1917', '#EA580C', '#FBBF24', '#FEF3C7'],
    isCeremonialSerif: true,
    hasAmbientMotion: true,
    fonts: {
      headingLabel: 'Lora',
      bodyLabel: 'Lora',
      ethiopicLabel: 'Noto Serif Ethiopic',
      googleFontFamilies: [
        'Lora:ital,wght@0,400;0,500;0,600;0,700;1,500',
        'Noto+Serif+Ethiopic:wght@400;500;600;700;800',
      ],
    },
    tokens: {
      '--bg-main': '#1C1917',
      '--bg-card': 'linear-gradient(155deg, #FEF3C7 0%, #FDE68A 52%, #FED7AA 100%)',
      '--bg-infobox': 'linear-gradient(145deg, #FDE68A 0%, #FDBA74 100%)',
      '--card-top-accent': '#EA580C',
      '--bg-sidebar': '#161311',
      '--bg-header': '#29170D',
      '--text-primary': '#1C1917',
      '--text-muted': '#44403C',
      '--canvas-text': '#FFFBEB',
      '--canvas-muted': '#FDE68A',
      '--accent-primary': '#EA580C',
      '--accent-secondary': '#FBBF24',
      '--font-heading': `'Lora', ${ETHIOPIC_SERIF}`,
      '--font-body': `'Lora', ${ETHIOPIC_SERIF}`,
      '--font-ethiopic': ETHIOPIC_SERIF,
      '--card-border': '1.5px solid rgba(234, 88, 12, 0.55)',
    },
  },
  timket: {
    id: 'timket',
    englishName: 'Timket',
    amharicName: 'ጥምቀት',
    oromoName: 'Cuuphaa',
    categoryLabel: 'Royal Epiphany',
    previewSwatches: ['#172E6E', '#DC2626', '#EAB308', '#DBEAFE'],
    isCeremonialSerif: true,
    hasAmbientMotion: true,
    fonts: {
      headingLabel: 'Cinzel',
      bodyLabel: 'Merriweather',
      ethiopicLabel: 'Noto Serif Ethiopic',
      googleFontFamilies: [
        'Cinzel:wght@600;700;800',
        'Merriweather:ital,wght@0,400;0,700;1,400',
        'Noto+Serif+Ethiopic:wght@400;500;600;700;800',
      ],
    },
    tokens: {
      '--bg-main': '#172E6E',
      '--bg-card': 'linear-gradient(155deg, #DBEAFE 0%, #BFDBFE 55%, #E0F2FE 100%)',
      '--bg-infobox': 'linear-gradient(145deg, #BFDBFE 0%, #BAE6FD 100%)',
      '--card-top-accent': '#DC2626',
      '--bg-sidebar': '#1E3A8A',
      '--bg-header': '#172554',
      '--text-primary': '#0F172A',
      '--text-muted': '#1E293B',
      '--canvas-text': '#F0F9FF',
      '--canvas-muted': '#BAE6FD',
      '--accent-primary': '#1E3A8A',
      '--accent-secondary': '#EAB308',
      '--font-heading': `'Cinzel', 'Merriweather', ${ETHIOPIC_SERIF}`,
      '--font-body': `'Merriweather', ${ETHIOPIC_SERIF}`,
      '--font-ethiopic': ETHIOPIC_SERIF,
      '--card-border': '2px solid rgba(234, 179, 8, 0.5)',
    },
  },
  genna: {
    id: 'genna',
    englishName: 'Ethiopian Genna',
    amharicName: 'ታኅሣሥ 29 · የገና በዓል',
    oromoName: 'Qillee',
    categoryLabel: 'Lalibela Sanctuary',
    previewSwatches: ['#5C2111', '#9A3412', '#F5D5B5', '#D97706'],
    isCeremonialSerif: true,
    hasAmbientMotion: true,
    fonts: {
      headingLabel: 'Crimson Pro',
      bodyLabel: 'Crimson Pro',
      ethiopicLabel: 'Noto Serif Ethiopic',
      googleFontFamilies: [
        'Crimson+Pro:ital,wght@0,400;0,500;0,600;0,700;1,500',
        'Noto+Serif+Ethiopic:wght@400;500;600;700;800',
      ],
    },
    tokens: {
      '--bg-main': '#5C2111',
      '--bg-card': 'linear-gradient(155deg, #FBEAD6 0%, #F5D5B5 56%, #FEF3C7 100%)',
      '--bg-infobox': 'linear-gradient(145deg, #F5D5B5 0%, #FDE68A 100%)',
      '--card-top-accent': '#9A3412',
      '--bg-sidebar': '#431407',
      '--bg-header': '#7C2D12',
      '--text-primary': '#292524',
      '--text-muted': '#44403C',
      '--canvas-text': '#FFF7ED',
      '--canvas-muted': '#FDE68A',
      '--accent-primary': '#9A3412',
      '--accent-secondary': '#D97706',
      '--font-heading': `'Crimson Pro', ${ETHIOPIC_SERIF}`,
      '--font-body': `'Crimson Pro', ${ETHIOPIC_SERIF}`,
      '--font-ethiopic': ETHIOPIC_SERIF,
      '--card-border': '1.5px solid rgba(217, 119, 6, 0.48)',
    },
  },
  eid: {
    id: 'eid',
    englishName: 'Ramadan & Eid',
    amharicName: 'ኢድ ሙባረክ · ረመዳን',
    oromoName: 'Iid Mubaarak',
    categoryLabel: 'Crescent & Fanoos',
    previewSwatches: ['#064E3B', '#0F172A', '#FEF3C7', '#D97706'],
    isCeremonialSerif: true,
    hasAmbientMotion: true,
    fonts: {
      headingLabel: 'Playfair Display',
      bodyLabel: 'Amiri',
      ethiopicLabel: 'Noto Sans Ethiopic',
      googleFontFamilies: [
        'Playfair+Display:ital,wght@0,600;0,700;0,800;1,600',
        'Amiri:ital,wght@0,400;0,700;1,400',
        'Noto+Sans+Ethiopic:wght@400;500;600;700;800',
      ],
    },
    tokens: {
      '--bg-main': '#064E3B',
      '--bg-card': 'linear-gradient(155deg, #FEF3C7 0%, #FDE68A 46%, #A7F3D0 100%)',
      '--bg-infobox': 'linear-gradient(145deg, #FDE68A 0%, #A7F3D0 100%)',
      '--card-top-accent': '#D97706',
      '--bg-sidebar': '#0F172A',
      '--bg-header': '#04392B',
      '--text-primary': '#0F172A',
      '--text-muted': '#1E293B',
      '--canvas-text': '#FFFBEB',
      '--canvas-muted': '#A7F3D0',
      '--accent-primary': '#064E3B',
      '--accent-secondary': '#D97706',
      '--font-heading': `'Playfair Display', 'Amiri', ${ETHIOPIC_SANS}`,
      '--font-body': `'Plus Jakarta Sans', 'Amiri', ${ETHIOPIC_SANS}`,
      '--font-ethiopic': ETHIOPIC_SANS,
      '--card-border': '1.5px solid rgba(217, 119, 6, 0.55)',
    },
  },
  adwa: {
    id: 'adwa',
    englishName: 'Victory of Adwa',
    amharicName: 'የካቲት 23 · የዓድዋ ድል',
    oromoName: 'Aduwaa',
    categoryLabel: '1896 Heritage & Buna',
    previewSwatches: ['#35231D', '#15803D', '#EAB308', '#DC2626'],
    isCeremonialSerif: true,
    hasAmbientMotion: true,
    fonts: {
      headingLabel: 'Oswald',
      bodyLabel: 'Merriweather',
      ethiopicLabel: 'Noto Serif Ethiopic',
      googleFontFamilies: [
        'Oswald:wght@500;600;700',
        'Merriweather:ital,wght@0,400;0,700;1,400',
        'Noto+Serif+Ethiopic:wght@400;500;600;700;800',
      ],
    },
    tokens: {
      '--bg-main': '#35231D',
      '--bg-card': 'linear-gradient(155deg, #FEF3C7 0%, #FDE68A 52%, #FECACA 100%)',
      '--bg-infobox': 'linear-gradient(145deg, #FDE68A 0%, #FECACA 100%)',
      '--card-top-accent': '#15803D',
      '--bg-sidebar': '#2A1815',
      '--bg-header': '#3E2723',
      '--text-primary': '#2D1B17',
      '--text-muted': '#4A2C23',
      '--canvas-text': '#FEF9C3',
      '--canvas-muted': '#FDE68A',
      '--accent-primary': '#15803D',
      '--accent-secondary': '#DC2626',
      '--font-heading': `'Oswald', 'Merriweather', ${ETHIOPIC_SERIF}`,
      '--font-body': `'Merriweather', ${ETHIOPIC_SERIF}`,
      '--font-ethiopic': ETHIOPIC_SERIF,
      '--card-border': '1.5px solid rgba(234, 179, 8, 0.48)',
    },
  },
};

export function isValidHolidayTheme(value: unknown): value is HolidayTheme {
  return (
    typeof value === 'string' &&
    (ALL_HOLIDAY_THEMES as readonly string[]).includes(value)
  );
}

export function resolveHolidayTheme(
  primary?: HolidayTheme,
  fallback?: HolidayTheme
): HolidayTheme {
  if (primary && primary !== 'none' && isValidHolidayTheme(primary)) {
    return primary;
  }
  if (fallback && isValidHolidayTheme(fallback)) {
    return fallback;
  }
  return 'none';
}

export function getSavedHolidayTheme(): HolidayTheme {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (isValidHolidayTheme(saved)) {
        return saved;
      }
    }
  } catch {
    // ignore storage access issues
  }
  return 'none';
}

export function saveHolidayThemeToStorage(theme: HolidayTheme): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
  } catch {
    // ignore storage access issues
  }
}

export function getSavedThemeAnimationsPaused(): boolean {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(THEME_ANIMATIONS_PAUSED_KEY) === 'true';
    }
  } catch {
    // ignore storage access issues
  }
  return false;
}

export function saveThemeAnimationsPaused(paused: boolean): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(THEME_ANIMATIONS_PAUSED_KEY, paused ? 'true' : 'false');
    }
  } catch {
    // ignore storage access issues
  }
}

export function buildGoogleFontsUrl(theme: HolidayTheme): string {
  const def = THEME_DEFINITIONS[theme] ?? THEME_DEFINITIONS.none;
  const baseMono = 'JetBrains+Mono:wght@400;500;600';
  const families = Array.from(new Set([...def.fonts.googleFontFamilies, baseMono]));
  return `https://fonts.googleapis.com/css2?${families.map((f) => `family=${f}`).join('&')}&display=swap`;
}

export function ensureThemeFontsLoaded(theme: HolidayTheme): void {
  if (typeof document === 'undefined' || !document.head) return;
  const href = buildGoogleFontsUrl(theme);
  let link = document.getElementById(THEME_FONT_LINK_ID) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.id = THEME_FONT_LINK_ID;
    link.rel = 'stylesheet';
    document.head.appendChild(link);
  }
  if (link.href !== href) {
    link.href = href;
  }
}

export function applyThemeToDocument(theme: HolidayTheme, animationsPaused?: boolean): void {
  if (typeof document === 'undefined' || !document.documentElement) return;
  const resolved = isValidHolidayTheme(theme) ? theme : 'none';
  const root = document.documentElement;
  const def = THEME_DEFINITIONS[resolved];

  root.setAttribute('data-holiday-theme', resolved);
  if (typeof animationsPaused === 'boolean') {
    root.setAttribute('data-theme-animations', animationsPaused ? 'paused' : 'active');
  }

  for (const [tokenKey, tokenVal] of Object.entries(def.tokens)) {
    root.style.setProperty(tokenKey, tokenVal);
  }
  root.style.setProperty('--font-display', def.tokens['--font-heading']);
  root.style.setProperty('--font-sans', def.tokens['--font-body']);

  ensureThemeFontsLoaded(resolved);
}
