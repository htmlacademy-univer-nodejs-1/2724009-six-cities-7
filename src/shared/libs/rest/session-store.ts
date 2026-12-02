import { randomBytes } from 'node:crypto';
import { injectable } from 'inversify';

const SESSION_TTL_MS = 60 * 60 * 1000;

type Session = {
  token: string;
  userId: string;
  expiresAt: number;
  expirationTimer: NodeJS.Timeout;
};

@injectable()
export class SessionStore {
  private readonly sessions = new Map<string, Session>();

  public create(userId: string): string {
    const token = randomBytes(32).toString('base64url');
    const expiresAt = Date.now() + SESSION_TTL_MS;
    const expirationTimer = setTimeout(() => this.sessions.delete(token), SESSION_TTL_MS).unref();
    this.sessions.set(token, { token, userId, expiresAt, expirationTimer });
    return token;
  }

  public getUserId(authorization: string | undefined): string | undefined {
    return this.getActiveSession(authorization)?.userId;
  }

  public revoke(authorization: string | undefined): boolean {
    const session = this.getActiveSession(authorization);

    if (!session) {
      return false;
    }

    clearTimeout(session.expirationTimer);
    return this.sessions.delete(session.token);
  }

  private getActiveSession(authorization: string | undefined): Session | undefined {
    const token = authorization?.match(/^Bearer ([A-Za-z0-9_-]+)$/i)?.[1];
    const session = token ? this.sessions.get(token) : undefined;

    if (session && session.expiresAt > Date.now()) {
      return session;
    }

    return undefined;
  }
}
