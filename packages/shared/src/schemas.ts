import { z } from "zod";
import {
  ASSET_IDS,
  DIAMOND_CERTIFICATES,
  DIAMOND_CLARITIES,
  DIAMOND_COLORS,
  DIAMOND_CUTS,
  DIAMOND_ORIGINS,
  INTERVALS,
  LOCALES,
  RANGES,
  THEMES,
} from "./constants.js";
import type {
  AssetId,
  DiamondCertificate,
  DiamondClarity,
  DiamondColor,
  DiamondCut,
  DiamondOrigin,
  Interval,
  Locale,
  Range,
  ThemeName,
} from "./types.js";

export const assetIdSchema = z.enum(ASSET_IDS as [AssetId, ...AssetId[]]);
export const rangeSchema = z.enum(RANGES as [Range, ...Range[]]);
export const intervalSchema = z.enum(INTERVALS as [Interval, ...Interval[]]);
export const currencySchema = z.enum(["TRY", "USD"]);
export const localeSchema = z.enum(LOCALES as [Locale, ...Locale[]]);
export const themeSchema = z.enum(THEMES as [ThemeName, ...ThemeName[]]);
export const providerIdSchema = z.enum(["twelvedata", "goldapi", "metalsapi", "tcmb", "mock"]);
export const unitSchema = z.enum(["g", "oz", "kg", "t", "ct", "tola", "USD"]);
export const karatSchema = z.coerce
  .number()
  .int()
  .refine((value) => value === 24 || value === 22 || value === 18 || value === 14, {
    message: "Karat must be one of 24, 22, 18, 14",
  });

export const diamondInputSchema = z.object({
  carat: z.coerce.number().positive().max(100),
  color: z.enum(DIAMOND_COLORS as [DiamondColor, ...DiamondColor[]]),
  clarity: z.enum(DIAMOND_CLARITIES as [DiamondClarity, ...DiamondClarity[]]),
  cut: z.enum(DIAMOND_CUTS as [DiamondCut, ...DiamondCut[]]),
  certificate: z.enum(DIAMOND_CERTIFICATES as [DiamondCertificate, ...DiamondCertificate[]]),
  origin: z.enum(DIAMOND_ORIGINS as [DiamondOrigin, ...DiamondOrigin[]]),
});

export const diamondReferenceSchema = z.object({
  version: z.string().min(1),
  currency: z.literal("USD"),
  effectiveDate: z.string().min(1),
  caratBands: z
    .array(
      z.object({
        min: z.number().nonnegative(),
        max: z.number().positive(),
        baseUsdPerCarat: z.number().positive(),
      }),
    )
    .min(1),
  colorMultipliers: z.record(z.number().positive()),
  clarityMultipliers: z.record(z.number().positive()),
  cutMultipliers: z.record(z.number().positive()),
  certificateMultipliers: z.record(z.number().positive()),
  originMultipliers: z.record(z.number().positive()),
  rangePct: z.object({ low: z.number(), high: z.number() }),
  methodology: z.object({ tr: z.string(), en: z.string() }),
});

export const historyQuerySchema = z.object({
  range: rangeSchema.default("1D"),
  interval: intervalSchema.default("5m"),
  currency: currencySchema.default("TRY"),
});

export const converterQuerySchema = z.object({
  weight: z.coerce.number().positive(),
  unit: unitSchema,
  karat: karatSchema,
  currency: currencySchema.default("TRY"),
});

export const providerKeySchema = z.object({
  apiKey: z.string().trim().min(8).max(512),
  remember: z.boolean().default(true),
});

export const providerTestSchema = z.object({
  apiKey: z.string().trim().min(8).max(512).optional(),
});

export const wsClientMessageSchema = z.union([
  z.object({
    type: z.literal("subscribe"),
    assetIds: z.array(assetIdSchema).max(50),
  }),
  z.object({ type: z.literal("ping") }),
]);

export type DiamondInputSchema = z.infer<typeof diamondInputSchema>;
export type UnitSchema = z.infer<typeof unitSchema>;
export type ConverterQuery = z.infer<typeof converterQuerySchema>;
