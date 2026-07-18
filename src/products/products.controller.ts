import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UsePipes } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { ProductsService } from './products.service';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  CreateProductSchema,
  CreateProductDto,
  UpdateProductSchema,
  UpdateProductDto,
  ProductQuerySchema,
  ProductQueryDto,
} from './dto/product.schemas';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(private productsService: ProductsService) {}

  @Public()
  @Get()
  @UsePipes(new ZodValidationPipe(ProductQuerySchema))
  findAll(@Query() query: ProductQueryDto) {
    return this.productsService.findAll(query);
  }

  @ApiBearerAuth()
  @Roles(Role.STAFF, Role.OWNER, Role.SUPER_ADMIN)
  @Get('low-stock')
  lowStock() {
    return this.productsService.lowStock();
  }

  @Public()
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }

  @ApiBearerAuth()
  @Roles(Role.OWNER, Role.SUPER_ADMIN)
  @Post()
  @UsePipes(new ZodValidationPipe(CreateProductSchema))
  create(@Body() dto: CreateProductDto) {
    return this.productsService.create(dto);
  }

  @ApiBearerAuth()
  @Roles(Role.STAFF, Role.OWNER, Role.SUPER_ADMIN)
  @Patch(':id')
  @UsePipes(new ZodValidationPipe(UpdateProductSchema))
  update(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    return this.productsService.update(id, dto);
  }

  @ApiBearerAuth()
  @Roles(Role.OWNER, Role.SUPER_ADMIN)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.productsService.remove(id);
  }
}
