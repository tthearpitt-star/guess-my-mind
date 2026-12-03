import { ADULT_CATEGORIES, DEFAULT_SETTINGS, modeById } from '@shared/constants/index.ts';
import type { GameModeId, RoomSettings } from '@shared/types/index.ts';
import { useGame } from '../stores/gameStore';
import { useUi } from '../stores/uiStore';
import { audio } from './audio';
import { clearInviteUrl, emitAck } from './socket';

const ui = () => useUi.getState();

/** Build sensible settings for a mode (used by Play Now and the mode presets). */
export function settingsForMode(mode: GameModeId, base: RoomSettings = DEFAULT_SETTINGS): RoomSettings {
  const m = modeById(mode);
  // Never carry adult categories into a room that hasn't confirmed 18+.
  const categories = m.defaultCategories.filter((c) => base.spicy || !ADULT_CATEGORIES.includes(c));
  return {
    ...base,
    mode,
    rounds: m.defaultRounds,
    categories: categories.length ? categories : ['romance'],
    timerSeconds: m.fixedTimer ?? m.rules.timerSeconds,
    explanation: m.fixedExplanation ?? m.rules.explanation,
  };
}

export function needsProfile(next: 'create' | 'join' | 'quick'): boolean {
  if (ui().profile) return false;
  ui().setAfterSetup(next);
  ui().go('setup');
  return true;
}

export async function createRoom(settings: RoomSettings): Promise<boolean> {
  const res = await emitAck<{ code: string }>('room:create', { settings });
  if (!res.ok) {
    ui().toast(res.error ?? 'Could not create the room', 'error');
    return false;
  }
  audio.play('join');
  return true;
}

export async function quickPlay(): Promise<void> {
  if (needsProfile('quick')) return;
  await createRoom(settingsForMode('classic'));
}

export async function joinRoom(code: string): Promise<boolean> {
  const res = await emitAck('room:join', { code });
  if (!res.ok) {
    ui().toast(res.error ?? 'Could not join that room', 'error');
    return false;
  }
  ui().setPendingJoin(null);
  return true;
}

export async function leaveRoom(): Promise<void> {
  await emitAck('room:leave', {});
  useGame.getState().clearRoom();
  clearInviteUrl();
  ui().go('menu');
}
