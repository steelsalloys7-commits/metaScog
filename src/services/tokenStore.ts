import crypto from 'node:crypto';
import type { SovereignRole } from '../engine.ts';

export interface StoredTokenRecord {
  tokenId: string;
  userId: string;
  sessionId: string;
  role: SovereignRole;
  tokenHash: string;
  label: string;
  expiresAtMs: number;
  revoked: boolean;
  createdAtMs: number;
}

export interface IssuedTokenPair {
  token_id: string;
  paseto_access_token: string;
  refresh_token: string;
  token_hash: string;
  role: SovereignRole;
  expires_at_ms: number;
  label: string;
}

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export class ScopedTokenStore {
  private readonly records = new Map<string, StoredTokenRecord>();
  private readonly signingSecret = crypto.randomBytes(32);

  private signAccessToken(userId: string, sessionId: string, tokenId: string): string {
    const hmac = crypto
      .createHmac('sha256', this.signingSecret)
      .update(`${userId}.${sessionId}.${tokenId}`)
      .digest('hex')
      .slice(0, 32);
    return `v4.local.${userId}.${sessionId}.${hmac}`;
  }

  issue(
    userId: string,
    sessionId: string,
    role: SovereignRole = 'CoExplorer',
    label = 'workspace-session',
  ): IssuedTokenPair {
    const tokenId = `tok_${crypto.randomBytes(12).toString('hex')}`;
    const refreshToken = `rt_${crypto.randomBytes(24).toString('base64url')}`;
    const tokenHash = hashToken(refreshToken);
    const now = Date.now();
    const expiresAtMs = now + TOKEN_TTL_MS;

    const record: StoredTokenRecord = {
      tokenId,
      userId,
      sessionId,
      role,
      tokenHash,
      label: label.slice(0, 80),
      expiresAtMs,
      revoked: false,
      createdAtMs: now,
    };
    this.records.set(tokenId, record);

    return {
      token_id: tokenId,
      paseto_access_token: this.signAccessToken(userId, sessionId, tokenId),
      refresh_token: refreshToken,
      token_hash: tokenHash,
      role,
      expires_at_ms: expiresAtMs,
      label: record.label,
    };
  }

  validateAccessToken(
    accessToken: string,
    expectedUserId?: string,
    expectedSessionId?: string,
  ): { valid: boolean; role?: SovereignRole; userId?: string; sessionId?: string } {
    if (!accessToken.startsWith('v4.local.')) return { valid: false };
    for (const record of this.records.values()) {
      if (record.revoked || record.expiresAtMs <= Date.now()) continue;
      if (expectedUserId && record.userId !== expectedUserId) continue;
      if (expectedSessionId && record.sessionId !== expectedSessionId) continue;

      const candidate = this.signAccessToken(record.userId, record.sessionId, record.tokenId);
      const a = Buffer.from(accessToken, 'utf8');
      const b = Buffer.from(candidate, 'utf8');
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        return {
          valid: true,
          role: record.role,
          userId: record.userId,
          sessionId: record.sessionId,
        };
      }
    }
    return { valid: false };
  }

  rotate(refreshToken: string): IssuedTokenPair | null {
    const incomingHash = hashToken(refreshToken);
    for (const record of this.records.values()) {
      if (record.revoked || record.expiresAtMs <= Date.now()) continue;
      if (safeEqualHex(record.tokenHash, incomingHash)) {
        record.revoked = true;
        return this.issue(record.userId, record.sessionId, record.role, `${record.label}`);
      }
    }
    return null;
  }

  revoke(tokenId: string): boolean {
    const record = this.records.get(tokenId);
    if (!record) return false;
    record.revoked = true;
    return true;
  }

  pruneExpired(nowMs = Date.now()): number {
    let removed = 0;
    for (const [tokenId, record] of this.records.entries()) {
      if (record.expiresAtMs <= nowMs) {
        this.records.delete(tokenId);
        removed += 1;
      }
    }
    return removed;
  }
}
