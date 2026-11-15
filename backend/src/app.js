import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { authRouter } from './routes/auth.routes.js';
import { errorMiddleware } from './middleware/error.middleware.js';
import { notFoundMiddleware } from './middleware/notFound.middleware.js';
import { healthRouter } from './routes/health.routes.js';
import { workspaceRouter } from './routes/workspace.routes.js';
import { catalogRouter } from './routes/catalog.routes.js';
import { contactRouter } from './routes/contact.routes.js';
import { filesRouter } from './routes/files.routes.js';
import { usersRouter } from './routes/users.routes.js';

export const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    origin: env.clientOrigins,
    credentials: true,
  })
);
app.use(
  rateLimit({
    windowMs: env.rateLimitWindowMs,
    limit: env.rateLimitMax,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // Плеер делает отдельный запрос на каждую перемотку; ссылки и так подписаны и ограничены по времени.
    skip: req => req.path.startsWith('/api/files/'),
  })
);
app.use(express.json({ limit: env.jsonLimit }));
app.use(express.urlencoded({ extended: true, limit: env.jsonLimit }));
app.use(cookieParser());

if (!env.isProduction) {
  app.use(morgan('dev'));
}

app.get('/', (_req, res) => {
  res.json({
    service: 'speakquick-api',
    status: 'ok',
  });
});

app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/catalog', catalogRouter);
app.use('/api/contact', contactRouter);
app.use('/api/workspace', workspaceRouter);
app.use('/api/files', filesRouter);
app.use('/api/users', usersRouter);

app.use(notFoundMiddleware);
app.use(errorMiddleware);
