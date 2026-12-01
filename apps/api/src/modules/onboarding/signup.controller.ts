import { Body, Controller, Headers, Post, Res } from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { Response } from 'express';
import { Auth, CurrentAuth, SignedIn } from '../../shared/access';
import { AppError } from '../../shared/errors';
import { SignupDto } from './signup.dto';
import { SignupService } from './signup.service';

@Controller('tenants')
export class SignupController {
  constructor(private readonly signup: SignupService) {}

  @SignedIn()
  @Post()
  async create(
    @Body() body: SignupDto,
    @Headers('idempotency-key') key: string | undefined,
    @CurrentAuth() me: Auth,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (!key || !isUUID(key)) throw new AppError('VALIDATION_FAILED', ['Idempotency-Key']);
    const { created, ...result } = await this.signup.createCompany(me.userId, me.sessionId, key, body);
    response.status(created ? 201 : 200);
    return result;
  }
}
