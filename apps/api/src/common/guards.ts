import { createHash } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as jwt from 'jsonwebtoken';


function verify(req: any, secretEnv: string, kind: string) {
  const header = req.headers?.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token)
    throw new UnauthorizedException({
      code: 'UNAUTHORIZED',
      message: 'Missing bearer token',
    });
  try {
    const payload: any = jwt.verify(token, process.env[secretEnv] || '');
    // Customer and admin tokens are signed with different secrets AND carry a
    // kind claim; each side rejects the other's tokens.
    if (payload.kind !== kind) throw new Error('wrong kind');
    return payload;
  } catch {
    throw new UnauthorizedException({
      code: 'UNAUTHORIZED',
      message: 'Invalid token',
    });
  }
}

export type PermissionLevel = 'none' | 'read' | 'write';

export const PERMISSION_MODULES = [
  'users',
  'servers',
  'payments',
  'security',
  'settings',
] as const;

export const DEFAULT_PERMISSIONS: Record<
  string,
  Record<string, PermissionLevel>
> = {
  admin: {
    users: 'write',
    servers: 'write',
    payments: 'write',
    security: 'write',
    settings: 'write',
  },
  support: {
    users: 'read',
    servers: 'read',
    payments: 'none',
    security: 'none',
    settings: 'none',
  },
  finance: {
    users: 'read',
    servers: 'none',
    payments: 'write',
    security: 'none',
    settings: 'none',
  },
  server_manager: {
    users: 'read',
    servers: 'write',
    payments: 'none',
    security: 'none',
    settings: 'none',
  },
  analyst: {
    users: 'read',
    servers: 'read',
    payments: 'read',
    security: 'read',
    settings: 'read',
  },
};

/** Map an admin API path to the RBAC module it belongs to. */
export function moduleForPath(path: string): string | null {
  const m = path.match(/^\/api\/admin\/([^/]+)/);
  if (!m) return null;
  const seg = m[1];
  if (seg === 'users' || seg === 'tickets' || seg === 'announcements')
    return 'users';
  if (seg === 'servers') return 'servers';
  if (
    seg === 'invoices' ||
    seg === 'subscriptions' ||
    seg === 'plans' ||
    seg === 'coupons'
  )
    return 'payments';
  if (
    seg === 'api-keys' ||
    seg === 'security' ||
    seg === 'role-permissions' ||
    seg === 'admin-users'
  )
    return 'security';
  if (seg === 'settings' || seg === 'audit-logs') return 'settings';
  return null;
}

export async function loadPermissions(
  prisma: PrismaService,
  role: string,
): Promise<Record<string, PermissionLevel>> {
  const defaults =
    DEFAULT_PERMISSIONS[role] ?? DEFAULT_PERMISSIONS.analyst;
  try {
    const rows = await prisma.rolePermission.findMany({ where: { role: role as any } });
    const out: Record<string, PermissionLevel> = { ...defaults };
    for (const r of rows) out[r.module] = r.level as PermissionLevel;
    return out;
  } catch {
    return defaults;
  }
}

export function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

@Injectable()
export class CustomerGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const p = verify(req, 'JWT_SECRET', 'customer');
    const user = await this.prisma.user.findUnique({
      where: { id: p.sub },
      select: { suspendedAt: true },
    });
    if (user?.suspendedAt) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Your account is suspended. Contact support.',
      });
    }
    req.user = { id: p.sub, email: p.email };
    return true;
  }
}

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const apiKey = req.headers['x-api-key'];
    if (apiKey && typeof apiKey === 'string') {
      // API keys authenticate READ-ONLY access to admin GET endpoints.
      const key = await this.prisma.apiKey.findFirst({
        where: { keyHash: hashApiKey(apiKey), revokedAt: null },
      });
      if (!key) {
        throw new UnauthorizedException({
          code: 'UNAUTHORIZED',
          message: 'Invalid API key',
        });
      }
      await this.prisma.apiKey.update({
        where: { id: key.id },
        data: { lastUsedAt: new Date() },
      });
      req.admin = {
        id: key.id,
        email: `api-key:${key.keyPrefix}`,
        role: 'api-key',
        apiKey: true,
      };
      return true;
    }
    const p = verify(req, 'ADMIN_JWT_SECRET', 'admin');
    req.admin = { id: p.sub, email: p.email, role: p.role };
    return true;
  }
}

// Role-based access: a role may read a module only with read/write, and
// may write a module only with write. Defaults come from
// DEFAULT_PERMISSIONS and can be overridden per role in RolePermission.
@Injectable()
export class AdminWriteGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    if (req.admin?.apiKey) {
      if (req.method !== 'GET') {
        throw new ForbiddenException({
          code: 'FORBIDDEN',
          message: 'API keys are read-only',
        });
      }
      return true;
    }
    const module = moduleForPath(req.path ?? req.url ?? '');
    if (!module) return true;
    const perms = await loadPermissions(this.prisma, req.admin?.role);
    const level = perms[module] ?? 'none';
    if (req.method === 'GET') {
      if (level === 'none') {
        throw new ForbiddenException({
          code: 'FORBIDDEN',
          message: `Role ${req.admin?.role} has no access to ${module}`,
        });
      }
      return true;
    }
    if (level !== 'write') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: `Role ${req.admin?.role} cannot modify ${module}`,
      });
    }
    return true;
  }
}
