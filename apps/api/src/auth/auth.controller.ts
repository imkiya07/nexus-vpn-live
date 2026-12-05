import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { SignupDto, LoginDto, ForgotDto, ResetDto } from '../common/dto';
import { CustomerGuard } from '../common/guards';
import { PrismaService } from '../prisma/prisma.service';

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService, private prisma: PrismaService) {}
  @Post('signup') signup(@Body() d: SignupDto) { return this.auth.signup(d.name, d.email, d.password); }
  @Post('login') login(@Body() d: LoginDto) { return this.auth.login(d.email, d.password); }
  @Post('forgot-password') forgot(@Body() d: ForgotDto) { return this.auth.forgotPassword(d.email); }
  @Post('reset-password') reset(@Body() d: ResetDto) { return this.auth.resetPassword(d.token, d.password); }
  @Get('me') @UseGuards(CustomerGuard)
  async me(@Req() req: any) {
    const u = await this.prisma.user.findUnique({ where: { id: req.user.id } });
    return { id: u.id, name: u.name, email: u.email, createdAt: u.createdAt };
  }
}
