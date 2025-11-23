const express = require('express');
const jwt = require('jsonwebtoken');
const passport = require('passport');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Generate JWT tokens
const generateTokens = (userId) => {
  const accessToken = jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d'
  });
  
  const refreshToken = jwt.sign({ userId }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRE || '30d'
  });
  
  return { accessToken, refreshToken };
};

// @route   POST /api/auth/register
// @desc    Register a new UM student
// @access  Public
router.post('/register', [
  body('umId')
    .matches(/^[A-Z]{3}\d{6}$/)
    .withMessage('Invalid UM ID format (e.g., ABC123456)'),
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Invalid email address'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters'),
  body('profile.firstName')
    .trim()
    .isLength({ min: 1 })
    .withMessage('First name is required'),
  body('profile.lastName')
    .trim()
    .isLength({ min: 1 })
    .withMessage('Last name is required'),
  body('profile.faculty')
    .notEmpty()
    .withMessage('Faculty is required'),
  body('profile.course')
    .trim()
    .isLength({ min: 1 })
    .withMessage('Course is required'),
  body('profile.yearOfStudy')
    .isInt({ min: 1, max: 6 })
    .withMessage('Year of study must be between 1 and 6')
], async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { umId, email, password, profile } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ email }, { umId }]
    });

    if (existingUser) {
      return res.status(400).json({
        status: 'error',
        message: existingUser.email === email ? 
          'Email is already registered' : 
          'UM ID is already registered'
      });
    }

    // Create new user
    const user = new User({
      umId,
      email,
      password,
      profile
    });

    await user.save();

    // Generate tokens
    const { accessToken, refreshToken } = generateTokens(user._id);

    // Save refresh token to user
    user.refreshTokens.push({
      token: refreshToken,
      createdAt: new Date()
    });
    await user.save();

    res.status(201).json({
      status: 'success',
      message: 'User registered successfully',
      data: {
        user: user.toJSON(),
        accessToken,
        refreshToken
      }
    });

  } catch (error) {
    next(error);
  }
});

// @route   POST /api/auth/login
// @desc    Login user
// @access  Public
router.post('/login', [
  body('identifier')
    .notEmpty()
    .withMessage('UM ID or email is required'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
], async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { identifier, password } = req.body;

    // Find user by email or UM ID
    const user = await User.findOne({
      $or: [
        { email: identifier.toLowerCase() },
        { umId: identifier.toUpperCase() }
      ]
    });

    if (!user) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid credentials'
      });
    }

    // Check password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid credentials'
      });
    }

    // Check if account is active
    if (!user.isActive) {
      return res.status(401).json({
        status: 'error',
        message: 'Account is deactivated. Please contact support.'
      });
    }

    // Generate tokens
    const { accessToken, refreshToken } = generateTokens(user._id);

    // Save refresh token and update last login
    user.refreshTokens.push({
      token: refreshToken,
      createdAt: new Date()
    });
    user.lastLoginAt = new Date();
    await user.save();

    res.json({
      status: 'success',
      message: 'Login successful',
      data: {
        user: user.toJSON(),
        accessToken,
        refreshToken
      }
    });

  } catch (error) {
    next(error);
  }
});

// @route   POST /api/auth/refresh
// @desc    Refresh access token
// @access  Public
router.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(401).json({
        status: 'error',
        message: 'Refresh token required'
      });
    }

    // Verify refresh token
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const user = await User.findById(decoded.userId);

    if (!user || !user.refreshTokens.some(t => t.token === refreshToken)) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid refresh token'
      });
    }

    // Generate new tokens
    const { accessToken, refreshToken: newRefreshToken } = generateTokens(user._id);

    // Remove old refresh token and add new one
    user.refreshTokens = user.refreshTokens.filter(t => t.token !== refreshToken);
    user.refreshTokens.push({
      token: newRefreshToken,
      createdAt: new Date()
    });
    await user.save();

    res.json({
      status: 'success',
      data: {
        accessToken,
        refreshToken: newRefreshToken
      }
    });

  } catch (error) {
    next(error);
  }
});

// @route   POST /api/auth/logout
// @desc    Logout user (invalidate refresh token)
// @access  Private
router.post('/logout', auth, async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (refreshToken) {
      // Remove specific refresh token
      req.user.refreshTokens = req.user.refreshTokens.filter(
        t => t.token !== refreshToken
      );
    } else {
      // Remove all refresh tokens (logout from all devices)
      req.user.refreshTokens = [];
    }

    await req.user.save();

    res.json({
      status: 'success',
      message: 'Logged out successfully'
    });

  } catch (error) {
    next(error);
  }
});

// @route   GET /api/auth/me
// @desc    Get current user profile
// @access  Private
router.get('/me', auth, (req, res) => {
  res.json({
    status: 'success',
    data: {
      user: req.user
    }
  });
});

// @route   GET /api/auth/google
// @desc    Initiate Google OAuth flow
// @access  Public
router.get('/google',
  passport.authenticate('google', { 
    scope: ['profile', 'email'],
    session: false
  })
);

// @route   GET /api/auth/google/callback
// @desc    Google OAuth callback
// @access  Public
router.get('/google/callback',
  passport.authenticate('google', { 
    session: false,
    failureRedirect: `${process.env.FRONTEND_URL}/login?error=oauth_failed`
  }),
  async (req, res) => {
    try {
      const user = req.user;

      // Generate tokens
      const { accessToken, refreshToken } = generateTokens(user._id);

      // Save refresh token
      user.refreshTokens.push({
        token: refreshToken,
        createdAt: new Date()
      });
      user.lastLoginAt = new Date();
      await user.save();

      // Redirect to frontend with tokens
      // If user needs onboarding, redirect to onboarding page
      if (user.needsOnboarding) {
        res.redirect(
          `${process.env.FRONTEND_URL}/onboarding?token=${accessToken}&refresh=${refreshToken}`
        );
      } else {
        res.redirect(
          `${process.env.FRONTEND_URL}/auth/success?token=${accessToken}&refresh=${refreshToken}`
        );
      }
    } catch (error) {
      console.error('Google OAuth callback error:', error);
      res.redirect(`${process.env.FRONTEND_URL}/login?error=server_error`);
    }
  }
);

// @route   PUT /api/auth/complete-onboarding
// @desc    Complete onboarding for Google OAuth users
// @access  Private
router.put('/complete-onboarding', [
  auth,
  body('umId')
    .matches(/^[A-Z]{3}\d{6}$/)
    .withMessage('Invalid UM ID format (e.g., ABC123456)'),
  body('profile.faculty')
    .notEmpty()
    .withMessage('Faculty is required'),
  body('profile.course')
    .trim()
    .isLength({ min: 1 })
    .withMessage('Course is required'),
  body('profile.yearOfStudy')
    .isInt({ min: 1, max: 6 })
    .withMessage('Year of study must be between 1 and 6')
], async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const user = req.user;

    if (!user.needsOnboarding) {
      return res.status(400).json({
        status: 'error',
        message: 'User has already completed onboarding'
      });
    }

    const { umId, profile } = req.body;

    // Check if UM ID is already taken
    const existingUser = await User.findOne({ 
      umId, 
      _id: { $ne: user._id } 
    });

    if (existingUser) {
      return res.status(400).json({
        status: 'error',
        message: 'UM ID is already registered'
      });
    }

    // Update user profile
    user.umId = umId;
    user.profile.faculty = profile.faculty;
    user.profile.course = profile.course;
    user.profile.yearOfStudy = profile.yearOfStudy;
    user.needsOnboarding = false;

    await user.save();

    res.json({
      status: 'success',
      message: 'Onboarding completed successfully',
      data: {
        user: user.toJSON()
      }
    });

  } catch (error) {
    next(error);
  }
});

module.exports = router;
