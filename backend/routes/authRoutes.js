// SmartSpend AI - Authentication Routes

import express from 'express';
import {
  getCurrentUser,
  googleAuth,
  logoutUser,
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/google', googleAuth);
router.get('/me', protect, getCurrentUser);
router.post('/logout', protect, logoutUser);

export default router;
