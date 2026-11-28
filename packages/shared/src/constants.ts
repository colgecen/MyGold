import type {
  AssetId,
  DiamondCertificate,
  DiamondClarity,
  DiamondColor,
  DiamondCut,
  DiamondOrigin,
  Interval,
  Locale,
  LocalizedText,
  ProviderId,
  ProviderSymbol,
  Range,
  ThemeName,
  Unit,
} from "./types.js";

export const TROY_OUNCE_GRAMS = 31.1035;
export const TOLA_GRAMS = 11.6638;

export const KARAT_FACTORS = {
  24: 1.0,
  22: 0.916,
  18: 0.75,
  14: 0.585,
} as const;

export type Karat = keyof typeof KARAT_FACTORS;

export const UNIT_TO_GRAMS: Record<Exclude<Unit, "t" | "ct" | "USD">, number> = {
  g: 1,
  oz: TROY_OUNCE_GRAMS,
  kg: 1000,
  tola: TOLA_GRAMS,
};

export const STALE_AFTER_MS = 2 * 60 * 1000;
export const DELAY_AFTER_MS = 30 * 1000;
export const MAX_SPARKLINE_POINTS = 30;
export const MAX_CHART_POINTS = 1500;

export const ASSET_IDS: AssetId[] = [
  "GRAM_ALTIN",
  "ONS_ALTIN",
  "GUMUS",
  "PLATIN",
  "PALADYUM",
  "BAKIR",
  "ALUMINYUM",
  "NIKEL",
  "CINKO",
  "USD_TRY",
];

export const MARKET_ASSET_IDS: AssetId[] = [
  "GRAM_ALTIN",
  "ONS_ALTIN",
  "GUMUS",
  "PLATIN",
  "PALADYUM",
  "BAKIR",
  "ALUMINYUM",
  "NIKEL",
  "CINKO",
];

export const PRECIOUS_ASSET_IDS: AssetId[] = [
  "GRAM_ALTIN",
  "ONS_ALTIN",
  "GUMUS",
  "PLATIN",
  "PALADYUM",
];

export const INDUSTRIAL_ASSET_IDS: AssetId[] = ["BAKIR", "ALUMINYUM", "NIKEL", "CINKO"];

export const PROVIDER_SYMBOLS: ProviderSymbol[] = [
  "XAU_USD",
  "XAG_USD",
  "XPT_USD",
  "XPD_USD",
  "USD_TRY",
  "COPPER_USD_T",
  "ALUMINUM_USD_T",
  "NICKEL_USD_T",
  "ZINC_USD_T",
];

export const PRECIOUS_SYMBOLS: ProviderSymbol[] = ["XAU_USD", "XAG_USD", "XPT_USD", "XPD_USD"];
export const INDUSTRIAL_SYMBOLS: ProviderSymbol[] = [
  "COPPER_USD_T",
  "ALUMINUM_USD_T",
  "NICKEL_USD_T",
  "ZINC_USD_T",
];

export const RANGES: Range[] = ["1D", "5D", "1M", "3M", "6M", "YTD", "1Y", "5Y", "ALL"];
export const INTERVALS: Interval[] = ["1m", "5m", "15m", "1h", "1d"];

export const DEFAULT_INTERVAL_BY_RANGE: Record<Range, Interval> = {
  "1D": "5m",
  "5D": "15m",
  "1M": "1h",
  "3M": "1h",
  "6M": "1d",
  YTD: "1d",
  "1Y": "1d",
  "5Y": "1d",
  ALL: "1d",
};

export const INTERVAL_SECONDS: Record<Interval, number> = {
  "1m": 60,
  "5m": 300,
  "15m": 900,
  "1h": 3600,
  "1d": 86400,
};

export const RANGE_SECONDS: Record<Range, number> = {
  "1D": 86400,
  "5D": 5 * 86400,
  "1M": 30 * 86400,
  "3M": 90 * 86400,
  "6M": 180 * 86400,
  YTD: 365 * 86400,
  "1Y": 365 * 86400,
  "5Y": 5 * 365 * 86400,
  ALL: 20 * 365 * 86400,
};

export const THEMES: ThemeName[] = ["pink", "black", "white"];
export const LOCALES: Locale[] = ["tr", "en"];
export const DEFAULT_THEME: ThemeName = "pink";
export const DEFAULT_LOCALE: Locale = "tr";

export const DIAMOND_COLORS: DiamondColor[] = [
  "D",
  "E",
  "F",
  "G",
  "H",
  "I",
  "J",
  "K",
  "L",
  "M",
  "N",
  "O",
  "P",
  "Q",
  "R",
  "S",
  "T",
  "U",
  "V",
  "W",
  "X",
  "Y",
  "Z",
];

export const DIAMOND_CLARITIES: DiamondClarity[] = [
  "FL",
  "IF",
  "VVS1",
  "VVS2",
  "VS1",
  "VS2",
  "SI1",
  "SI2",
  "I1",
  "I2",
  "I3",
];

export const DIAMOND_CUTS: DiamondCut[] = ["Excellent", "Very Good", "Good", "Fair", "Poor"];
export const DIAMOND_CERTIFICATES: DiamondCertificate[] = ["GIA", "IGI", "none"];
export const DIAMOND_ORIGINS: DiamondOrigin[] = ["natural", "lab"];

export interface ProviderMeta {
  id: ProviderId;
  name: string;
  docsUrl: string;
  signupUrl: string;
  requiresKey: boolean;
  supports: ProviderSymbol[];
  delaySeconds: number;
  notes: LocalizedText;
}

export const PROVIDERS: Record<ProviderId, ProviderMeta> = {
  twelvedata: {
    id: "twelvedata",
    name: "Twelve Data",
    docsUrl: "https://twelvedata.com/docs",
    signupUrl: "https://twelvedata.com/pricing",
    requiresKey: true,
    supports: ["XAU_USD", "XAG_USD", "XPT_USD", "XPD_USD", "USD_TRY"],
    delaySeconds: 0,
    notes: {
      tr: "Spot metal ve USD/TRY için birincil kaynak. Ücretsiz plan dakikada sınırlı kredi verir; yenileme hızı buna göre düşer.",
      en: "Primary source for spot metals and USD/TRY. The free plan has a low per-minute credit limit, which reduces refresh speed.",
    },
  },
  goldapi: {
    id: "goldapi",
    name: "GoldAPI.io",
    docsUrl: "https://www.goldapi.io/",
    signupUrl: "https://www.goldapi.io/dashboard",
    requiresKey: true,
    supports: ["XAU_USD", "XAG_USD", "XPT_USD", "XPD_USD"],
    delaySeconds: 0,
    notes: {
      tr: "Değerli metaller için yedek kaynak. Aylık istek kotası düşüktür; yalnızca birincil kaynak başarısız olduğunda kullanılır.",
      en: "Fallback for precious metals. The monthly request quota is small, so it is only used when the primary source fails.",
    },
  },
  metalsapi: {
    id: "metalsapi",
    name: "Metals-API",
    docsUrl: "https://metals-api.com/documentation",
    signupUrl: "https://metals-api.com/pricing",
    requiresKey: true,
    supports: ["COPPER_USD_T", "ALUMINUM_USD_T", "NICKEL_USD_T", "ZINC_USD_T"],
    delaySeconds: 60,
    notes: {
      tr: "Endüstriyel metaller için kaynak. Ücretsiz plan gecikmeli ve aylık kotası düşüktür; gecikme rozetini gizlemeyiz.",
      en: "Source for industrial metals. The free plan is delayed and has a small monthly quota; the delay badge is never hidden.",
    },
  },
  tcmb: {
    id: "tcmb",
    name: "TCMB",
    docsUrl: "https://www.tcmb.gov.tr/kurlar/today.xml",
    signupUrl: "https://www.tcmb.gov.tr/",
    requiresKey: false,
    supports: ["USD_TRY"],
    delaySeconds: 0,
    notes: {
      tr: "Anahtar gerektirmeyen resmi USD/TRY referansı. Günlük yayımlanır; gecikme yayın saatinden hesaplanır.",
      en: "Official USD/TRY reference without a key. Published daily; delay is derived from the publication time.",
    },
  },
  mock: {
    id: "mock",
    name: "Demo",
    docsUrl: "",
    signupUrl: "",
    requiresKey: false,
    supports: PROVIDER_SYMBOLS,
    delaySeconds: 0,
    notes: {
      tr: "Anahtar yokken tüm ekranları denemek için üretilen simülasyon. Hiçbir zaman CANLI olarak etiketlenmez.",
      en: "Simulation used to explore every screen without keys. It is never labeled live.",
    },
  },
};
