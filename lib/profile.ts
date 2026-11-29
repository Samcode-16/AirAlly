import { z } from "zod";

function keysOf<const T extends readonly (readonly [string, string])[]>(options: T) {
  return options.map(([key]) => key) as { [K in keyof T]: T[K] extends readonly [infer V, string] ? V : never } & [
    string,
    ...string[],
  ];
}

export const MEMBER_OPTIONS = [
  ["child", "Young child"],
  ["elderly", "Elderly"],
  ["respiratory", "Asthma / heart / lung"],
  ["adult", "Healthy adult"],
] as const;

export const COMMUTE_OPTIONS = [
  ["walk", "Walk"],
  ["two-wheeler", "Two-wheeler"],
  ["car", "Car"],
  ["public-transit", "Public transit"],
] as const;

export const COOKING_OPTIONS = [
  ["lpg", "LPG gas"],
  ["induction", "Induction"],
  ["biomass", "Biomass / wood"],
] as const;

export const BUDGET_OPTIONS = [
  ["low", "Low / free"],
  ["medium", "Medium"],
  ["high", "High"],
] as const;

export const LANGUAGE_OPTIONS = [
  ["English", "English"],
  ["Hindi", "हिन्दी (Hindi)"],
  ["Kannada", "ಕನ್ನಡ (Kannada)"],
] as const;

export const QUICK_CITIES = ["Delhi", "Bengaluru", "Mumbai", "Lahore", "Beijing", "London"] as const;

export const MemberEnum = z.enum(keysOf(MEMBER_OPTIONS));
export const CommuteEnum = z.enum(keysOf(COMMUTE_OPTIONS));
export const CookingEnum = z.enum(keysOf(COOKING_OPTIONS));
export const BudgetEnum = z.enum(keysOf(BUDGET_OPTIONS));
export const LanguageEnum = z.enum(keysOf(LANGUAGE_OPTIONS));

export const HouseholdProfileSchema = z.object({
  city: z.string().trim().min(2).max(60),
  members: z
    .array(MemberEnum)
    .max(MEMBER_OPTIONS.length)
    .transform((items) => [...new Set(items)]),
  commute: CommuteEnum,
  cooking: CookingEnum,
  budget: BudgetEnum,
  language: LanguageEnum,
});

export const PlanRequestSchema = HouseholdProfileSchema.extend({
  notes: z.string().trim().max(200).optional(),
});

export type HouseholdProfile = z.infer<typeof HouseholdProfileSchema>;
export type PlanRequest = z.infer<typeof PlanRequestSchema>;

/** Neutralizes triple-quote prompt delimiters, strips control characters, and bounds untrusted text length. */
export function sanitizeUserText(text: string, maxLen: number): string {
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/"""/g, "'")
    .slice(0, maxLen);
}
