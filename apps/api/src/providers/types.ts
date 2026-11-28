import type {
  Candle,
  Currency,
  DataStatus,
  Interval,
  ProviderId,
  ProviderSymbol,
  Range,
  Unit,
} from "@mygold/shared";

export interface ProviderQuote {
  symbol: ProviderSymbol;
  price: number;
  currency: Currency;
  unit: Unit;
  previousClose: number | null;
  changePct: number | null;
  changeAbs: number | null;
  timestamp: number;
  delaySeconds: number;
  source: ProviderId;
  status: DataStatus;
}

export interface ProviderTestResult {
  ok: boolean;
  latencyMs: number;
  message: string;
  plan: string | null;
}

export interface QuoteProvider {
  readonly id: ProviderId;
  readonly requiresKey: boolean;
  supports(symbol: ProviderSymbol): boolean;
  requestCost(symbols: ProviderSymbol[]): number;
  fetchQuotes(symbols: ProviderSymbol[], apiKey: string): Promise<ProviderQuote[]>;
  fetchHistory?(
    symbol: ProviderSymbol,
    range: Range,
    interval: Interval,
    apiKey: string,
  ): Promise<Candle[] | null>;
  testKey(apiKey: string): Promise<ProviderTestResult>;
}

export const SYMBOL_UNITS: Record<ProviderSymbol, { currency: Currency; unit: Unit }> = {
  XAU_USD: { currency: "USD", unit: "oz" },
  XAG_USD: { currency: "USD", unit: "oz" },
  XPT_USD: { currency: "USD", unit: "oz" },
  XPD_USD: { currency: "USD", unit: "oz" },
  USD_TRY: { currency: "TRY", unit: "USD" },
  COPPER_USD_T: { currency: "USD", unit: "t" },
  ALUMINUM_USD_T: { currency: "USD", unit: "t" },
  NICKEL_USD_T: { currency: "USD", unit: "t" },
  ZINC_USD_T: { currency: "USD", unit: "t" },
};
