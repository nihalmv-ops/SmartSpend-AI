// SmartSpend AI - JWT Authentication Middleware

import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const isJwtConfigured = () => {
  const secret = process.env.JWT_SECRET || '';
  return Boolean(secret && secret !== 'YOUR_LONG_RANDOM_SECRET' && secret.length >= 16);
};

export const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized, authentication token missing',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized, authentication token missing',
      });
    }

    if (!isJwtConfigured()) {
      return res.status(500).json({
        success: false,
        message: 'Authentication service is not properly configured',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET, {
        algorithms: ['HS256'],
        issuer: 'smartspend-ai-api',
        audience: 'smartspend-ai-client',
      });
    } catch (err) {
      if (err && err.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          message: 'Session expired, please sign in again',
        });
      }
      return res.status(401).json({
        success: false,
        message: 'Not authorized, invalid authentication token',
      });
    }

    if (!decoded || !decoded.sub) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized, invalid authentication token',
      });
    }

    const user = await User.findById(decoded.sub).select('-password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized, user account not found',
      });
    }

    const tokenVersion = typeof decoded.tokenVersion === 'number' ? decoded.tokenVersion : 0;
    const currentVersion = typeof user.tokenVersion === 'number' ? user.tokenVersion : 0;
    if (tokenVersion !== currentVersion) {
      return res.status(401).json({
        success: false,
        message: 'Session has been logged out or revoked',
      });
    }

    req.userId = user._id.toString();
    req.user = user;
    return next();
  } catch (error) {
    console.error('Authentication middleware error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Authentication check failed',
    });
  }
};

export const requireOwnership = (getOwnerId) => async (req, res, next) => {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized',
      });
    }

    const ownerId = await getOwnerId(req);
    if (!ownerId || String(ownerId) !== req.userId) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you do not have access to this resource',
      });
    }

    return next();
  } catch (error) {
    console.error('Ownership check error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Authorization check failed',
    });
  }
};
