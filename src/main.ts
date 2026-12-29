import "reflect-metadata";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import {
  BadRequestException,
  HttpStatus,
  ValidationPipe,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DataSource } from "typeorm";
import express from "express";
import { AppModule } from "./app.module.js";
import { HttpExceptionFilter } from "./common/filters/http-exception.filter.js";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  await app.get(DataSource).query("UPDATE pagos SET moneda = 'USD' WHERE moneda <> 'USD'");

  app.setGlobalPrefix("api/v1");

  const corsOrigins = config
    .get("CORS_ORIGIN", "http://localhost:5173")
    .split(",")
    .map((x: string) => x.trim())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins.length === 1 ? corsOrigins[0] : corsOrigins,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      exceptionFactory: (errors) => {
        const messages: string[] = [];
        for (const e of errors)
          if (e.constraints) messages.push(...Object.values(e.constraints));
        return new BadRequestException({
          statusCode: HttpStatus.BAD_REQUEST,
          message: messages.join(". ") || "Datos de entrada inválidos",
        });
      },
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());

  const uploadDir = resolve(config.get("UPLOAD_DIR", "uploads"));
  mkdirSync(uploadDir, { recursive: true });
  app
    .getHttpAdapter()
    .getInstance()
    .use("/api/v1/uploads", express.static(uploadDir));
  const options = new DocumentBuilder()
    .setTitle("Loteo Balcarce Norte API")
    .setDescription(
      "API para administrar loteos, usuarios, ventas, cuotas y cobranzas.",
    )
    .setVersion("2.0.0")
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, options);
  SwaggerModule.setup("api/v1/docs", app, document);

  const port = Number(config.get("PORT", 3000));
  await app.listen(port, "0.0.0.0");
}
bootstrap();
