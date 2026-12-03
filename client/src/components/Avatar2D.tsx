import { HAIR_COLORS, SKIN_TONES } from '@shared/constants/index.ts';
import type { AvatarConfig } from '@shared/types/index.ts';
import { useId } from 'react';
import type { AvatarReaction } from '../stores/gameStore';

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function Hair({ style, color }: { style: number; color: string }) {
  switch (style) {
    case 0: // spiky
      return <path d="M28 44 L30 26 L37 34 L41 20 L47 31 L53 18 L57 31 L64 21 L66 34 L72 27 L72 44 Q50 30 28 44Z" fill={color} />;
    case 1: // bob
      return <path d="M27 50 Q25 22 50 22 Q75 22 73 50 L68 50 Q66 32 50 31 Q34 32 32 50Z" fill={color} />;
    case 2: // bun
      return (
        <g fill={color}>
          <circle cx="50" cy="17" r="8" />
          <path d="M29 42 Q30 24 50 24 Q70 24 71 42 Q60 31 50 31 Q40 31 29 42Z" />
        </g>
      );
    case 3: // mohawk
      return <path d="M44 34 L46 14 L50 22 L54 14 L56 34 Q50 30 44 34Z" fill={color} />;
    case 4: // curly
      return (
        <g fill={color}>
          {[30, 37, 44, 51, 58, 65, 70].map((x, i) => (
            <circle key={x} cx={x} cy={i % 2 ? 26 : 30} r="7" />
          ))}
        </g>
      );
    case 5: // long
      return <path d="M27 72 Q22 24 50 22 Q78 24 73 72 L66 72 Q68 36 50 32 Q32 36 34 72Z" fill={color} />;
    case 6: // buzz
      return <path d="M31 40 Q32 25 50 25 Q68 25 69 40 Q50 33 31 40Z" fill={color} opacity="0.85" />;
    default: // cap
      return (
        <g>
          <path d="M29 38 Q30 21 50 21 Q70 21 71 38Z" fill={color} />
          <path d="M50 36 L82 38 Q80 42 50 40Z" fill={shade(color, -30)} />
        </g>
      );
  }
}

function Accessory({ kind }: { kind: number }) {
  switch (kind) {
    case 1:
      return (
        <g fill="none" stroke="#1b1033" strokeWidth="2.5">
          <circle cx="42" cy="46" r="6" fill="#ffffff22" />
          <circle cx="58" cy="46" r="6" fill="#ffffff22" />
          <path d="M48 46 L52 46" />
        </g>
      );
    case 2:
      return (
        <g>
          <path d="M28 46 Q28 18 50 18 Q72 18 72 46" fill="none" stroke="#1f1235" strokeWidth="4" />
          <rect x="23" y="40" width="8" height="14" rx="4" fill="#38BDF8" />
          <rect x="69" y="40" width="8" height="14" rx="4" fill="#38BDF8" />
        </g>
      );
    case 3:
      return <path d="M36 24 L38 12 L44 19 L50 9 L56 19 L62 12 L64 24Z" fill="#FBBF24" stroke="#b45309" strokeWidth="1" />;
    case 4:
      return (
        <g fill="#1f1235">
          <path d="M31 30 L33 14 L43 25Z" />
          <path d="M69 30 L67 14 L57 25Z" />
          <path d="M34 26 L35 18 L40 24Z" fill="#F472B6" />
          <path d="M66 26 L65 18 L60 24Z" fill="#F472B6" />
        </g>
      );
    case 5:
      return <ellipse cx="50" cy="12" rx="15" ry="4" fill="none" stroke="#FDE68A" strokeWidth="3" />;
    case 6:
      return (
        <g>
          <rect x="31" y="41" width="38" height="9" rx="4.5" fill="#F472B6" opacity="0.92" />
          <path d="M50 42.5 L51.4 45 L54 45.3 L52 47 L52.6 49.5 L50 48.2 L47.4 49.5 L48 47 L46 45.3 L48.6 45Z" fill="#fff" />
        </g>
      );
    default:
      return null;
  }
}

function Face({ expression, reaction }: { expression: number; reaction: AvatarReaction }) {
  const ink = '#1b1033';
  if (reaction === 'laughing' || reaction === 'celebrating' || reaction === 'victory') {
    return (
      <g stroke={ink} strokeWidth="2.4" fill="none" strokeLinecap="round">
        <path d="M38 46 Q42 42 46 46" />
        <path d="M54 46 Q58 42 62 46" />
        <path d="M41 53 Q50 64 59 53 Z" fill={ink} />
      </g>
    );
  }
  if (reaction === 'surprised') {
    return (
      <g fill={ink}>
        <circle cx="42" cy="45" r="3.2" />
        <circle cx="58" cy="45" r="3.2" />
        <ellipse cx="50" cy="57" rx="4" ry="5" />
      </g>
    );
  }
  if (reaction === 'confused') {
    return (
      <g stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round">
        <path d="M37 38 L46 40" />
        <path d="M55 37 L63 35" />
        <circle cx="42" cy="46" r="1.8" fill={ink} />
        <circle cx="58" cy="46" r="1.8" fill={ink} />
        <path d="M43 57 Q47 54 50 57 Q53 60 57 56" />
      </g>
    );
  }
  if (reaction === 'thinking') {
    return (
      <g stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round">
        <circle cx="43" cy="43" r="1.8" fill={ink} />
        <circle cx="59" cy="43" r="1.8" fill={ink} />
        <path d="M45 57 L55 56" />
      </g>
    );
  }
  switch (expression) {
    case 1: // smirk
      return (
        <g stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round">
          <circle cx="42" cy="46" r="2" fill={ink} />
          <circle cx="58" cy="46" r="2" fill={ink} />
          <path d="M44 56 Q52 58 58 52" />
        </g>
      );
    case 2: // wide-eyed
      return (
        <g>
          <circle cx="42" cy="46" r="4.5" fill="#fff" />
          <circle cx="58" cy="46" r="4.5" fill="#fff" />
          <circle cx="42.5" cy="46.5" r="2.4" fill={ink} />
          <circle cx="58.5" cy="46.5" r="2.4" fill={ink} />
          <path d="M45 56 Q50 60 55 56" stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </g>
      );
    case 3: // chill
      return (
        <g stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round">
          <path d="M38 46 L46 46" />
          <path d="M54 46 L62 46" />
          <path d="M44 55 Q50 59 56 55" />
        </g>
      );
    default: // smile
      return (
        <g stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round">
          <circle cx="42" cy="46" r="2" fill={ink} />
          <circle cx="58" cy="46" r="2" fill={ink} />
          <path d="M42 54 Q50 61 58 54" />
        </g>
      );
  }
}

function Outfit({ kind, color }: { kind: number; color: string }) {
  const dark = shade(color, -45);
  const light = shade(color, 40);
  const base = <path d="M20 100 Q20 74 50 72 Q80 74 80 100Z" fill={color} />;
  switch (kind) {
    case 0: // hoodie
      return (
        <g>
          {base}
          <path d="M36 74 Q50 86 64 74" fill="none" stroke={dark} strokeWidth="4" />
          <path d="M46 82 L45 92 M54 82 L55 92" stroke={light} strokeWidth="1.8" />
        </g>
      );
    case 1: // jacket
      return (
        <g>
          {base}
          <path d="M42 73 L50 90 L58 73" fill="#f8f6ff" />
          <path d="M42 73 L50 90 L40 100 M58 73 L50 90 L60 100" fill="none" stroke={dark} strokeWidth="3" />
        </g>
      );
    case 2: // robe
      return (
        <g>
          <path d="M16 100 Q22 72 50 71 Q78 72 84 100Z" fill={dark} />
          <circle cx="36" cy="88" r="2" fill="#FDE68A" />
          <circle cx="62" cy="84" r="1.6" fill="#FDE68A" />
          <circle cx="54" cy="94" r="1.3" fill="#FDE68A" />
        </g>
      );
    case 3: // tee
      return (
        <g>
          {base}
          <path d="M43 73 Q50 79 57 73" fill="none" stroke={dark} strokeWidth="2.5" />
        </g>
      );
    case 4: // armor
      return (
        <g>
          {base}
          <ellipse cx="27" cy="82" rx="10" ry="7" fill="#c7c9d9" />
          <ellipse cx="73" cy="82" rx="10" ry="7" fill="#c7c9d9" />
          <path d="M42 80 L58 80 L56 96 L44 96Z" fill="#e5e7f0" opacity="0.8" />
        </g>
      );
    default: // sweater
      return (
        <g>
          {base}
          <path d="M22 88 L78 88" stroke={light} strokeWidth="4" />
          <path d="M22 95 L78 95" stroke={dark} strokeWidth="3" />
        </g>
      );
  }
}

/** Lightweight SVG avatar — used in UI chips and as the 2D fallback for the 3D arena. */
export function Avatar2D({
  avatar,
  size = 56,
  reaction = 'idle',
  ring,
  className,
  title,
}: {
  avatar: AvatarConfig;
  size?: number;
  reaction?: AvatarReaction;
  ring?: boolean;
  className?: string;
  title?: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const skin = SKIN_TONES[avatar.skin] ?? SKIN_TONES[1];
  const hairColor = HAIR_COLORS[avatar.hairColor] ?? HAIR_COLORS[0];
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={title ?? 'Player avatar'}
    >
      <defs>
        <radialGradient id={`bg-${id}`} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor={shade(avatar.color, 60)} stopOpacity="0.55" />
          <stop offset="100%" stopColor={avatar.color} stopOpacity="0.18" />
        </radialGradient>
        <clipPath id={`clip-${id}`}>
          <circle cx="50" cy="50" r="49" />
        </clipPath>
      </defs>
      <circle cx="50" cy="50" r="49" fill={`url(#bg-${id})`} stroke={ring ? avatar.color : 'transparent'} strokeWidth="2" />
      <g clipPath={`url(#clip-${id})`}>
        <Outfit kind={avatar.outfit} color={avatar.color} />
        <rect x="45" y="62" width="10" height="12" rx="4" fill={shade(skin, -18)} />
        {avatar.hair === 5 && <Hair style={5} color={hairColor} />}
        <circle cx="50" cy="47" r="21" fill={skin} />
        <circle cx="36" cy="53" r="3.4" fill="#f472b6" opacity="0.25" />
        <circle cx="64" cy="53" r="3.4" fill="#f472b6" opacity="0.25" />
        <Face expression={avatar.expression} reaction={reaction} />
        {avatar.hair !== 5 && <Hair style={avatar.hair} color={hairColor} />}
        <Accessory kind={avatar.accessory} />
        {reaction === 'facepalm' && <ellipse cx="50" cy="44" rx="13" ry="9" fill={shade(skin, -10)} stroke={shade(skin, -40)} strokeWidth="1.5" />}
      </g>
      {reaction === 'thinking' && (
        <g fill="#fff">
          <circle cx="80" cy="22" r="3" />
          <circle cx="87" cy="14" r="2.2" />
          <circle cx="92" cy="8" r="1.6" />
        </g>
      )}
    </svg>
  );
}
