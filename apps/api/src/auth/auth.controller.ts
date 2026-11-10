import { Controller, Post, Body, Get, UseGuards, HttpCode, HttpStatus, Req } from '@nestjs/common';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { GoogleAuthDto } from './dto/google-auth.dto';
import { VerifyQuizDto } from './dto/verify-quiz.dto';
import { ForgotPasswordDto, ResetPasswordDto, ChangePasswordDto } from './dto/password.dto';
import { clientIp } from './rate-limiter';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';

@ApiTags('Authentication & Onboarding')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new community member' })
  @ApiResponse({ status: 201, description: 'User registered successfully' })
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log in to the sanctuary' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  async login(@Body() dto: LoginDto, @Req() req: any) {
    return this.authService.login(dto, clientIp(req));
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Email a single-use password reset link (same reply whether or not the account exists)' })
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: any) {
    return this.authService.forgotPassword(dto.email, clientIp(req));
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Choose a new password using the emailed link' })
  async resetPassword(@Body() dto: ResetPasswordDto, @Req() req: any) {
    return this.authService.resetPassword(dto.token, dto.newPassword, clientIp(req));
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Change password (needs the current one); signs out other devices' })
  async changePassword(@Body() dto: ChangePasswordDto, @CurrentUser() user: any) {
    return this.authService.changePassword(user.id, dto.currentPassword, dto.newPassword);
  }

  @Post('delete-account')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Permanently delete your account (needs your password, or DELETE for Google accounts)' })
  async deleteAccount(@Body() dto: DeleteAccountDto, @CurrentUser() user: any) {
    return this.authService.deleteAccount(user.id, dto);
  }

  @Post('send-password-link')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Email yourself a link to set a password (for Google accounts)' })
  async sendPasswordLink(@CurrentUser() user: any) {
    return this.authService.sendPasswordLinkToMe(user.id);
  }

  @Post('google')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate with Google ID Token or Access Token' })
  @ApiResponse({ status: 200, description: 'Google authentication successful' })
  async googleAuth(@Body() dto: GoogleAuthDto) {
    return this.authService.googleAuth(dto.credential, dto.profile, {
      acceptedTerms: dto.acceptedTerms === true,
      acceptedDataConsent: dto.acceptedDataConsent === true,
    });
  }

  @Get('google/client-id')
  @ApiOperation({ summary: 'Retrieve public Google OAuth Client ID for frontend login' })
  getGoogleClientId() {
    return { clientId: this.authService.getGoogleClientId() };
  }

  @Get('quiz-questions')
  @ApiOperation({ summary: 'Retrieve the 3 This-or-That soft verification questions' })
  getQuizQuestions() {
    return this.authService.getQuizQuestions();
  }

  @Post('verify-quiz')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit answers for the This-or-That soft-gate quiz' })
  async verifyQuiz(@CurrentUser() user: any, @Body() dto: VerifyQuizDto) {
    return this.authService.verifyQuiz(user.id, dto.answers);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current authenticated user and profile' })
  async getMe(@CurrentUser() user: any) {
    return this.authService.getMe(user.id);
  }
}
