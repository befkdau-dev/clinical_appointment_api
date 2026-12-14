import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthUser } from '../common/decorators.js';
import { UsersService } from '../users/users.service.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly users: UsersService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: process.env.JWT_ACCESS_SECRET!,
      algorithms: ['HS256'],
    });
  }

  /** Looked up on every request so deactivation and role changes apply immediately. */
  async validate(payload: { sub: string; ver: number }): Promise<AuthUser> {
    const user = await this.users.findActive(payload.sub);
    // The version check makes tokens issued before a password change stop working.
    if (!user || user.tokenVersion !== payload.ver)
      throw new UnauthorizedException();
    return { id: user.id, email: user.email, role: user.role };
  }
}
