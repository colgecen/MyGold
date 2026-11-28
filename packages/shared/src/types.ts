export type Locale = "tr" | "en";
export type ThemeName = "pink" | "black" | "white";
export type Currency = "TRY" | "USD";
export type Unit = "g" | "oz" | "kg" | "t" | "ct" | "tola" | "USD";
export type AssetCategory = "precious" | "industrial" | "reference";
export type DataStatus = "live" | "delayed" | "estimated" | "stale" | "demo" | "unavailable";
export type ConnectionStatus = "live" | "degraded" | "no_connection";
export type ProviderId = "twelvedata" | "goldapi" | "metalsapi" | "tcmb" | "mock";
export type CircuitState = "closed" | "open" | "half_open";
export type ProviderKeySource = "ui" | "env" | "none";

export type AssetId =
  | "GRAM_ALTIN"
  | "ONS_ALTIN"
  | "GUMUS"
  | "PLATIN"
  | "PALADYUM"
  | "BAKIR"
  | "ALUMINYUM"
  | "NIKEL"
  | "CINKO"
  | "USD_TRY";

export type ProviderSymbol =
  | "XAU_USD"
  | "XAG_USD"
  | "XPT_USD"
  | "XPD_USD"
  | "USD_TRY"
  | "COPPER_USD_T"
  | "ALUMINUM_USD_T"
  | "NICKEL_USD_T"
  | "ZINC_USD_T";

export type Range = "1D" | "5D" | "1M" | "3M" | "6M" | "YTD" | "1Y" | "5Y" | "ALL";
export type Interval = "1m" | "5m" | "15m" | "1h" | "1d";
export type ChartType = "line" | "area" | "candles" | "ohlc";
export type DiamondColor =
  | "D"
  | "E"
  | "F"
  | "G"
  | "H"
  | "I"
  | "J"
  | "K"
  | "L"
  | "M"
  | "N"
  | "O"
  | "P"
  | "Q"
  | "R"
  | "S"
  | "T"
  | "U"
  | "V"
  | "W"
  | "X"
  | "Y"
  | "Z";
export type DiamondClarity =
  | "FL"
  | "IF"
  | "VVS1"
  | "VVS2"
  | "VS1"
  | "VS2"
  | "SI1"
  | "SI2"
  | "I1"
  | "I2"
  | "I3";
export type DiamondCut = "Excellent" | "Very Good" | "Good" | "Fair" | "Poor";
export type DiamondCertificate = "GIA" | "IGI" | "none";
export type DiamondOrigin = "natural" | "lab";

export interface LocalizedText {
  tr: string;
  en: string;
}

export interface AssetDefinition {
  id: AssetId;
  symbol: string;
  name: LocalizedText;
  shortName: LocalizedText;
  description: LocalizedText;
  category: AssetCategory;
  unit: Unit;
  quoteCurrency: Currency;
  decimals: number;
  baseSymbol: ProviderSymbol;
  derivedFromFx: boolean;
  primaryProvider: ProviderId;
  fallbackProvider?: ProviderId;
}

export interface BaseQuote {
  symbol: ProviderSymbol;
  price: number;
  currency: Currency;
  unit: Unit;
  changePct: number | null;
  changeAbs: number | null;
  previousClose: number | null;
  timestamp: number;
  source: ProviderId;
  delaySeconds: number;
  status: DataStatus;
}

export interface AssetQuote {
  assetId: AssetId;
  unit: Unit;
  priceTry: number | null;
  priceUsd: number | null;
  changePctTry: number | null;
  changePctUsd: number | null;
  changeAbsTry: number | null;
  changeAbsUsd: number | null;
  previousCloseTry: number | null;
  previousCloseUsd: number | null;
  status: DataStatus;
  source: ProviderId;
  lastUpdated: number;
  delaySeconds: number;
  sparkline: number[];
  stale: boolean;
  ageMs: number;
}

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface HistoryResponse {
  assetId: AssetId;
  range: Range;
  interval: Interval;
  currency: Currency;
  candles: Candle[];
  source: ProviderId;
  status: DataStatus;
  delaySeconds: number;
  lastUpdated: number;
  convertedWithFx: boolean;
  note?: LocalizedText;
}

export interface ProviderHealth {
  providerId: ProviderId;
  status: "ok" | "degraded" | "down" | "disabled";
  latencyMs: number | null;
  lastSuccessAt: number | null;
  lastErrorAt: number | null;
  errorCount: number;
  circuitState: CircuitState;
  configured: boolean;
  keySource: ProviderKeySource;
  maskedKey: string | null;
  delaySeconds: number;
}

export interface AdminProviderView extends ProviderHealth {
  name: string;
  docsUrl: string;
  signupUrl: string;
  requiresKey: boolean;
  supports: ProviderSymbol[];
  notes: LocalizedText;
}

export interface MarketSnapshot {
  serverTime: number;
  connection: ConnectionStatus;
  mode: "live" | "mock";
  quotes: Partial<Record<AssetId, AssetQuote>>;
  providers: ProviderHealth[];
}

export interface TickMessage {
  serverTime: number;
  quotes: AssetQuote[];
}

export interface HelloMessage {
  type: "hello";
  serverTime: number;
  mode: "live" | "mock";
}

export interface SnapshotMessage {
  type: "snapshot";
  snapshot: MarketSnapshot;
}

export interface QuotesMessage {
  type: "tick";
  serverTime: number;
  quotes: AssetQuote[];
}

export interface ProviderStatusMessage {
  type: "provider_status";
  providers: ProviderHealth[];
}

export interface PongMessage {
  type: "pong";
  serverTime: number;
}

export interface ErrorMessage {
  type: "error";
  code: string;
  message: string;
}

export type WsServerMessage =
  | HelloMessage
  | SnapshotMessage
  | QuotesMessage
  | ProviderStatusMessage
  | PongMessage
  | ErrorMessage;

export type WsClientMessage =
  | { type: "subscribe"; assetIds: AssetId[] }
  | { type: "ping" };

export interface DiamondInput {
  carat: number;
  color: DiamondColor;
  clarity: DiamondClarity;
  cut: DiamondCut;
  certificate: DiamondCertificate;
  origin: DiamondOrigin;
}

export interface DiamondPriceRange {
  low: number;
  mid: number;
  high: number;
}

export interface DiamondEstimate {
  input: DiamondInput;
  usdPerCarat: DiamondPriceRange;
  totalUsd: DiamondPriceRange;
  totalTry: DiamondPriceRange | null;
  usdTry: number | null;
  referenceVersion: string;
  methodology: LocalizedText;
  status: "estimated";
}

export interface ConverterResult {
  weight: number;
  unit: Unit;
  karat: number;
  pureGrams: number;
  pricePerGram: number;
  total: number;
  currency: Currency;
}
