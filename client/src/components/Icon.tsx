import {
  Brain,
  Camera,
  CircleHelp,
  Coins,
  Dices,
  Heart,
  House,
  Link2,
  Repeat,
  Rocket,
  Sparkles,
  Tornado,
  Trophy,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';

/** Explicit map keeps the bundle small (no wildcard icon import). */
const ICONS: Record<string, LucideIcon> = {
  Brain,
  Link2,
  Tornado,
  Camera,
  Repeat,
  Sparkles,
  Zap,
  Users,
  Heart,
  Rocket,
  Home: House,
  Dices,
  Coins,
  HelpCircle: CircleHelp,
  Trophy,
};

export function NamedIcon({ name, className, size = 20 }: { name: string; className?: string; size?: number }) {
  const Cmp = ICONS[name] ?? Sparkles;
  return <Cmp className={className} size={size} aria-hidden />;
}
