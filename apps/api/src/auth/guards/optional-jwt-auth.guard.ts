import { Injectable, ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Same JWT validation as JwtAuthGuard, but never rejects — anonymous members
 * just get `request.user === undefined` (public browsing endpoints).
 */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser = any>(err: any, user: any, info: any): TUser {
    // No error propagation — a bad/absent token simply means "guest".
    return (err || !user ? undefined : user) as TUser;
  }
}
