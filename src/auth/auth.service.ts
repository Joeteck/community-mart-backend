import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { RequestOtpDto, VerifyOtpDto, RefreshTokenDto } from './dto/auth.schemas';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private auditLog: AuditLogService,
  ) {}

  private generateOtpCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  private otpExpiryMinutes(): number {
    return Number(process.env.OTP_EXPIRY_MINUTES ?? 5);
  }

  /**
   * Issues an OTP for the given phone number, creating the user record on first contact.
   * SMS delivery is stubbed — wire in an SMS provider (e.g. Termii, Twilio) in production.
   * In development the code is logged to the console so flows can be tested end to end.
   */
  async requestOtp(dto: RequestOtpDto) {
    const user = await this.prisma.user.upsert({
      where: { phone: dto.phone },
      update: {},
      create: { phone: dto.phone },
    });

    const code = this.generateOtpCode();
    const codeHash = await bcrypt.hash(code, 10);
    const expiresAt = new Date(Date.now() + this.otpExpiryMinutes() * 60 * 1000);

    await this.prisma.otpCode.create({
      data: { userId: user.id, codeHash, expiresAt },
    });

    if (process.env.SMS_PROVIDER_API_KEY) {
      // TODO: integrate SMS provider send call here.
    } else if (process.env.NODE_ENV !== 'production') {
      // eslint-disable-next-line no-console
      console.log(`[DEV OTP] ${dto.phone} -> ${code} (expires in ${this.otpExpiryMinutes()}m)`);
    }

    return { message: 'OTP sent', expiresInMinutes: this.otpExpiryMinutes() };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const user = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
    if (!user) {
      throw new UnauthorizedException('Invalid phone number or code');
    }

    const latestOtp = await this.prisma.otpCode.findFirst({
      where: { userId: user.id, consumed: false },
      orderBy: { createdAt: 'desc' },
    });

    if (!latestOtp || latestOtp.expiresAt < new Date()) {
      throw new UnauthorizedException('OTP expired or not found — request a new code');
    }

    const isValid = await bcrypt.compare(dto.code, latestOtp.codeHash);
    if (!isValid) {
      throw new UnauthorizedException('Invalid phone number or code');
    }

    await this.prisma.otpCode.update({
      where: { id: latestOtp.id },
      data: { consumed: true },
    });

    const updateData: { name?: string } = {};
    if (dto.name && !user.name) updateData.name = dto.name;

    const updatedUser =
      Object.keys(updateData).length > 0
        ? await this.prisma.user.update({ where: { id: user.id }, data: updateData })
        : user;

    await this.auditLog.record({
      actorId: user.id,
      action: 'LOGIN',
      entityType: 'User',
      entityId: user.id,
    });

    return this.issueTokens(updatedUser.id, updatedUser.phone, updatedUser.role);
  }

  async refresh(dto: RefreshTokenDto) {
    let payload: { sub: string };
    try {
      payload = await this.jwt.verifyAsync(dto.refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET ?? 'change-me-refresh-secret',
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Account not found or disabled');
    }

    return this.issueTokens(user.id, user.phone, user.role);
  }

  private async issueTokens(userId: string, phone: string, role: string) {
    const payload = { sub: userId, phone, role };

    const accessToken = await this.jwt.signAsync(payload, {
      secret: process.env.JWT_ACCESS_SECRET ?? 'change-me-access-secret',
      expiresIn: process.env.JWT_ACCESS_EXPIRY ?? '15m',
    });

    const refreshToken = await this.jwt.signAsync(payload, {
      secret: process.env.JWT_REFRESH_SECRET ?? 'change-me-refresh-secret',
      expiresIn: process.env.JWT_REFRESH_EXPIRY ?? '30d',
    });

    return {
      accessToken,
      refreshToken,
      user: { id: userId, phone, role },
    };
  }
}
