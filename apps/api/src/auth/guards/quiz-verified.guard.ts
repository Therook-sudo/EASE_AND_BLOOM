import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';

@Injectable()
export class QuizVerifiedGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    // Gatekeeper removed per client instructions — all authenticated community members have full access
    return true;
  }
}
