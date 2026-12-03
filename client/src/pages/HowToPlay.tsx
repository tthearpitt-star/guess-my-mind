import { SPECIAL_ROUNDS } from '@shared/constants/index.ts';
import { Brain, Eye, Lock, MessageCircle, Share2, Sparkles, Users } from 'lucide-react';
import { NamedIcon } from '../components/Icon';
import { PageShell, Panel, SectionLabel } from '../components/ui';
import { useT } from '../i18n';
import { useUi } from '../stores/uiStore';

const STEPS = [
  { icon: Users, title: 'Pair up', text: 'One player creates a private room and shares the 6-character code or invite link. No accounts needed.' },
  { icon: Brain, title: 'Same question', text: 'You both get the same question with four answers.' },
  { icon: Eye, title: 'Answer privately', text: 'Pick what YOU would choose. Nobody else can see it.' },
  { icon: Sparkles, title: 'Predict them', text: 'Then predict what your opponent will choose — and optionally explain why.' },
  { icon: Lock, title: 'Lock in', text: 'Once you lock, your answers are sealed on the server. The other player only sees that you are done.' },
  { icon: Share2, title: 'Simultaneous reveal', text: 'When both have locked, the server reveals everything to both of you at the same moment.' },
  { icon: MessageCircle, title: 'Confirm the reasoning', text: 'If they predicted you right AND their reasoning is spot on, tap to award them a bonus.' },
];

const SCORING = [
  ['Correct prediction', '+10'],
  ['Reasoning confirmed by the other player', '+5'],
  ['Mind Shield — you read them, they misread you', '+3'],
  ['Perfect Match (both pick the same, when the round rewards it)', '+12–15'],
  ['Speed bonus (Speed mode)', 'up to +5'],
  ['Memory bonus (Memory Test)', '+8'],
  ['Trivia correct (real trivia questions only)', '+5'],
  ['Final Mind Battle prediction', '+25'],
];

export default function HowToPlay() {
  const t = useT();
  const go = useUi((s) => s.go);
  return (
    <PageShell title={t('menu.howTo')} onBack={() => go('menu')}>
      <ol className="mb-5 space-y-2">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <Panel className="flex gap-3 p-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand/25 text-brand-soft">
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
      <SectionLabel>Scoring</SectionLabel>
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
        Different tastes never cost points and there is no “right” answer to a personal question — only predictions score. Answer honestly: your opponent’s points depend on it.
      </p>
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
