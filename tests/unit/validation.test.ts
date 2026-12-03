import { describe, expect, it } from 'vitest';
import { DEFAULT_AVATAR, DEFAULT_SETTINGS } from '../../shared/constants/index.ts';
import { profileSchema, roomCodeSchema, roomSettingsSchema, submitAnswerSchema } from '../../shared/validation/index.ts';

describe('validation', () => {
  it('normalises room codes', () => {
    expect(roomCodeSchema.parse(' ab-c234 ')).toBe('ABC234');
    expect(roomCodeSchema.safeParse('ABC10O').success).toBe(false); // ambiguous characters are not used
  });

  it('cleans display names and enforces limits', () => {
    expect(profileSchema.parse({ name: '  Alex ​ ', avatar: DEFAULT_AVATAR }).name).toBe('Alex');
    expect(profileSchema.safeParse({ name: '   ', avatar: DEFAULT_AVATAR }).success).toBe(false);
    expect(profileSchema.safeParse({ name: 'x'.repeat(21), avatar: DEFAULT_AVATAR }).success).toBe(false);
    expect(profileSchema.safeParse({ name: 'Al', avatar: { ...DEFAULT_AVATAR, hair: 99 } }).success).toBe(false);
    expect(profileSchema.safeParse({ name: 'Al', avatar: { ...DEFAULT_AVATAR, color: '#000000' } }).success).toBe(false);
  });

  it('validates room settings', () => {
    expect(roomSettingsSchema.safeParse(DEFAULT_SETTINGS).success).toBe(true);
    expect(roomSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, rounds: 500 }).success).toBe(false);
    expect(roomSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, timerSeconds: 7 }).success).toBe(false);
    expect(roomSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, categories: [] }).success).toBe(false);
    expect(roomSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, hacked: true }).success).toBe(false);
  });

  it('requires the 18+ confirmation for Spicy mode', () => {
    expect(roomSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, mode: 'spicy', spicy: false }).success).toBe(false);
    expect(roomSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, mode: 'spicy', spicy: true }).success).toBe(true);
  });

  it('rejects scores or extra fields smuggled into a submission', () => {
    const base = { roundId: 'r1', questionId: 'q1', choice: 1, explanation: 'hi' };
    expect(submitAnswerSchema.safeParse(base).success).toBe(true);
    expect(submitAnswerSchema.safeParse({ ...base, score: 9999 }).success).toBe(false);
    expect(submitAnswerSchema.safeParse({ ...base, choice: 4 }).success).toBe(false);
    expect(submitAnswerSchema.safeParse({ ...base, predictedChoice: 2 }).success).toBe(false);
  });
});
