import 'reflect-metadata';
import express from 'express';
import {AppModule} from './app.module';
import {NestFactory} from '@nestjs/core';
import {requestLogger} from './common/request-logger';
import {APP_VERSION, HOST, PORT, WEB_URL} from './config';
import type {NextFunction, Request, Response} from 'express';
import type {NestExpressApplication} from '@nestjs/platform-express';

const app = await NestFactory.create<NestExpressApplication>(AppModule, {bodyParser: false});
app.enableCors({origin: WEB_URL, exposedHeaders: ['x-app-version']});
if (APP_VERSION) {
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('x-app-version', APP_VERSION!);
    next();
  });
}
app.use('/version', (_req: Request, res: Response) => void res.status(204).end());
app.use(requestLogger);
app.use('/webhook', express.text({type: () => true, limit: '256kb'}));
app.use(express.json({limit: '1mb'}));
app.enableShutdownHooks();
await app.listen(PORT, HOST);
console.log(`API listening on ${HOST}:${PORT}`);
