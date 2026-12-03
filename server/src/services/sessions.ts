import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { PlayerProfile } from '../types/index.ts';
import type { PersistenceService } from './persistence.ts';

export interface Session {
  playerId: string;
  tokenHash: string;
  profile: PlayerProfile | null;
  lastSeen: number;
  sockets: number;
}

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/**
 * Anonymous sessions. The client stores an opaque random token; the server only keeps its hash.
 * A token maps to a stable public playerId, which is what rooms and opponents see.
 */
export class SessionStore {
  private byHash = new Map<string, Session>();
  private byPlayer = new Map<string, Session>();
  private readonly persistence: PersistenceService;

  constructor(persistence: PersistenceService) {
    this.persistence = persistence;
  }

  async resolve(token: string | undefined): Promise<{ session: Session; token: string; isNew: boolean }> {
    if (token) {
      const hash = hashToken(token);
      const known = this.byHash.get(hash);
      if (known) {
        known.lastSeen = Date.now();
        return { session: known, token, isNew: false };
      }
      const stored = await this.persistence.lookupSession(hash).catch(() => null);
      if (stored) {
        const session = this.store({ playerId: stored.id, tokenHash: hash, profile: stored.profile });
        return { session, token, isNew: false };
      }
    }
    const fresh = randomBytes(32).toString('base64url');
    const session = this.store({ playerId: randomUUID(), tokenHash: hashToken(fresh), profile: null });
    return { session, token: fresh, isNew: true };
  }

  private store(s: Omit<Session, 'lastSeen' | 'sockets'>): Session {
    const session: Session = { ...s, lastSeen: Date.now(), sockets: 0 };
    this.byHash.set(session.tokenHash, session);
    this.byPlayer.set(session.playerId, session);
    return session;
  }

  byPlayerId(id: string): Session | undefined {
    return this.byPlayer.get(id);
  }

  setProfile(session: Session, profile: Omit<PlayerProfile, 'id'>): PlayerProfile {
    session.profile = { id: session.playerId, ...profile };
    this.persistence.upsertUser(session.profile, session.tokenHash);
    return session.profile;
  }

  /** Forget sessions that have been offline for a long time and are not in a room. */
  prune(isInRoom: (playerId: string) => boolean, maxIdleMs = 24 * 3_600_000): void {
    const now = Date.now();
    for (const s of this.byPlayer.values()) {
      if (s.sockets === 0 && now - s.lastSeen > maxIdleMs && !isInRoom(s.playerId)) {
        this.byPlayer.delete(s.playerId);
        this.byHash.delete(s.tokenHash);
      }
    }
  }
}
