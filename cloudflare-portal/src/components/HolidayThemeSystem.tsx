import React, {useCallback, useEffect, useState} from 'react';
import {Pause, Play} from 'lucide-react';
import type {AdaView, HolidayTheme, LanguageCode} from '../types/ada';
import {
  ALL_HOLIDAY_THEMES,
  applyThemeToDocument,
  getSavedHolidayTheme,
  getSavedThemeAnimationsPaused,
  isValidHolidayTheme,
  resolveHolidayTheme,
  saveHolidayThemeToStorage,
  saveThemeAnimationsPaused,
  THEME_ANIMATIONS_PAUSED_KEY,
  THEME_ARTWORK,
  THEME_DEFINITIONS,
} from '../themes/themes';
import {
  AdeyAbebaSvg,
  AdwaTricolorSvg,
  BieteGiyorgisPlanSvg,
  CalvaryCrossSvg,
  CandyCaneSvg,
  EidLanternSvg,
  ElfBadgeSvg,
  GennaCandleSvg,
  HeavyTruckWatermarkSvg,
  IrreechaGrassSvg,
  JebenaCoffeeSvg,
  LalibelaSanctuaryHeroSvg,
  LastSupperChaliceSvg,
  MeskelFlameSvg,
  OdaaTreeSvg,
  OpenBibleSvg,
  SantaBadgeSvg,
  SantaSleighSilhouetteSvg,
  StockingSvg,
  ThemeAtmosphere,
  ThemeSectionDivider,
  TimketUmbrellaSvg,
} from './ThemeAtmosphere';

export {
  ALL_HOLIDAY_THEMES,
  applyThemeToDocument,
  getSavedHolidayTheme,
  getSavedThemeAnimationsPaused,
  isValidHolidayTheme,
  resolveHolidayTheme,
  saveHolidayThemeToStorage,
  saveThemeAnimationsPaused,
  THEME_ARTWORK,
  THEME_DEFINITIONS,
  // SVGs & Stage Components
  AdeyAbebaSvg,
  AdwaTricolorSvg,
  BieteGiyorgisPlanSvg,
  CalvaryCrossSvg,
  CandyCaneSvg,
  EidLanternSvg,
  ElfBadgeSvg,
  GennaCandleSvg,
  HeavyTruckWatermarkSvg,
  IrreechaGrassSvg,
  JebenaCoffeeSvg,
  LalibelaSanctuaryHeroSvg,
  LastSupperChaliceSvg,
  MeskelFlameSvg,
  OdaaTreeSvg,
  OpenBibleSvg,
  SantaBadgeSvg,
  SantaSleighSilhouetteSvg,
  StockingSvg,
  ThemeAtmosphere,
  ThemeSectionDivider,
  TimketUmbrellaSvg,
};

export type HolidayBannerContext =
  | AdaView
  | 'portal-profile'
  | 'portal-payments'
  | 'portal-penalties'
  | 'portal-trips'
  | 'portal-aid';

const ANIMATION_EVENT_NAME = 'ada-theme-animations-changed';

export function useThemeAnimationsPaused(): {
  paused: boolean;
  setPaused: (next: boolean) => void;
  togglePaused: () => void;
} {
  const [paused, setPausedState] = useState<boolean>(() => getSavedThemeAnimationsPaused());

  useEffect(() => {
    const onCustomEvent = (e: Event) => {
      const detail = (e as CustomEvent<boolean>).detail;
      if (typeof detail === 'boolean') {
        setPausedState(detail);
      } else {
        setPausedState(getSavedThemeAnimationsPaused());
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_ANIMATIONS_PAUSED_KEY) {
        setPausedState(getSavedThemeAnimationsPaused());
      }
    };
    window.addEventListener(ANIMATION_EVENT_NAME, onCustomEvent);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(ANIMATION_EVENT_NAME, onCustomEvent);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setPaused = useCallback((next: boolean) => {
    saveThemeAnimationsPaused(next);
    setPausedState(next);
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute(
        'data-theme-animations',
        next ? 'paused' : 'active'
      );
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent<boolean>(ANIMATION_EVENT_NAME, {detail: next}));
    }
  }, []);

  const togglePaused = useCallback(() => {
    setPaused(!paused);
  }, [paused, setPaused]);

  return {paused, setPaused, togglePaused};
}

/* =========================================================================
   HOLIDAY ATMOSPHERE OVERLAY (DELEGATES TO <ThemeAtmosphere />)
   ========================================================================= */

export const HolidayAtmosphereOverlay: React.FC<{theme: HolidayTheme}> = ({theme}) => {
  const {paused} = useThemeAnimationsPaused();
  return <ThemeAtmosphere theme={theme} paused={paused} />;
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
  _context: HolidayBannerContext,
  lang: LanguageCode = 'en'
): ThemeMetaCopy {
  const isAm = lang === 'am';
  const isOm = lang === 'om';

  switch (theme) {
    case 'christmas':
      return {
        name: isAm ? 'የገና በዓል · Qillee' : isOm ? 'Ayyaana Qillee' : 'Christmas',
        seasonBadge: isAm ? 'የገና በዓል' : isOm ? 'Qillee' : 'Christmas Edition',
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
        quote: isAm
          ? 'ሰላም በምድር ለሰውም በጎ ፈቃድ!'
          : isOm
            ? 'Nagaan lafarra haa taʼu!'
            : 'Peace on earth and goodwill to all!',
        gradientClass: 'bg-gradient-to-r from-[#0B3B24] via-[#7F1D1D] to-[#0B3B24]',
        borderClass: 'border-red-400/70',
      };

    case 'enkutatash':
      return {
        name: isAm
          ? 'እንቁጣጣሽ · መስከረም 1'
          : isOm
            ? 'Ayyaana Enquxaaxash · Bara Haaraa'
            : 'Enkutatash · New Year',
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
        quote: isAm
          ? 'እንኳን አደረሳችሁ · አዲስ ተስፋና ብርሃን'
          : isOm
            ? 'Baga geessan · Abdii haaraa'
            : 'Golden blossoms of renewal & unity',
        gradientClass: 'bg-gradient-to-r from-[#14532D] via-[#15803D] to-[#0F3D22]',
        borderClass: 'border-yellow-400/80',
      };

    case 'irreecha':
      return {
        name: isAm
          ? 'ኢሬቻ · ሆራ አርሰዲ'
          : isOm
            ? 'Ayyaana Irreechaa · Galata Waaqaa'
            : 'Irreecha · Thanksgiving',
        seasonBadge: isAm ? 'ሆራ አርሰዲ' : isOm ? 'Hora Arsadii' : 'Hora Arsadii',
        bannerTitle: isAm
          ? 'ኢሬቻ · ለፈጣሪ ምስጋና የሚቀርብበት የሰላምና የእርቅ በዓል'
          : isOm
            ? 'Irreechaa Malkaa fi Hora Arsadii · Galata Waaqaa fi Nagaa'
            : 'Irreecha · Sacred Oromo Thanksgiving at Hora Arsadii',
        bannerSub: isAm
          ? 'በኦዳ ዛፍ ጥላ፣ በኮቆርሳ ለምለም ሳርና በሆራ ውኃ ምርቃት የደመቀ የሰላምና የወንድማማችነት በዓል'
          : isOm
            ? 'Gaaddisa Odaa, Coqorsa jiidhaa fi bishaan Hora Arsadiitiin nagaa fi tokkummaan kan itti eebbifamu'
            : 'Odaa sycamore shade, fresh Coqorsa grass, and tranquil Lake Hora blessings of peace & unity',
        quote: isAm
          ? 'ሰላም፣ እርቅና ልማት ለሁላችን!'
          : isOm
            ? 'Nagaa, tokkummaa fi jaalala!'
            : 'Peace, reconciliation, and divine gratitude',
        gradientClass: 'bg-gradient-to-r from-[#171717] via-[#0F766E] to-[#14532D]',
        borderClass: 'border-teal-400/75',
      };

    case 'meskel':
      return {
        name: isAm
          ? 'መስቀልና ደመራ'
          : isOm
            ? 'Ayyaana Masqalaa fi Daameraa'
            : 'Meskel & Demera',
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
        quote: isAm
          ? 'እንኳን ለመስቀል በዓል በሰላም አደረሳችሁ!'
          : isOm
            ? 'Baga ayyaana Masqalaatin geessan!'
            : 'Glory, illumination, and truth',
        gradientClass: 'bg-gradient-to-r from-[#1C1917] via-[#9A3412] to-[#1C1917]',
        borderClass: 'border-orange-400/75',
      };

    case 'timket':
      return {
        name: isAm
          ? 'ጥምቀት · ኤጲፋንያ'
          : isOm
            ? 'Ayyaana Cuuphaa'
            : 'Timket · Epiphany',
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
            : 'Ornate embroidered Debab umbrellas, sacred baptismal waters, and peaceful fellowship',
        quote: isAm
          ? 'መልካም የጥምቀት በዓል!'
          : isOm
            ? 'Baga ayyaana Cuuphaatin geessan!'
            : 'Renewal by living waters',
        gradientClass: 'bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#172554]',
        borderClass: 'border-amber-300/75',
      };

    case 'genna':
      return {
        name: isAm
          ? 'የገና በዓል (ታኅሣሥ 29)'
          : isOm
            ? 'Ayyaana Qillee Itoophiyaa'
            : 'Ethiopian Genna',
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
        quote: isAm
          ? 'እንኳን ለብርሃነ ልደቱ አደረሳችሁ!'
          : isOm
            ? 'Baga dhaloota Gooftaatiin geessan!'
            : 'Light shining in the sanctuary',
        gradientClass: 'bg-gradient-to-r from-[#7C2D12] via-[#9A3412] to-[#431407]',
        borderClass: 'border-amber-400/75',
      };

    case 'eid':
      return {
        name: isAm
          ? 'ረመዳንና ኢድ ሙባረክ'
          : isOm
            ? 'Ramadaana fi Iid Mubaarak'
            : 'Ramadan & Eid',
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
        quote: isAm
          ? 'ኢድ ሙባረክ · የተባረከ በዓል!'
          : isOm
            ? 'Baga ayyaana Iiditiin geessan!'
            : 'Taqabbalallahu minna wa minkum',
        gradientClass: 'bg-gradient-to-r from-[#0F172A] via-[#064E3B] to-[#042F2E]',
        borderClass: 'border-amber-400/75',
      };

    case 'adwa':
      return {
        name: isAm
          ? 'የዓድዋ ድል (የካቲት 23)'
          : isOm
            ? 'Injifannoo Aduwaa'
            : 'Victory of Adwa',
        seasonBadge: isAm ? 'የካቲት 23' : isOm ? 'Guraandhala 23' : 'Yekatit 23 · 1896',
        bannerTitle: isAm
          ? 'የዓድዋ ድል በዓል (የካቲት 23) · የኢትዮጵያ ኩራትና የነጻነት ሰንደቅ'
          : isOm
            ? 'Guyyaa Injifannoo Aduwaa · Gootummaa fi Tokkummaa'
            : 'Victory of Adwa & Ethiopian Pride (Yekatit 23 · 1896)',
        bannerSub: isAm
          ? 'የአረንጓዴ፣ ቢጫና ቀይ ሰንደቅ ክብር፣ የተቆላ ቡና ጀበና መዓዛና የጀግኖች ታሪክ'
          : isOm
            ? 'Alaabaa keenya, aadaa bunaa fi gootummaa abbootii keenyaa haa yaadannu'
            : 'Pan-African tricolor flags, aromatic roast buna coffee from the jebena, and indomitable unity',
        quote: isAm
          ? 'ክብር ለዓድዋ ጀግኖች!'
          : isOm
            ? 'Ulfina gootota Aduwaatiif!'
            : 'Sovereignty, valor, and enduring dignity',
        gradientClass: 'bg-gradient-to-r from-[#3E2723] via-[#14532D] to-[#7F1D1D]',
        borderClass: 'border-yellow-400/80',
      };

    case 'resurrection':
    default:
      return {
        name: isAm ? 'ትንሣኤ / ፋሲካ' : isOm ? "Du'aa Ka'uu Kiristoos" : "Christ's Resurrection",
        seasonBadge: isAm ? 'ትንሣኤ' : isOm ? 'Faasikaa' : 'Holy Easter',
        bannerTitle: isAm
          ? 'ትንሣኤ · ክርስቶስ ተነሥቷል! የትንሣኤ ብርሃንና የሕይወት ቃል'
          : isOm
            ? "Du'aa Ka'uu Kiristoos · Kiristoos Ka'eera!"
            : 'Christ Is Risen · The Resurrection & Covenant Life',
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
        gradientClass: 'bg-gradient-to-r from-[#7F1D1D] via-[#5C1916] to-[#92400E]',
        borderClass: 'border-amber-400/75',
      };
  }
}

function getBannerTopAccentClass(theme: HolidayTheme): string {
  switch (theme) {
    case 'christmas':
      return 'holiday-candy-stripe h-1.5 w-full';
    case 'enkutatash':
    case 'genna':
      return 'theme-tibeb-border';
    case 'irreecha':
      return 'theme-gadaa-trim';
    case 'adwa':
      return 'theme-adwa-ribbon';
    default:
      return 'holiday-gold-stripe h-1.5 w-full';
  }
}

const ThemeArtworkVisual: React.FC<{
  theme: HolidayTheme;
  variant?: 'hero' | 'emblem';
  className?: string;
  fallback?: React.ReactNode;
}> = ({theme, variant = 'hero', className = 'h-full w-full object-cover', fallback}) => {
  const artwork = THEME_ARTWORK[theme];
  const src =
    variant === 'emblem' ? artwork.emblemImage || artwork.heroImage : artwork.heroImage;
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src, theme]);

  if (!src || imgError) {
    if (theme === 'genna') {
      return <LalibelaSanctuaryHeroSvg className="h-full w-full" />;
    }
    return <>{fallback ?? <HeavyTruckWatermarkSvg className="h-full w-full p-2 text-amber-200/70" />}</>;
  }

  return (
    <img
      src={src}
      alt={artwork.alt}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={className}
    />
  );
};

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
  const topStripeClass = getBannerTopAccentClass(theme);

  const renderLeftEmblem = () => {
    switch (theme) {
      case 'christmas':
        return <SantaBadgeSvg className="h-8 w-8" />;
      case 'enkutatash':
        return <AdeyAbebaSvg className="h-8 w-8" />;
      case 'irreecha':
        return <OdaaTreeSvg className="h-8 w-8" />;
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
            <ElfBadgeSvg className="h-4.5 w-4.5" />
            <CandyCaneSvg className="h-4.5 w-4.5" />
            <StockingSvg className="h-4.5 w-4.5" />
          </>
        );
      case 'enkutatash':
        return (
          <>
            <AdeyAbebaSvg className="h-4.5 w-4.5" />
            <AdeyAbebaSvg className="h-4 w-4 opacity-90" />
          </>
        );
      case 'irreecha':
        return (
          <>
            <IrreechaGrassSvg className="h-4.5 w-4.5" />
            <OdaaTreeSvg className="h-4.5 w-4.5" />
          </>
        );
      case 'meskel':
        return (
          <>
            <MeskelFlameSvg className="h-4.5 w-4.5" />
            <CalvaryCrossSvg className="h-4 w-4" />
          </>
        );
      case 'timket':
        return (
          <>
            <TimketUmbrellaSvg className="h-4.5 w-4.5" />
            <CalvaryCrossSvg className="h-4 w-4" />
          </>
        );
      case 'genna':
        return (
          <>
            <GennaCandleSvg className="h-4.5 w-4.5" />
            <BieteGiyorgisPlanSvg className="h-4.5 w-4.5 text-amber-200" />
          </>
        );
      case 'eid':
        return (
          <>
            <EidLanternSvg className="h-4.5 w-4.5" />
            <span className="font-bold text-amber-300" aria-hidden="true">
              ☪
            </span>
          </>
        );
      case 'adwa':
        return (
          <>
            <JebenaCoffeeSvg className="h-5 w-5" />
            <AdwaTricolorSvg className="h-4.5 w-4.5" />
          </>
        );
      case 'resurrection':
      default:
        return (
          <>
            <CalvaryCrossSvg className="h-4.5 w-4.5" />
            <LastSupperChaliceSvg className="h-4.5 w-4.5" />
            <OpenBibleSvg className="h-4.5 w-4.5" />
          </>
        );
    }
  };

  return (
    <div className={`no-print mb-5 overflow-hidden rounded-2xl border ${meta.borderClass} shadow-lg`}>
      <div className={topStripeClass} />
      <div className={`relative overflow-hidden ${meta.gradientClass} px-4 py-3.5 text-white sm:px-5 sm:py-4`}>
        {/* Atmospheric Right-Aligned Cultural Artwork */}
        <div className="pointer-events-none absolute inset-y-0 right-0 w-full sm:w-3/4 md:w-3/5 opacity-85">
          <ThemeArtworkVisual
            theme={theme}
            variant="hero"
            className="h-full w-full object-cover object-center"
            fallback={renderLeftEmblem()}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/30 to-transparent" />
        </div>

        {theme === 'christmas' && (
          <SantaSleighSilhouetteSvg className="pointer-events-none absolute top-1 right-60 hidden lg:block h-7 w-40 text-amber-200/60 ada-sleigh-glide" />
        )}

        <div className="relative z-10 flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-300/45 bg-black/35 shadow-md backdrop-blur-xs">
              {renderLeftEmblem()}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-display text-sm font-extrabold tracking-wide text-amber-200 drop-shadow-xs sm:text-base">
                  {meta.bannerTitle}
                </p>
              </div>
              <p className="mt-0.5 line-clamp-2 text-xs font-medium text-amber-50/95 drop-shadow-xs">
                {meta.bannerSub}
              </p>
              {meta.quote && (
                <p className="mt-1 font-serif text-[11px] italic text-amber-200/95">
                  {meta.quote}
                </p>
              )}
            </div>
          </div>

          {/* Framed Showcase Artwork Card + Season Badge */}
          <div className="relative h-28 w-full shrink-0 overflow-hidden rounded-xl border-2 border-amber-300/75 bg-black/25 shadow-lg sm:w-60">
            <ThemeArtworkVisual
              theme={theme}
              variant="emblem"
              className="h-full w-full object-cover object-center"
              fallback={
                <div className="flex h-full w-full items-center justify-center bg-black/40">
                  {renderLeftEmblem()}
                </div>
              }
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1.5 px-2.5 py-1.5">
              <div className="flex items-center gap-1">{renderRightAccents()}</div>
              <span className="truncate font-mono text-[10px] font-bold uppercase tracking-wider text-amber-200">
                {meta.seasonBadge}
              </span>
            </div>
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
  const topStripeClass = getBannerTopAccentClass(theme);

  const renderEmblem = () => {
    switch (theme) {
      case 'christmas':
        return <SantaBadgeSvg className="h-7 w-7 shrink-0" />;
      case 'enkutatash':
        return <AdeyAbebaSvg className="h-7 w-7 shrink-0" />;
      case 'irreecha':
        return <OdaaTreeSvg className="h-7 w-7 shrink-0" />;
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
    <div className={`relative overflow-hidden border-b ${meta.borderClass} ${meta.gradientClass} text-white`}>
      <div className={topStripeClass} />
      <div className="relative h-40 w-full overflow-hidden">
        <ThemeArtworkVisual
          theme={theme}
          variant="hero"
          className="h-full w-full object-cover object-center"
          fallback={
            <div className="flex h-full w-full items-center justify-center bg-black/30">
              {renderEmblem()}
            </div>
          }
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />

        <span className="absolute right-3 top-2.5 rounded-md border border-amber-300/45 bg-black/55 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-200 backdrop-blur-xs">
          {meta.seasonBadge}
        </span>

        <div className="absolute inset-x-0 bottom-0 z-10 flex items-center gap-2.5 px-4 py-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/25 bg-black/40 backdrop-blur-xs">
            {renderEmblem()}
          </div>
          <div className="min-w-0">
            <p className="font-display text-xs font-extrabold uppercase tracking-wider text-amber-200 drop-shadow-xs">
              {meta.name}
            </p>
            <p className="line-clamp-1 text-[11px] font-medium text-amber-50/95">{meta.bannerSub}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
   HOLIDAY SIDEBAR CARD COMPONENT (WITH PAUSE / PLAY ANIMATION GUARDRAIL)
   ========================================================================= */

export const HolidaySidebarCard: React.FC<{
  theme: HolidayTheme;
  lang?: LanguageCode;
}> = ({theme, lang = 'en'}) => {
  const {paused, togglePaused} = useThemeAnimationsPaused();

  if (theme === 'none') return null;

  const meta = getThemeBannerMeta(theme, 'settings', lang);
  const def = THEME_DEFINITIONS[theme];
  const topStripeClass = getBannerTopAccentClass(theme);

  const renderIcon = () => {
    switch (theme) {
      case 'christmas':
        return <StockingSvg className="h-5 w-5 shrink-0" />;
      case 'enkutatash':
        return <AdeyAbebaSvg className="h-5 w-5 shrink-0" />;
      case 'irreecha':
        return <OdaaTreeSvg className="h-5 w-5 shrink-0" />;
      case 'meskel':
        return <MeskelFlameSvg className="h-5 w-5 shrink-0" />;
      case 'timket':
        return <TimketUmbrellaSvg className="h-5 w-5 shrink-0" />;
      case 'genna':
        return <GennaCandleSvg className="h-5 w-5 shrink-0" />;
      case 'eid':
        return <EidLanternSvg className="h-5 w-5 shrink-0" />;
      case 'adwa':
        return <JebenaCoffeeSvg className="h-5 w-5 shrink-0" />;
      case 'resurrection':
      default:
        return <CalvaryCrossSvg className="h-5 w-5 shrink-0" />;
    }
  };

  return (
    <div
      className={`mx-3 mb-3 overflow-hidden rounded-xl border ${meta.borderClass} ${meta.gradientClass} text-white shadow-sm`}
    >
      <div className={topStripeClass} />
      <div className="flex items-center justify-between gap-2 px-2.5 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="h-9 w-12 shrink-0 overflow-hidden rounded-lg border border-amber-300/50 bg-black/30 shadow-xs">
            <ThemeArtworkVisual
              theme={theme}
              variant="emblem"
              className="h-full w-full object-cover"
              fallback={
                <div className="flex h-full w-full items-center justify-center">
                  {renderIcon()}
                </div>
              }
            />
          </div>
          <div className="min-w-0">
            <p className="font-display truncate text-[10px] font-extrabold uppercase tracking-wide text-amber-200">
              {meta.name}
            </p>
            <p className="truncate text-[10px] text-amber-50/90">
              {def.fonts.headingLabel} · {meta.seasonBadge}
            </p>
          </div>
        </div>
        {def.hasAmbientMotion && (
          <button
            type="button"
            onClick={togglePaused}
            title={paused ? 'Resume theme animations' : 'Pause theme animations'}
            aria-label={paused ? 'Resume theme animations' : 'Pause theme animations'}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/25 bg-black/25 text-amber-200 transition-colors hover:bg-black/45"
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>
    </div>
  );
};
