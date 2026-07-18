import { Body, Controller, Delete, Get, Param, Post, UsePipes } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ShoppingListsService } from './shopping-lists.service';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  CreateShoppingListSchema,
  CreateShoppingListDto,
  AddListItemSchema,
  AddListItemDto,
} from './dto/shopping-list.schemas';

@ApiTags('shopping-lists')
@ApiBearerAuth()
@Controller('shopping-lists')
export class ShoppingListsController {
  constructor(private shoppingListsService: ShoppingListsService) {}

  @Post()
  @UsePipes(new ZodValidationPipe(CreateShoppingListSchema))
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateShoppingListDto) {
    return this.shoppingListsService.create(user.id, dto);
  }

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.shoppingListsService.listForUser(user.id);
  }

  @Post(':id/items')
  @UsePipes(new ZodValidationPipe(AddListItemSchema))
  addItem(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AddListItemDto,
  ) {
    return this.shoppingListsService.addItem(id, user.id, dto);
  }

  @Delete(':id/items/:itemId')
  removeItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.shoppingListsService.removeItem(id, itemId, user.id);
  }

  @Get(':id/cart-items')
  toCartItems(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.shoppingListsService.toCartItems(id, user.id);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.shoppingListsService.remove(id, user.id);
  }
}
