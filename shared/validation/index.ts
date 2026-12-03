import { z } from 'zod';
import {
  ACCESSORIES,
  AVATAR_COLORS,
  CATEGORY_IDS,
  EXPLANATION_MAX,
  EXPRESSIONS,
  HAIR_COLORS,
  HAIR_STYLES,
  MAX_ROUNDS,
  MIN_ROUNDS,
  NAME_MAX,
  OUTFITS,
  REACTION_EMOJIS,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  SKIN_TONES,
  TIMER_OPTIONS,
} from '../constants/index.ts';
import { GAME_MODES } from '../constants/modes.ts';
import type { CategoryId, GameModeId } from '../types/index.ts';

const modeIds = GAME_MODES.map((m) => m.id) as [GameModeId, ...GameModeId[]];
const categoryIds = CATEGORY_IDS as [CategoryId, ...CategoryId[]];

const index = (max: number) => z.number().int().min(0).max(max - 1);

// Strip control/invisible characters and collapse whitespace; keeps emoji and non-Latin scripts.
const INVISIBLE = new RegExp('[\\u0000-\\u001F\\u007F-\\u009F\\u200B-\\u200F\\u2028-\\u202E\\u2066-\\u2069]', 'g');
const cleanText = (s: string) =>
  s
    .replace(/\s+/g, ' ')
    .replace(INVISIBLE, '')
    .trim();

export const displayNameSchema = z
  .string()
  .transform(cleanText)
  .pipe(z.string().min(1, 'Name is required').max(NAME_MAX, `Max ${NAME_MAX} characters`));

export const avatarSchema = z.object({
  hair: index(HAIR_STYLES.length),
  hairColor: index(HAIR_COLORS.length),
  outfit: index(OUTFITS.length),
  accessory: index(ACCESSORIES.length),
  color: z.enum(AVATAR_COLORS as unknown as [string, ...string[]]),
  skin: index(SKIN_TONES.length),
  expression: index(EXPRESSIONS.length),
});

export const profileSchema = z.object({
  name: displayNameSchema,
  avatar: avatarSchema,
});

export const roomSettingsSchema = z
  .object({
    mode: z.enum(modeIds),
    rounds: z.number().int().min(MIN_ROUNDS).max(MAX_ROUNDS),
    categories: z
      .array(z.enum(categoryIds))
      .min(1, 'Pick at least one category')
      .max(categoryIds.length)
      .transform((arr) => Array.from(new Set(arr))),
    specialRounds: z.boolean(),
    timerSeconds: z
      .number()
      .int()
      .refine((n) => (TIMER_OPTIONS as readonly number[]).includes(n), 'Invalid timer'),
    explanation: z.enum(['off', 'optional', 'required']),
    spicy: z.boolean(),
  })
  .strict()
  .superRefine((s, ctx) => {
    const mode = GAME_MODES.find((m) => m.id === s.mode);
    if (mode?.adult && !s.spicy) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Confirm everyone is 18+ to play Spicy mode', path: ['spicy'] });
    }
  });

const codePattern = new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`);
export const roomCodeSchema = z
  .string()
  .transform((s) => s.toUpperCase().replace(/[^A-Z0-9]/g, ''))
  .pipe(z.string().regex(codePattern, 'That room code looks wrong'));

export const createRoomSchema = z.object({ settings: roomSettingsSchema }).strict();
export const joinRoomSchema = z.object({ code: roomCodeSchema }).strict();
export const readySchema = z.object({ ready: z.boolean() }).strict();
export const updateSettingsSchema = z.object({ settings: roomSettingsSchema }).strict();

const choice = z.number().int().min(0).max(3);

export const submitAnswerSchema = z
  .object({
    roundId: z.string().min(1).max(64),
    questionId: z.string().min(1).max(64),
    choice,
    explanation: z.string().max(EXPLANATION_MAX * 2).transform(cleanText).pipe(z.string().max(EXPLANATION_MAX)),
  })
  .strict();

export const heartSchema = z.object({ roundId: z.string().min(1).max(64) }).strict();

export const nextRoundSchema = z.object({ roundId: z.string().min(1).max(64) }).strict();

export const reactionSchema = z
  .object({ emoji: z.enum(REACTION_EMOJIS as unknown as [string, ...string[]]) })
  .strict();

export const handshakeSchema = z.object({
  sessionToken: z.string().regex(/^[A-Za-z0-9_-]{20,128}$/).optional(),
  profile: profileSchema.optional(),
});

export type SubmitAnswerInput = z.infer<typeof submitAnswerSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;

/** Format the first zod issue as a friendly message. */
export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  return issue ? issue.message : 'Invalid input';
}
