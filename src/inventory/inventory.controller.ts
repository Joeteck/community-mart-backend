import { Body, Controller, Get, Param, Post, UsePipes } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { InventoryService } from './inventory.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AdjustStockSchema, AdjustStockDto } from './dto/inventory.schemas';

@ApiTags('inventory')
@ApiBearerAuth()
@Roles(Role.STAFF, Role.OWNER, Role.SUPER_ADMIN)
@Controller('inventory')
export class InventoryController {
  constructor(private inventoryService: InventoryService) {}

  @Post('adjust')
  @UsePipes(new ZodValidationPipe(AdjustStockSchema))
  adjust(@CurrentUser() user: AuthenticatedUser, @Body() dto: AdjustStockDto) {
    return this.inventoryService.adjustStock(user.id, dto);
  }

  @Get(':productId/ledger')
  ledger(@Param('productId') productId: string) {
    return this.inventoryService.ledgerForProduct(productId);
  }
}
