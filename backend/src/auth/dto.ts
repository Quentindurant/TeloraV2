import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';
export class LoginDto {
  @IsEmail() @MaxLength(200) email: string;
  @IsString() @Length(1, 200) password: string;
}
export class CodeDto {
  @Matches(/^\d{6}$/, { message: 'Le code fait 6 chiffres' }) code: string;
}
export class InviteDto {
  @Matches(/^[A-Za-z0-9_-]{43}$/, { message: 'Lien invalide ou expiré' }) token: string;
}
export class AcceptDto extends InviteDto {
  @IsString() @Length(12, 200, { message: 'Le mot de passe doit faire au moins 12 caractères' }) password: string;
}
