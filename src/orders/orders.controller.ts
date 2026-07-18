import { Body, Controller, Get, Param, Patch, Post, Query, UsePipes } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { OrdersService } from './orders.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  CreateOrderSchema,
  CreateOrderDto,
  UpdateOrderItemsSchema,
  UpdateOrderItemsDto,
  UpdateOrderStatusSchema,
  UpdateOrderStatusDto,
  OrderQuerySchema,
  OrderQueryDto,
} from './dto/order.schemas';

@ApiTags('orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private ordersService: OrdersService) {}

  @Post()
  @UsePipes(new ZodValidationPipe(CreateOrderSchema))
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateOrderDto) {
    return this.ordersService.create(user.id, dto);
  }

  @Get('mine')
  @UsePipes(new ZodValidationPipe(OrderQuerySchema))
  listMine(@CurrentUser() user: AuthenticatedUser, @Query() query: OrderQueryDto) {
    return this.ordersService.listMine(user.id, query);
  }

  @Roles(Role.STAFF, Role.OWNER, Role.SUPER_ADMIN)
  @Get()
  @UsePipes(new ZodValidationPipe(OrderQuerySchema))
  listForAdmin(@Query() query: OrderQueryDto) {
    return this.ordersService.listForAdmin(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.ordersService.findOne(id, { id: user.id, role: user.role as Role });
  }

  @Roles(Role.STAFF, Role.OWNER, Role.SUPER_ADMIN)
  @Patch(':id/items')
  @UsePipes(new ZodValidationPipe(UpdateOrderItemsSchema))
  updateItems(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateOrderItemsDto,
  ) {
    return this.ordersService.updateItems(id, user.id, dto);
  }

  @Patch(':id/status')
  @UsePipes(new ZodValidationPipe(UpdateOrderStatusSchema))
  updateStatus(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.ordersService.updateStatus(
      id,
      { id: user.id, role: user.role as Role },
      dto.status,
      dto.cancelReason,
    );
  }
}
