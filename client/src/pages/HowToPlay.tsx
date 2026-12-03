import { SPECIAL_ROUNDS } from '@shared/constants/index.ts';
import { Eye, Heart, Lock, MessageCircleHeart, Pointer, Share2, Users } from 'lucide-react';
import { NamedIcon } from '../components/Icon';
import { PageShell, Panel, SectionLabel } from '../components/ui';
import { useT } from '../i18n';
import { useUi } from '../stores/uiStore';

const STEPS = [
  { icon: Users, title: 'Pair up', text: 'One of you creates a private room and shares the 6-character code or invite link. No accounts needed.' },
  { icon: Eye, title: 'Same question', text: 'You both get the same question with four answers.' },
  { icon: Heart, title: 'Pick ONE answer', text: 'Choose whatever is true for YOU. No guessing, no predicting — just be honest.' },
  { icon: Pointer, title: '“Who’s more likely?”', text: 'Some questions ask who something is true for. Point at the person — you both have to agree.' },
  { icon: Lock, title: 'Lock in', text: 'Your answer is sealed on the server. Your partner only sees that you’re done.' },
  { icon: Share2, title: 'Reveal together', text: 'When you’ve both locked in, the answers flip at the same moment. Same answer = SYNCED! 💞' },
  { icon: MessageCircleHeart, title: 'Heart their reason', text: 'Love why they picked it? Tap ❤️ to give your Sync Score a boost.' },
];

const SCORING = [
  ['Same answer', '+10'],
  ['Matching streak (2, 3, 4… in a row)', '+2 / +4 / +6…'],
  ['Hearting your partner’s reason', '+3 (more in Romance & Deep Talk)'],
  ['Speed bonus (Speed Sync)', 'up to +5'],
  ['Both right on a trivia question', '+5'],
  ['Impossible & Mystery rounds', '+15'],
  ['Final Sync (last round)', '+30'],
  ['Double or Nothing', '×2, or −5 if you miss'],
];

export default function HowToPlay() {
  const t = useT();
  const go = useUi((s) => s.go);
  return (
    <PageShell title={t('menu.howTo')} onBack={() => go('menu')}>
      <p className="mb-4 text-muted">
        Soul Sync is a game you play <b className="text-fg">together</b>. Every point goes into one shared Sync Score — at the end you’ll see how compatible you
        really are.
      </p>
      <ol className="mb-5 space-y-2">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <Panel className="flex gap-3 p-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-300">
                <s.icon size={20} />
              </span>
              <div>
                <div className="font-bold">
                  {i + 1}. {s.title}
                </div>
                <p className="text-sm text-muted">{s.text}</p>
              </div>
            </Panel>
          </li>
        ))}
      </ol>
      <SectionLabel>Sync score</SectionLabel>
      <Panel className="mb-2 p-2">
        <table className="w-full text-sm">
          <tbody>
            {SCORING.map(([k, v]) => (
              <tr key={k} className="border-b border-line/50 last:border-0">
                <td className="px-2 py-2 text-muted">{k}</td>
                <td className="px-2 py-2 text-right font-display font-black text-gold">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
      <p className="mb-5 px-1 text-xs text-muted">
        Different answers never lose points (except in Double or Nothing). At the end your compatibility is the share of rounds you matched: from 👀 Beautiful
        Strangers to 💞 Soulmates.
      </p>
      <SectionLabel>Spicy 18+</SectionLabel>
      <Panel className="mb-5 p-3 text-sm text-muted">
        🌶️ Flirty, cheeky adult questions are <b className="text-fg">off by default</b>. The host can switch them on only after confirming everyone in the room is
        18 or older, and anyone joining a spicy room confirms their age too.
      </Panel>
      <SectionLabel>Special rounds</SectionLabel>
      <div className="grid gap-2 sm:grid-cols-2">
        {SPECIAL_ROUNDS.map((s) => (
          <Panel key={s.id} className="p-3">
            <div className="flex items-center gap-2 font-bold">
              <NamedIcon name={s.icon} size={16} className="text-gold" />
              {s.name}
            </div>
            <p className="text-sm text-muted">{s.description}</p>
            <p className="mt-1 text-xs font-semibold text-gold/90">{s.rulesText}</p>
          </Panel>
        ))}
      </div>
    </PageShell>
  );
}
