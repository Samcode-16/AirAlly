import { z } from "zod";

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

export const MemberEnum = z.enum(["child", "elderly", "respiratory", "adult"]);
export const CommuteEnum = z.enum(["walk", "two-wheeler", "car", "public-transit"]);
export const CookingEnum = z.enum(["lpg", "induction", "biomass"]);
export const BudgetEnum = z.enum(["low", "medium", "high"]);
export const LanguageEnum = z.enum(["English", "Hindi", "Kannada"]);

export const HouseholdProfileSchema = z.object({
  city: z.string().trim().min(2).max(60),
  members: z.array(MemberEnum).max(4),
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

/** Neutralizes triple-quote prompt delimiters and bounds untrusted user text length. */
export function sanitizeUserText(text: string, maxLen: number): string {
  return text.replace(/"""/g, "'").slice(0, maxLen);
}
