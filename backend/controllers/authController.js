// SmartSpend AI - Google Authentication Controller

import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { isGoogleOAuthConfigured, verifyGoogleIdToken } from '../config/oauth.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isJwtConfigured = () => {
  const secret = process.env.JWT_SECRET || '';
  return Boolean(secret && secret !== 'YOUR_LONG_RANDOM_SECRET' && secret.length >= 16);
};

const generateAuthToken = (user) => {
  return jwt.sign(
    {
      email: user.email,
      authProvider: user.authProvider,
      tokenVersion: typeof user.tokenVersion === 'number' ? user.tokenVersion : 0,
    },
    process.env.JWT_SECRET,
    {
      algorithm: 'HS256',
      subject: user._id.toString(),
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
      issuer: 'smartspend-ai-api',
      audience: 'smartspend-ai-client',
    }
  );
};

const formatSafeUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  profilePicture: user.profilePicture || '',
});

export const createGoogleAuthHandler = (verifyToken = verifyGoogleIdToken) => async (req, res) => {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid request body',
      });
    }

    const { idToken } = req.body;

    if (typeof idToken !== 'string' || !idToken.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Google ID token is required',
      });
    }

    if (!isJwtConfigured() || (verifyToken === verifyGoogleIdToken && !isGoogleOAuthConfigured())) {
      return res.status(500).json({
        success: false,
        message: 'Authentication service is not properly configured',
      });
    }

    let payload;
    try {
      payload = await verifyToken(idToken.trim());
    } catch {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired Google ID token',
      });
    }

    if (!payload || !payload.sub || !payload.email) {
      return res.status(401).json({
        success: false,
        message: 'Unable to verify Google account identity',
      });
    }

    if (payload.email_verified !== true) {
      return res.status(403).json({
        success: false,
        message: 'Google account email must be verified',
      });
    }

    const googleId = String(payload.sub).trim();
    const normalizedEmail = String(payload.email).trim().toLowerCase();

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Google account email format is invalid',
      });
    }

    const resolvedName =
      typeof payload.name === 'string' && payload.name.trim()
        ? payload.name.trim()
        : normalizedEmail.split('@')[0];
    const profilePicture =
      typeof payload.picture === 'string' && /^https?:\/\//i.test(payload.picture)
        ? payload.picture
        : '';

    let user = await User.findOne({
      $or: [{ googleId }, { email: normalizedEmail }],
    });

    if (!user) {
      user = await User.create({
        name: resolvedName,
        email: normalizedEmail,
        googleId,
        profilePicture,
        authProvider: 'google',
      });
    } else {
      if (user.authProvider !== 'google' && !user.googleId) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email already exists using password login',
        });
      }

      if (user.googleId && user.googleId !== googleId) {
        return res.status(409).json({
          success: false,
          message: 'Account conflict detected for this email address',
        });
      }

      if (resolvedName && user.name !== resolvedName) {
        user.name = resolvedName;
      }
      if (profilePicture && user.profilePicture !== profilePicture) {
        user.profilePicture = profilePicture;
      }

      if (user.isModified()) {
        await user.save();
      }
    }

    const token = generateAuthToken(user);

    return res.status(200).json({
      success: true,
      message: 'Google login successful',
      token,
      user: formatSafeUser(user),
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email or Google ID already exists',
      });
    }

    if (error && error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid user profile data',
      });
    }

    console.error('Google authentication error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Authentication failed. Please try again later.',
    });
  }
};

export const googleAuth = createGoogleAuthHandler();

export const getCurrentUser = async (req, res) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized',
    });
  }

  return res.status(200).json({
    success: true,
    user: formatSafeUser(req.user),
  });
};

export const logoutUser = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized',
      });
    }

    await User.findByIdAndUpdate(req.userId, { $inc: { tokenVersion: 1 } });

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    console.error('Logout error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to complete logout. Please try again.',
    });
  }
};
