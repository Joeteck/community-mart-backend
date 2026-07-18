import { Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async updateProfile(id: string, data: { name?: string }) {
    return this.prisma.user.update({ where: { id }, data });
  }

  // Staff/Owner/Super Admin management — role changes restricted to SUPER_ADMIN at controller level.
  async setRole(id: string, role: Role) {
    return this.prisma.user.update({ where: { id }, data: { role } });
  }

  async list(params: { role?: Role; skip?: number; take?: number }) {
    return this.prisma.user.findMany({
      where: params.role ? { role: params.role } : undefined,
      skip: params.skip ?? 0,
      take: params.take ?? 50,
      orderBy: { createdAt: 'desc' },
    });
  }
}
