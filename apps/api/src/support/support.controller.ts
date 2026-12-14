import { randomBytes } from 'node:crypto';
import * as bcrypt from 'bcryptjs';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  AdminGuard,
  AdminWriteGuard,
  CustomerGuard,
  DEFAULT_PERMISSIONS,
  PERMISSION_MODULES,
  hashApiKey,
} from '../common/guards';

async function audit(
  prisma: PrismaService,
  req: any,
  action: string,
  entity: string,
  entityId: string | null,
  details?: any,
) {
  await prisma.auditLog.create({
    data: {
      adminId: req.admin?.id ?? null,
      adminEmail: req.admin?.email ?? "",
      action,
      entity,
      entityId,
      details: details ?? {},
    },
  });
}

async function isPremium(prisma: PrismaService, userId: string) {
  const now = new Date();
  const sub = await prisma.subscription.findFirst({
    where: { userId, status: 'active', currentPeriodEnd: { gt: now } },
    include: { plan: true },
  });
  return !!sub && sub.plan.tier === 'premium';
}

const ROLES = ['admin', 'support', 'finance', 'server_manager', 'analyst'];
const TICKET_STATUSES = ['open', 'pending', 'resolved'];

// ---------------- User-facing support tickets ----------------
@Controller('support')
@UseGuards(CustomerGuard)
export class SupportController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('tickets')
  async createTicket(@Req() req: any, @Body() b: any) {
    const subject = String(b.subject ?? '').trim();
    const message = String(b.message ?? '').trim();
    if (!subject || !message) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: 'Subject and message are required.' });
    }
    const ticket = await this.prisma.supportTicket.create({
      data: { userId: req.user.id, email: req.user.email, subject, status: 'open', priority: String(b.priority ?? 'normal') },
    });
    await this.prisma.ticketMessage.create({
      data: { ticketId: ticket.id, sender: 'user', body: message },
    });
    return this.prisma.supportTicket.findUnique({
      where: { id: ticket.id },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
  }

  @Get('tickets')
  async listTickets(@Req() req: any) {
    return this.prisma.supportTicket.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
  }

  @Post('tickets/:id/messages')
  async replyToTicket(@Req() req: any, @Param('id') id: string, @Body() b: any) {
    const body = String(b.body ?? '').trim();
    if (!body) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: 'Message is required.' });
    }
    const ticket = await this.prisma.supportTicket.findFirst({ where: { id, userId: req.user.id } });
    if (!ticket) throw new NotFoundException('Ticket not found');
    const message = await this.prisma.ticketMessage.create({
      data: { ticketId: id, sender: 'user', body },
    });
    if (ticket.status === 'resolved') {
      await this.prisma.supportTicket.update({ where: { id }, data: { status: 'open' } });
    }
    return message;
  }
}

// ---------------- User-facing announcements ----------------
@Controller('announcements')
@UseGuards(CustomerGuard)
export class AnnouncementController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@Req() req: any) {
    const premium = await isPremium(this.prisma, req.user.id);
    const audiences = premium ? ['all', 'premium'] : ['all', 'free'];
    return this.prisma.announcement.findMany({
      where: { status: 'sent', audience: { in: audiences } },
      orderBy: { createdAt: 'desc' },
    });
  }
}

// ---------------- Admin: support tickets ----------------
@Controller('admin/tickets')
@UseGuards(AdminGuard)
export class AdminTicketsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@Query('status') status?: string) {
    const where: any = {};
    if (status && TICKET_STATUSES.includes(status)) where.status = status;
    const tickets = await this.prisma.supportTicket.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
        user: { select: { id: true, name: true, email: true } },
      },
    });
    return tickets.map((t: any) => ({
      ...t,
      messageCount: t.messages.length,
      lastMessageAt: t.messages.length > 0 ? t.messages[t.messages.length - 1].createdAt : t.createdAt,
    }));
  }

  @Get(':id')
  async detail(@Param('id') id: string) {
    const ticket = await this.prisma.supportTicket.findUnique({
      where: { id },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
        user: { select: { id: true, name: true, email: true } },
      },
    });
    if (!ticket) throw new NotFoundException('Ticket not found');
    return ticket;
  }

  @Post(':id/messages')
  async reply(@Req() req: any, @Param('id') id: string, @Body() b: any) {
    const body = String(b.body ?? '').trim();
    if (!body) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: 'Message is required.' });
    }
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id } });
    if (!ticket) throw new NotFoundException('Ticket not found');
    const message = await this.prisma.ticketMessage.create({
      data: { ticketId: id, sender: 'admin', body },
    });
    await audit(this.prisma, req, 'ticket.reply', 'SupportTicket', id, { email: ticket.email });
    return message;
  }

  @Patch(':id/status')
  async setStatus(@Req() req: any, @Param('id') id: string, @Body() b: any) {
    const status = String(b.status ?? '');
    if (!TICKET_STATUSES.includes(status)) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: 'Status must be open, pending or resolved.' });
    }
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id } });
    if (!ticket) throw new NotFoundException('Ticket not found');
    const updated = await this.prisma.supportTicket.update({ where: { id }, data: { status } });
    await audit(this.prisma, req, 'ticket.status', 'SupportTicket', id, { status });
    return updated;
  }
}

// ---------------- Admin: announcements / broadcasts ----------------
@Controller('admin/announcements')
@UseGuards(AdminGuard, AdminWriteGuard)
export class AdminAnnouncementsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list() {
    return this.prisma.announcement.findMany({ orderBy: { createdAt: 'desc' } });
  }

  @Post()
  async create(@Req() req: any, @Body() b: any) {
    const title = String(b.title ?? '').trim();
    const body = String(b.body ?? '').trim();
    const audience = ['all', 'premium', 'free'].includes(b.audience) ? b.audience : 'all';
    if (!title || !body) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: 'Title and body are required.' });
    }
    const created = await this.prisma.announcement.create({
      data: { title, body, audience, status: 'sent', sentAt: new Date() },
    });
    await audit(this.prisma, req, 'announcement.create', 'Announcement', created.id, { title, audience });
    return created;
  }

  @Delete(':id')
  async remove(@Req() req: any, @Param('id') id: string) {
    const existing = await this.prisma.announcement.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Announcement not found');
    await this.prisma.announcement.delete({ where: { id } });
    await audit(this.prisma, req, 'announcement.delete', 'Announcement', id, { title: existing.title });
    return { ok: true };
  }
}

// ---------------- Admin: API keys ----------------
@Controller('admin/api-keys')
@UseGuards(AdminGuard, AdminWriteGuard)
export class AdminApiKeysController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list() {
    return this.prisma.apiKey.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, keyPrefix: true, lastUsedAt: true, revokedAt: true, createdAt: true },
    });
  }

  @Post()
  async create(@Req() req: any, @Body() b: any) {
    const name = String(b.name ?? '').trim();
    if (!name) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: 'A key name is required.' });
    }
    const key = 'bk_live_' + randomBytes(24).toString('base64url');
    const created = await this.prisma.apiKey.create({
      data: { name, keyHash: hashApiKey(key), keyPrefix: key.slice(0, 12) },
    });
    await audit(this.prisma, req, 'api-key.create', 'ApiKey', created.id, { name });
    // The full key is shown only here, once. Only its hash is stored.
    return { id: created.id, name: created.name, keyPrefix: created.keyPrefix, createdAt: created.createdAt, key };
  }

  @Delete(':id')
  async revoke(@Req() req: any, @Param('id') id: string) {
    const existing = await this.prisma.apiKey.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('API key not found');
    await this.prisma.apiKey.update({ where: { id }, data: { revokedAt: new Date() } });
    await audit(this.prisma, req, 'api-key.revoke', 'ApiKey', id, { name: existing.name });
    return { ok: true };
  }
}

// ---------------- Admin: security utilities ----------------
@Controller('admin/security')
@UseGuards(AdminGuard, AdminWriteGuard)
export class AdminSecurityController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('cleanup-audit-logs')
  async cleanupAuditLogs(@Req() req: any) {
    const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const result = await this.prisma.auditLog.deleteMany({ where: { createdAt: { lt: cutoff } } });
    await audit(this.prisma, req, 'audit-log.cleanup', 'AuditLog', null, { removed: result.count });
    return { removed: result.count };
  }
}

// ---------------- Admin: role permissions ----------------
@Controller('admin/role-permissions')
@UseGuards(AdminGuard, AdminWriteGuard)
export class AdminRolesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list() {
    const rows = await this.prisma.rolePermission.findMany();
    const permissions = ROLES.flatMap((role) =>
      PERMISSION_MODULES.map((module) => {
        const row = rows.find((r) => r.role === role && r.module === module);
        return { role, module, level: row?.level ?? DEFAULT_PERMISSIONS[role]?.[module] ?? 'none' };
      }),
    );
    return { roles: ROLES, modules: [...PERMISSION_MODULES], permissions };
  }

  @Put()
  async set(@Req() req: any, @Body() b: any) {
    if (req.admin?.role !== 'admin') {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Only a Super Admin can change role permissions.' });
    }
    const role = String(b.role ?? '');
    const module = String(b.module ?? '');
    const level = String(b.level ?? '');
    if (!ROLES.includes(role) || !PERMISSION_MODULES.includes(module as any) || !['none', 'read', 'write'].includes(level)) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: 'Role, module and level (none|read|write) are required.' });
    }
    const saved = await this.prisma.rolePermission.upsert({
      where: { role_module: { role: role as any, module } },
      update: { level },
      create: { role: role as any, module, level },
    });
    await audit(this.prisma, req, 'role-permission.update', 'RolePermission', saved.id, { role, module, level });
    return saved;
  }
}

// ---------------- Admin: admin users ----------------
@Controller('admin/admin-users')
@UseGuards(AdminGuard, AdminWriteGuard)
export class AdminUsersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list() {
    return this.prisma.adminUser.findMany({
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    });
  }

  @Post()
  async create(@Req() req: any, @Body() b: any) {
    if (req.admin?.role !== 'admin') {
      throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Only a Super Admin can create admin users.' });
    }
    const name = String(b.name ?? '').trim();
    const email = String(b.email ?? '').trim().toLowerCase();
    const password = String(b.password ?? '');
    const role = String(b.role ?? 'support');
    if (!name || !email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: 'A valid name and email are required.' });
    }
    if (password.length < 8) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: 'Password must be at least 8 characters.' });
    }
    if (!ROLES.includes(role)) {
      throw new BadRequestException({ code: 'VALIDATION_ERROR', message: 'Role must be admin, support, finance, server_manager or analyst.' });
    }
    const existing = await this.prisma.adminUser.findUnique({ where: { email } });
    if (existing) {
      throw new BadRequestException({ code: 'EMAIL_TAKEN', message: 'An admin user with this email already exists.' });
    }
    const created = await this.prisma.adminUser.create({
      data: { name, email, passwordHash: await bcrypt.hash(password, 10), role: role as any },
    });
    await audit(this.prisma, req, 'admin-user.create', 'AdminUser', created.id, { email, role });
    return { id: created.id, name: created.name, email: created.email, role: created.role, createdAt: created.createdAt };
  }
}
