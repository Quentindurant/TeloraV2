import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';
export class LoginDto {
  @IsEmail() @MaxLength(200) email: string;
  @IsString() @Length(1, 200) password: string;
}
export class CodeDto {
  @Matches(/^\d{6}$/, { message: 'Le code fait 6 chiffres' }) code: string;
}
