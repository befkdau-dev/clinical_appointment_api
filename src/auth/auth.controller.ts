import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomBytes, randomUUID } from 'crypto';
import { Clock } from '../common/clock.js';
import { DataStore } from '../common/data-store.js';
import { Role } from '../common/enums.js';
import {
  LOCK_MINUTES,
  MAX_LOGIN_FAILURES,
  RESET_MINUTES,
  sha256,
} from '../common/security.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { toUserView, User } from '../users/user.model.js';
import { NewAccountDto } from '../users/user.dto.js';
import { UsersService } from '../users/users.service.js';
import { LoginDto } from './auth.dto.js';

// Compared against when the email is unknown, so response time does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly store: DataStore,
    private readonly notifications: NotificationsService,
    private readonly clock: Clock,
  ) {}

  /** Public registration always creates a patient. */
  async register(dto: NewAccountDto) {
    return toUserView(await this.users.create(dto, Role.PATIENT));
  }

  async login({ email, password }: LoginDto) {
    const user = this.users.findByEmail(email);
    const matches = await bcrypt.compare(
      password,
      user?.passwordHash ?? DUMMY_HASH,
    );
    const now = this.clock.now().getTime();
    const failures = this.store.loginFailures.get(email);
    const locked = !!failures && failures.lockedUntil > now;

    if (locked || !user || !matches || !user.isActive) {
      if (user && !locked) this.recordFailure(email, now);
      // The same message in every case, so attackers learn nothing about accounts.
      throw new UnauthorizedException(
        'Invalid email or password, or account temporarily locked',
      );
    }
    this.store.loginFailures.delete(email);
    return this.issueTokens(user);
  }

  private recordFailure(email: string, now: number) {
    const count = (this.store.loginFailures.get(email)?.count ?? 0) + 1;
    const locked = count >= MAX_LOGIN_FAILURES;
    this.store.loginFailures.set(email, {
      count: locked ? 0 : count,
      lockedUntil: locked ? now + LOCK_MINUTES * 60_000 : 0,
    });
  }

  /** Always gives the same answer, whether or not the email has an account. */
  forgotPassword(email: string) {
    const user = this.users.findByEmail(email);
    if (user?.isActive) {
      const token = randomBytes(32).toString('hex');
      this.deleteResetTokens(user.id); // only the newest code works
      this.store.resetTokens.set(sha256(token), {
        userId: user.id,
        expiresAt: this.clock.now().getTime() + RESET_MINUTES * 60_000,
      });
      this.notifications.email(
        user.email,
        'Reset your password',
        `Hello ${user.firstName},\n\nUse this code within ${RESET_MINUTES} minutes with POST /api/auth/reset-password:\n\n${token}\n\nIf you did not ask for this, ignore this email.`,
      );
    }
    return {
      message: 'If that email has an account, a reset code has been sent',
    };
  }

  async resetPassword(token: string, newPassword: string) {
    const key = sha256(token);
    const entry = this.store.resetTokens.get(key);
    this.store.resetTokens.delete(key); // single use, removed before any "await"
    const user = entry && this.users.findActive(entry.userId);
    if (!entry || !user || entry.expiresAt < this.clock.now().getTime()) {
      throw new BadRequestException('Invalid or expired reset code');
    }
    await this.users.setPassword(user, newPassword);
    return { changed: true };
  }

  private deleteResetTokens(userId: string) {
    for (const [key, value] of this.store.resetTokens) {
      if (value.userId === userId) this.store.resetTokens.delete(key);
    }
  }

  /** Rotation: each refresh token works once. Reuse revokes every session of that user. */
  async refresh(refreshToken: string) {
    const { sub, jti } = await this.verify(refreshToken);
    if (!this.store.refreshTokens.delete(jti)) {
      for (const [tokenId, owner] of this.store.refreshTokens) {
        if (owner === sub) this.store.refreshTokens.delete(tokenId);
      }
      throw new UnauthorizedException('Refresh token is no longer valid');
    }
    const user = this.users.findActive(sub);
    if (!user) throw new UnauthorizedException('Account is not active');
    return this.issueTokens(user);
  }

  async logout(refreshToken: string) {
    const { jti } = await this.verify(refreshToken);
    this.store.refreshTokens.delete(jti);
    return { loggedOut: true };
  }

  private async verify(token: string): Promise<{ sub: string; jti: string }> {
    try {
      return await this.jwt.verifyAsync(token, {
        secret: process.env.JWT_REFRESH_SECRET,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  private async issueTokens(user: User) {
    const jti = randomUUID();
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, role: user.role, ver: user.tokenVersion },
      {
        secret: process.env.JWT_ACCESS_SECRET,
        expiresIn: (process.env.JWT_ACCESS_TTL ??
          '15m') as JwtSignOptions['expiresIn'],
      },
    );
    const refreshToken = await this.jwt.signAsync(
      { sub: user.id, jti },
      {
        secret: process.env.JWT_REFRESH_SECRET,
        expiresIn: (process.env.JWT_REFRESH_TTL ??
          '7d') as JwtSignOptions['expiresIn'],
      },
    );
    this.store.refreshTokens.set(jti, user.id);
    return { accessToken, refreshToken, user: toUserView(user) };
  }
}
