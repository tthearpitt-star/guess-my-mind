import { ROOM_CODE_LENGTH } from '@shared/constants/index.ts';
import type { RoomSnapshot } from '@shared/types/index.ts';
import { AnimatePresence, motion } from 'framer-motion';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ConnectionBanner, Toasts } from './components/feedback';
import { ReactionLayer } from './components/Reactions';
import { Button, Panel, Sheet } from './components/ui';
import { useReducedMotion, useRenderTier } from './hooks/useDevice';
import { useT } from './i18n';
import Categories from './pages/Categories';
import CreateRoom from './pages/CreateRoom';
import FinalResults from './pages/FinalResults';
import Game from './pages/Game';
import HowToPlay from './pages/HowToPlay';
import JoinRoom from './pages/JoinRoom';
import Lobby from './pages/Lobby';
import Menu from './pages/Menu';
import Modes from './pages/Modes';
import Reveal from './pages/Reveal';
import RoundResults from './pages/RoundResults';
import Settings, { SettingsForm } from './pages/Settings';
import Setup from './pages/Setup';
import Splash from './pages/Splash';
import Stats from './pages/Stats';
import type { SceneMode } from './scenes/Arena';
import Background2D from './scenes/Background2D';
import { leaveRoom } from './services/actions';
import { audio } from './services/audio';
import { connect } from './services/socket';
import { useGame } from './stores/gameStore';
import { useUi } from './stores/uiStore';

const loadArena = () => import('./scenes/Arena');
const Arena = lazy(loadArena);

type RoomView = 'lobby' | 'game' | 'reveal' | 'results' | 'final' | 'abandoned';

function roomView(room: RoomSnapshot, revealSeen: Record<string, boolean>): RoomView {
  if (room.status === 'abandoned') return 'abandoned';
  if (room.status === 'finished') return 'final';
  if (room.status === 'lobby' || !room.round) return 'lobby';
  const r = room.round;
  if (r.phase === 'answering') return 'game';
  if (r.phase === 'locked') return 'reveal';
  return revealSeen[r.id] ? 'results' : 'reveal';
}

function sceneFor(view: RoomView | null): SceneMode {
  switch (view) {
    case 'lobby':
      return 'lobby';
    case 'game':
    case 'results':
      return 'game';
    case 'reveal':
      return 'reveal';
    case 'final':
      return 'final';
    default:
      return 'menu';
  }
}

function Abandoned() {
  const t = useT();
  return (
    <div className="relative z-10 flex h-full items-center justify-center p-6">
      <Panel strong className="max-w-sm p-6 text-center">
        <div className="mb-2 text-4xl">👋</div>
        <p className="mb-4 font-bold">{t('common.abandoned')}</p>
        <Button full onClick={leaveRoom}>
          {t('final.home')}
        </Button>
      </Panel>
    </div>
  );
}

function Screen({ id, children, reduced }: { id: string; children: ReactNode; reduced: boolean }) {
  return (
    <motion.div
      data-screen={id}
      className="absolute inset-0"
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
      transition={{ duration: reduced ? 0.12 : 0.28, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  );
}

export default function App() {
  const t = useT();
  const screen = useUi((s) => s.screen);
  const go = useUi((s) => s.go);
  const settings = useUi((s) => s.settings);
  const profile = useUi((s) => s.profile);
  const editing = useUi((s) => s.editingRoomSettings);
  const settingsSheet = useUi((s) => s.settingsSheet);
  const setSettingsSheet = useUi((s) => s.setSettingsSheet);
  const setPendingJoin = useUi((s) => s.setPendingJoin);
  const setAfterSetup = useUi((s) => s.setAfterSetup);
  const room = useGame((s) => s.room);
  const revealSeen = useGame((s) => s.revealSeen);
  const tier = useRenderTier();
  const reduced = useReducedMotion();
  const [arenaReady, setArenaReady] = useState(tier === '2d');
  const [arenaFailed, setArenaFailed] = useState(false);

  // Boot: socket + invite links.
  useEffect(() => {
    connect();
    const m = location.pathname.match(/^\/r\/([A-Za-z0-9]+)/);
    if (m?.[1] && m[1].length === ROOM_CODE_LENGTH) setPendingJoin(m[1].toUpperCase());
  }, [setPendingJoin]);

  // Preload the 3D chunk during the splash.
  useEffect(() => {
    if (tier === '2d') {
      setArenaReady(true);
      return;
    }
    const fallback = window.setTimeout(() => setArenaReady(true), 4000);
    loadArena()
      .catch(() => setArenaFailed(true))
      .finally(() => {
        window.clearTimeout(fallback);
        setArenaReady(true);
      });
    return () => window.clearTimeout(fallback);
  }, [tier]);

  // Theme, motion and performance classes on <html>.
  useEffect(() => {
    const html = document.documentElement;
    html.dataset.theme = settings.darkMode ? 'midnight' : 'dusk';
    html.classList.toggle('motion-off', reduced);
    html.classList.toggle('fx-low', tier !== 'high');
    html.lang = settings.language;
  }, [settings.darkMode, settings.language, reduced, tier]);

  useEffect(() => {
    audio.setSfx(settings.sfx);
    audio.setMusic(settings.music);
  }, [settings.sfx, settings.music]);

  const finishSplash = useCallback(() => {
    const pending = useUi.getState().pendingJoinCode;
    if (!profile) {
      if (pending) setAfterSetup('join');
      go('setup');
    } else go(pending ? 'join' : 'menu');
  }, [go, profile, setAfterSetup]);

  const view = room ? roomView(room, revealSeen) : null;
  const scene = sceneFor(view);

  const content = useMemo(() => {
    if (screen === 'splash') return { id: 'splash', node: <Splash ready={arenaReady} onDone={finishSplash} /> };
    if (room && view) {
      if (editing && view === 'lobby') return { id: 'edit', node: <CreateRoom editing /> };
      switch (view) {
        case 'lobby':
          return { id: 'lobby', node: <Lobby room={room} /> };
        case 'game':
          return { id: `game-${room.round?.id}`, node: <Game room={room} /> };
        case 'reveal':
          return { id: `reveal-${room.round?.id}`, node: <Reveal room={room} /> };
        case 'results':
          return { id: `results-${room.round?.id}`, node: <RoundResults room={room} /> };
        case 'final':
          return { id: 'final', node: <FinalResults room={room} /> };
        case 'abandoned':
          return { id: 'abandoned', node: <Abandoned /> };
      }
    }
    switch (screen) {
      case 'setup':
        return { id: 'setup', node: <Setup /> };
      case 'create':
        return { id: 'create', node: <CreateRoom /> };
      case 'join':
        return { id: 'join', node: <JoinRoom /> };
      case 'howto':
        return { id: 'howto', node: <HowToPlay /> };
      case 'modes':
        return { id: 'modes', node: <Modes /> };
      case 'categories':
        return { id: 'categories', node: <Categories /> };
      case 'stats':
        return { id: 'stats', node: <Stats /> };
      case 'settings':
        return { id: 'settings', node: <Settings /> };
      default:
        return { id: 'menu', node: <Menu /> };
    }
  }, [screen, room, view, editing, arenaReady, finishSplash]);

  const background =
    tier === '2d' || arenaFailed ? (
      <Background2D mode={scene} reduced={reduced} />
    ) : (
      <ErrorBoundary fallback={<Background2D mode={scene} reduced={reduced} />} onError={() => setArenaFailed(true)}>
        <Suspense fallback={<Background2D mode={scene} reduced={reduced} />}>
          <Arena mode={scene} tier={tier} reduced={reduced} />
        </Suspense>
      </ErrorBoundary>
    );

  return (
    <div className="fixed inset-0 overflow-hidden bg-bg text-fg">
      <div className="absolute inset-0">{background}</div>
      {/* readability scrim over the 3D scene */}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(9,7,20,0.35)_0%,transparent_22%,transparent_38%,rgba(9,7,20,0.82)_70%,rgba(9,7,20,0.94)_100%)]" />
      <AnimatePresence mode="wait">
        <Screen id={content.id} key={content.id} reduced={reduced}>
          {content.node}
        </Screen>
      </AnimatePresence>
      {room && <ReactionLayer />}
      <ConnectionBanner />
      <Toasts />
      <Sheet open={settingsSheet} onClose={() => setSettingsSheet(false)} title={t('settings.title')}>
        <SettingsForm />
      </Sheet>
    </div>
  );
}
