import { create } from 'zustand';
import { DEFAULT_AVATAR } from '@shared/constants/index.ts';
import type { GameModeId } from '@shared/types/index.ts';
import { storage, type StoredProfile } from '../services/storage';

/** Fill in avatar fields added in newer versions so old saved profiles stay valid. */
function normalizeProfile(p: StoredProfile | null): StoredProfile | null {
  if (!p || typeof p.name !== 'string') return null;
  return { name: p.name, avatar: { ...DEFAULT_AVATAR, ...(p.avatar ?? {}) } };
}

export type Screen =
  | 'splash'
  | 'menu'
  | 'setup'
  | 'create'
  | 'join'
  | 'howto'
  | 'modes'
  | 'categories'
  | 'stats'
  | 'settings';

export type GraphicsQuality = 'auto' | 'high' | 'low' | '2d';
export type AnimationLevel = 'full' | 'reduced' | 'minimal';

export interface Settings {
  music: boolean;
  sfx: boolean;
  haptics: boolean;
  graphics: GraphicsQuality;
  animation: AnimationLevel;
  reducedMotion: boolean;
  darkMode: boolean;
  language: string;
  shareNames: boolean;
  keepHistory: boolean;
}

const prefersReduced =
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export const DEFAULT_UI_SETTINGS: Settings = {
  music: false,
  sfx: true,
  haptics: true,
  graphics: 'auto',
  animation: prefersReduced ? 'minimal' : 'full',
  reducedMotion: !!prefersReduced,
  darkMode: true,
  language: 'en',
  shareNames: true,
  keepHistory: true,
};

export interface Toast {
  id: number;
  kind: 'info' | 'warning' | 'success' | 'error';
  message: string;
}

type AfterSetup = 'create' | 'join' | 'quick' | 'menu' | null;

interface UiState {
  screen: Screen;
  profile: StoredProfile | null;
  settings: Settings;
  afterSetup: AfterSetup;
  pendingJoinCode: string | null;
  createPreset: GameModeId | null;
  editingRoomSettings: boolean;
  settingsSheet: boolean;
  toasts: Toast[];
  go: (screen: Screen) => void;
  setProfile: (p: StoredProfile) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  setAfterSetup: (a: AfterSetup) => void;
  setPendingJoin: (code: string | null) => void;
  setCreatePreset: (m: GameModeId | null) => void;
  setEditingRoomSettings: (v: boolean) => void;
  setSettingsSheet: (v: boolean) => void;
  toast: (message: string, kind?: Toast['kind']) => void;
  dismissToast: (id: number) => void;
}

let toastId = 0;

export const useUi = create<UiState>((set, get) => ({
  screen: 'splash',
  profile: normalizeProfile(storage.getProfile()),
  settings: { ...DEFAULT_UI_SETTINGS, ...(storage.getSettings<Partial<Settings>>() ?? {}) },
  afterSetup: null,
  pendingJoinCode: null,
  createPreset: null,
  editingRoomSettings: false,
  settingsSheet: false,
  toasts: [],
  go: (screen) => set({ screen }),
  setProfile: (p) => {
    storage.setProfile(p);
    set({ profile: p });
  },
  updateSettings: (patch) => {
    const settings = { ...get().settings, ...patch };
    storage.setSettings(settings);
    set({ settings });
  },
  setAfterSetup: (afterSetup) => set({ afterSetup }),
  setPendingJoin: (pendingJoinCode) => set({ pendingJoinCode }),
  setCreatePreset: (createPreset) => set({ createPreset }),
  setEditingRoomSettings: (editingRoomSettings) => set({ editingRoomSettings }),
  setSettingsSheet: (settingsSheet) => set({ settingsSheet }),
  toast: (message, kind = 'info') => {
    const id = ++toastId;
    set({ toasts: [...get().toasts.slice(-2), { id, kind, message }] });
    setTimeout(() => get().dismissToast(id), 3800);
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));
