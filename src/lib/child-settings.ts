/**
 * What a caregiver can set for a child profile. Shared by the forms and the
 * server, so both validate against the same limits.
 */
import { z } from "zod";
import { AGE_BANDS, LANGS } from "./content/schema";

export const AVATARS = ["fox", "bear", "rabbit", "frog", "cat", "panda"] as const;
export type Avatar = (typeof AVATARS)[number];

export const AVATAR_EMOJI: Record<Avatar, string> = {
  fox: "🦊",
  bear: "🐻",
  rabbit: "🐰",
  frog: "🐸",
  cat: "🐱",
  panda: "🐼",
};

export function avatarEmoji(avatar: string): string {
  return AVATAR_EMOJI[avatar as Avatar] ?? AVATAR_EMOJI.fox;
}

export const SESSION_MINUTES = { min: 5, max: 20, default: 10 } as const;
export const DAILY_MINUTES = { min: 5, max: 60, default: 20 } as const;
export const MAX_CHILDREN = 6;

export const childSettingsSchema = z
  .object({
    nickname: z.string().trim().min(1, "Please enter a nickname.").max(24, "Keep the nickname under 25 characters."),
    avatar: z.enum(AVATARS),
    ageBand: z.enum(AGE_BANDS),
    storyLanguage: z.enum(LANGS),
    sessionMinutes: z.coerce.number().int().min(SESSION_MINUTES.min).max(SESSION_MINUTES.max),
    dailyMinutes: z.coerce.number().int().min(DAILY_MINUTES.min).max(DAILY_MINUTES.max),
    narrationEnabled: z.boolean(),
    voiceInputEnabled: z.boolean(),
    continuityEnabled: z.boolean(),
  })
  .refine((value) => value.dailyMinutes >= value.sessionMinutes, {
    path: ["dailyMinutes"],
    message: "The daily limit cannot be shorter than one session.",
  });

export type ChildSettings = z.infer<typeof childSettingsSchema>;
