import { Body, Controller, Get, Post, UsePipes } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { PurchasesService } from './purchases.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CreatePurchaseSchema, CreatePurchaseDto } from './dto/purchase.schemas';

@ApiTags('purchases')
@ApiBearerAuth()
@Roles(Role.STAFF, Role.OWNER, Role.SUPER_ADMIN)
@Controller('purchases')
export class PurchasesController {
  constructor(private purchasesService: PurchasesService) {}

  @Post()
  @UsePipes(new ZodValidationPipe(CreatePurchaseSchema))
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreatePurchaseDto) {
    return this.purchasesService.create(user.id, dto);
  }

  @Get()
  findAll() {
    return this.purchasesService.findAll();
  }
}
