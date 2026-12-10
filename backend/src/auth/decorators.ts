import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
export const PUBLIC = 'public';
export const PRE_MFA = 'pre_mfa';
export const Public = () => SetMetadata(PUBLIC, true);
export const PreMfa = () => SetMetadata(PRE_MFA, true);
export const CurrentUser = createParamDecorator((_d: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().user);
