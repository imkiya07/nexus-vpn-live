import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';

function verify(req: any, secretEnv: string, kind: string) {
  const header = req.headers?.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Missing bearer token' });
  try {
    const payload: any = jwt.verify(token, process.env[secretEnv] || '');
    // Customer and admin tokens are signed with different secrets AND carry a
    // kind claim; each side rejects the other's tokens.
    if (payload.kind !== kind) throw new Error('wrong kind');
    return payload;
  } catch {
    throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Invalid token' });
  }
}

@Injectable()
export class CustomerGuard implements CanActivate {
  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const p = verify(req, 'JWT_SECRET', 'customer');
    req.user = { id: p.sub, email: p.email };
    return true;
  }
}

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    const p = verify(req, 'ADMIN_JWT_SECRET', 'admin');
    req.admin = { id: p.sub, email: p.email, role: p.role };
    return true;
  }
}

// Support role is read-only: any non-GET admin route requires role=admin.
@Injectable()
export class AdminWriteGuard implements CanActivate {
  canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest();
    if (req.method !== 'GET' && req.admin?.role !== 'admin') {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Support role is read-only' });
    }
    return true;
  }
}
