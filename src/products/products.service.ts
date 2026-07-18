import { Injectable, NotFoundException } from '@nestjs/common';
import { Availability } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto, UpdateProductDto, ProductQueryDto } from './dto/product.schemas';

function computeAvailability(stock: number, lowStockAt: number): Availability {
  if (stock <= 0) return Availability.OUT_OF_STOCK;
  if (stock <= lowStockAt) return Availability.LOW_STOCK;
  return Availability.IN_STOCK;
}

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateProductDto) {
    const availability = computeAvailability(dto.stock, dto.lowStockAt);
    return this.prisma.product.create({ data: { ...dto, availability } });
  }

  async findAll(query: ProductQueryDto) {
    const where = {
      isActive: true,
      categoryId: query.categoryId,
      name: query.search ? { contains: query.search, mode: 'insensitive' as const } : undefined,
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: { name: 'asc' },
        include: { category: true },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      items,
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    };
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { category: true },
    });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  async update(id: string, dto: UpdateProductDto) {
    const existing = await this.findOne(id);
    const stock = dto.stock ?? existing.stock;
    const lowStockAt = dto.lowStockAt ?? existing.lowStockAt;
    const availability = computeAvailability(stock, lowStockAt);
    return this.prisma.product.update({ where: { id }, data: { ...dto, availability } });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.product.update({ where: { id }, data: { isActive: false } });
  }

  async lowStock() {
    return this.prisma.product.findMany({
      where: { isActive: true, availability: { in: [Availability.LOW_STOCK, Availability.OUT_OF_STOCK] } },
      orderBy: { stock: 'asc' },
    });
  }
}
