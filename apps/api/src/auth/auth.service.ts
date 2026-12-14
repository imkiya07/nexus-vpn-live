import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { MailerService } from '../mailer/mailer.service';

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private mailer: MailerService) {}

  signCustomer(user: { id: string; email: string }) {
    return jwt.sign({ sub: user.id, email: user.email, kind: 'customer' }, process.env.JWT_SECRET || '', { expiresIn: '7d' });
  }
  signAdmin(admin: { id: string; email: string; role: string }) {
    return jwt.sign({ sub: admin.id, email: admin.email, role: admin.role, kind: 'admin' }, process.env.ADMIN_JWT_SECRET || '', { expiresIn: '7d' });
  }

  async signup(name: string, email: string, password: string) {
    email = email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new BadRequestException({ code: 'EMAIL_TAKEN', message: 'Email already registered' });
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await this.prisma.user.create({ data: { name, email, passwordHash } });
    return { token: this.signCustomer(user), user: { id: user.id, name: user.name, email: user.email } };
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' });
    }
    if (user.suspendedAt) {
      throw new UnauthorizedException({
        code: 'ACCOUNT_SUSPENDED',
        message: 'Your account is suspended. Contact support.',
      });
    }
    return { token: this.signCustomer(user), user: { id: user.id, name: user.name, email: user.email } };
  }

  async forgotPassword(email: string) {
    // Always 200 {ok:true} — no user enumeration. Reset tokens live 1 hour,
    // are single-use, and only their sha256 hash is stored.
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (user) {
      const raw = crypto.randomBytes(32).toString('hex');
      await this.prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash: crypto.createHash('sha256').update(raw).digest('hex'), expiresAt: new Date(Date.now() + 3600_000) },
      });
      const origin = process.env.WEB_ORIGIN || 'http://localhost:3000';
      await this.mailer.send(user.email, 'Reset your Biku VPN password', `Reset your password: ${origin}/reset-password?token=${raw}\nThis link expires in 1 hour.`);
    }
    return { ok: true };
  }

  async resetPassword(token: string, password: string) {
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    const rec = await this.prisma.passwordResetToken.findFirst({ where: { tokenHash: hash } });
    if (!rec || rec.usedAt || rec.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException({ code: 'INVALID_TOKEN', message: 'Invalid or expired reset token' });
    }
    await this.prisma.user.update({ where: { id: rec.userId }, data: { passwordHash: await bcrypt.hash(password, 10) } });
    await this.prisma.passwordResetToken.update({ where: { id: rec.id }, data: { usedAt: new Date() } });
    return { ok: true };
  }
}
