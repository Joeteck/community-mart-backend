import { Body, Controller, Post, UsePipes } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { Public } from '../common/decorators/public.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  RequestOtpSchema,
  RequestOtpDto,
  VerifyOtpSchema,
  VerifyOtpDto,
  RefreshTokenSchema,
  RefreshTokenDto,
} from './dto/auth.schemas';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Public()
  @Post('otp/request')
  @ApiOperation({ summary: 'Request an OTP code for a phone number' })
  @UsePipes(new ZodValidationPipe(RequestOtpSchema))
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.authService.requestOtp(dto);
  }

  @Public()
  @Post('otp/verify')
  @ApiOperation({ summary: 'Verify OTP and receive access/refresh tokens' })
  @UsePipes(new ZodValidationPipe(VerifyOtpSchema))
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto);
  }

  @Public()
  @Post('refresh')
  @ApiOperation({ summary: 'Exchange a refresh token for a new access token' })
  @UsePipes(new ZodValidationPipe(RefreshTokenSchema))
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto);
  }
}
