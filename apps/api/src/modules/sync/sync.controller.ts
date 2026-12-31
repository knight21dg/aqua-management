import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsInt, IsObject, IsString, IsUUID, Length, Min, ValidateNested } from 'class-validator';
import { Auth, CurrentAuth, RequirePermission } from '../../shared/access';
import { SyncService } from './sync.service';

class OperationDto {
  @IsUUID() opId!: string;
  @IsString() @Length(1, 40) type!: string;
  @IsObject() data!: Record<string, unknown>;
}

class PushDto {
  // 100 operations stay well within the request size limit.
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => OperationDto)
  ops!: OperationDto[];
}

class PullDto {
  @Type(() => Number) @IsInt() @Min(0) cursor = 0;
}

@Controller('sync')
export class SyncController {
  constructor(private readonly sync: SyncService) {}

  /** Each operation is checked on its own (authorize.ts); this only asks for a place in the company. */
  @RequirePermission('farm.view')
  @Post('push')
  @HttpCode(200)
  push(@Body() body: PushDto, @CurrentAuth() me: Auth) {
    return this.sync.push(me.tenant!, me.userId, body.ops);
  }

  @RequirePermission('farm.view')
  @Get('pull')
  pull(@Query() query: PullDto, @CurrentAuth() me: Auth) {
    return this.sync.pull(me.tenant!, me.userId, query.cursor);
  }
}
