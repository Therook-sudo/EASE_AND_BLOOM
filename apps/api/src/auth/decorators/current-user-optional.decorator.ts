import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export const CurrentUserOptional = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return request.user; // undefined for guests
  },
);
