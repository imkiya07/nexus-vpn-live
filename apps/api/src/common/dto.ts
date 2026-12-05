import { IsEmail, IsIn, IsInt, IsOptional, IsString, Min, MinLength, IsArray, IsBoolean } from 'class-validator';
export const PERIODS = ['monthly', 'yearly', 'two_year'];
export class SignupDto { @IsString() name: string; @IsEmail() email: string; @IsString() @MinLength(8) password: string; }
export class LoginDto { @IsEmail() email: string; @IsString() password: string; }
export class ForgotDto { @IsEmail() email: string; }
export class ResetDto { @IsString() token: string; @IsString() @MinLength(8) password: string; }
export class CouponValidateDto { @IsString() code: string; @IsString() planId: string; @IsIn(PERIODS) period: string; }
export class CheckoutDto { @IsString() planId: string; @IsIn(PERIODS) period: string; @IsOptional() @IsString() couponCode?: string; }
export class ChangePlanDto { @IsString() planId: string; @IsIn(PERIODS) period: string; }
export class CancelDto { @IsBoolean() atPeriodEnd: boolean; }
export class DeviceKeyDto { @IsString() label: string; }
export class GrantPremiumDto { @IsString() planId: string; @IsInt() @Min(1) days: number; }
