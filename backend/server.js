// SmartSpend AI - Express Backend Server

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import connectDB from './config/db.js';
import authRoutes from './routes/authRoutes.js';

dotenv.config();

const rawOrigins = [
  process.env.CLIENT_URL || 'http://localhost:5173',
  process.env.PRODUCTION_CLIENT_URL || 'https://smart-spend-ai-livid.vercel.app',
]
  .join(',')
  .split(',')
  .map((url) => url.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOrigins = Array.from(new Set(['http://localhost:5173', ...rawOrigins]));

export const createApp = (configureRoutes) => {
  const app = express();

  app.disable('x-powered-by');
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin.replace(/\/+$/, ''))) {
          callback(null, true);
        } else {
          const corsError = new Error('Origin not allowed by CORS policy');
          corsError.statusCode = 403;
          callback(corsError);
        }
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '16kb' }));

  app.use('/api/auth', authRoutes);

  if (typeof configureRoutes === 'function') {
    configureRoutes(app);
  }

  app.get('/api/health', (req, res) => {
    res.status(200).json({
      status: 'ok',
      message: 'SmartSpend AI backend is running',
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', (req, res) => {
    res.status(404).json({
      success: false,
      message: 'API route not found',
    });
  });

  app.use((err, req, res, _next) => {
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({
        success: false,
        message: 'Invalid JSON request payload',
      });
    }

    if (err && err.statusCode === 403) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: origin not allowed by CORS',
      });
    }

    const status = err && err.statusCode ? err.statusCode : 500;
    return res.status(status).json({
      success: false,
      message: status >= 500 ? 'Internal server error' : err.message || 'Request error',
    });
  });

  return app;
};

const app = createApp();
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  }
};

const __filename = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  startServer();
}

export default app;
