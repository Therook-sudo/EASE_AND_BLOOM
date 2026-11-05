import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { json, urlencoded } from 'express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  // Increase payload limits for media attachments (photos, voice notes, avatars)
  app.use(json({ limit: '50mb' }));
  app.use(urlencoded({ limit: '50mb', extended: true }));
  
  app.setGlobalPrefix('api');
  app.useGlobalFilters(new AllExceptionsFilter());
  
  app.enableCors({
    origin: (origin, callback) => {
      // Allow same-origin/server-to-server calls (no Origin header, e.g. curl, mobile PWAs)
      if (!origin) return callback(null, true);
      const allowedOrigins = [
        'https://easeandbloom.org',
        'https://www.easeandbloom.org',
        'https://app.easeandbloom.org',
        'http://localhost:3000',
        'http://localhost:4000',
      ];
      if (
        allowedOrigins.includes(origin) ||
        origin.endsWith('.easeandbloom.org') ||
        origin.endsWith('.vercel.app')
      ) {
        return callback(null, true);
      }
      // SECURITY: reject unknown origins instead of silently allowing them
      return callback(null, false);
    },
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('Ease & Bloom API')
    .setDescription('Backend API for women\'s wellness community')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
    
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT || 4000;
  await app.listen(port);
  console.log(`🌸 Ease & Bloom API listening on port ${port}`);
}
bootstrap();
