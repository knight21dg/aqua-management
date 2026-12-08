import { DynamicModule, Module, ValidationError, ValidationPipe } from '@nestjs/common';
import { APP_GUARD, NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { HealthController } from './health/health.controller';
import { ALERT_SENDER, AlertDelivery, AlertSender } from './modules/alerts/alert.delivery';
import { AdminController } from './modules/company/admin.controller';
import { AdminService } from './modules/company/admin.service';
import { CompanyController } from './modules/company/company.controller';
import { CompanyService } from './modules/company/company.service';
import { FarmController } from './modules/farm/farm.controller';
import { FarmService } from './modules/farm/farm.service';
import { AccessGuard } from './modules/identity/access.guard';
import { AuthController } from './modules/identity/auth.controller';
import { AuthService } from './modules/identity/auth.service';
import { MembersController } from './modules/identity/members.controller';
import { MembersService } from './modules/identity/members.service';
import { OTP_SENDER, OtpSender } from './modules/identity/otp.sender';
import { OtpService } from './modules/identity/otp.service';
import { TokenService } from './modules/identity/token.service';
import { SignupController } from './modules/onboarding/signup.controller';
import { SignupService } from './modules/onboarding/signup.service';
import { SyncController } from './modules/sync/sync.controller';
import { SyncService } from './modules/sync/sync.service';
import { CONFIG, Config } from './shared/config';
import { AppError, ErrorFilter } from './shared/errors';
import { rateLimit, securityHeaders } from './shared/http-guard';
import { invalidFields } from './shared/operation';
import { PrismaService } from './shared/prisma.service';

export interface Dependencies {
  config: Config;
  otpSender: OtpSender;
  /** Absent: alert messages wait until a provider is connected. */
  alertSender?: AlertSender | null;
}

@Module({})
export class AppModule {
  static register({ config, otpSender, alertSender = null }: Dependencies): DynamicModule {
    return {
      module: AppModule,
      controllers: [HealthController, AuthController, SignupController, FarmController, SyncController, MembersController, CompanyController, AdminController],
      providers: [
        { provide: CONFIG, useValue: config },
        { provide: OTP_SENDER, useValue: otpSender },
        { provide: ALERT_SENDER, useValue: alertSender },
        AlertDelivery,
        PrismaService,
        TokenService,
        OtpService,
        AuthService,
        FarmService,
        SignupService,
        SyncService,
        MembersService,
        CompanyService,
        AdminService,
        { provide: APP_GUARD, useClass: AccessGuard },
      ],
    };
  }
}

export async function createApp(dependencies: Dependencies) {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(dependencies), {
    logger: ['error', 'warn'],
    abortOnError: false,
  });
  app.setGlobalPrefix('api/v1');
  app.set('trust proxy', dependencies.config.trustProxyHops);
  app.disable('x-powered-by');
  app.use(securityHeaders(dependencies.config));
  app.use(rateLimit(dependencies.config));
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => new AppError('VALIDATION_FAILED', invalidFields(errors)),
    }),
  );
  app.useGlobalFilters(new ErrorFilter());
  app.enableShutdownHooks();
  return app;
}
