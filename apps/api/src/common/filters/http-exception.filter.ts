import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Something went wrong on our end. Please try again shortly.';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();

      if (typeof res === 'string') {
        message = res;
      } else if (typeof res === 'object' && res !== null) {
        const anyRes = res as any;
        if (Array.isArray(anyRes.message)) {
          // Format validation messages nicely
          message = anyRes.message
            .map((m: string) => {
              if (m.includes('property') && m.includes('should not exist')) return '';
              if (m.includes('email must be an email')) return 'Please provide a valid email address.';
              if (m.includes('password must be longer')) return 'Password must be at least 6 characters long.';
              return m;
            })
            .filter(Boolean)
            .join(' ') || 'Please check the information you entered and try again.';
        } else if (typeof anyRes.message === 'string') {
          message = anyRes.message;
        }
      }
    } else if ((exception as any)?.type === 'entity.too.large') {
      status = HttpStatus.PAYLOAD_TOO_LARGE;
      message = 'The uploaded photo or recording is too large. Please select a smaller file.';
    } else {
      this.logger.error('Unhandled system error:', exception);
    }

    // Friendly friendly fallbacks for known HTTP codes
    if (status === HttpStatus.UNAUTHORIZED && message.toLowerCase().includes('unauthorized')) {
      message = 'Incorrect email or password. Please verify your details.';
    } else if (status === HttpStatus.FORBIDDEN && message.toLowerCase().includes('forbidden')) {
      message = 'You do not have permission to access this resource.';
    } else if (status === HttpStatus.NOT_FOUND && message.toLowerCase().includes('cannot')) {
      message = 'The requested item could not be found.';
    }

    response.status(status).json({
      statusCode: status,
      message,
      timestamp: new Date().toISOString(),
    });
  }
}
