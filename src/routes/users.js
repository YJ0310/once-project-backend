const express = require('express');
const { body, query, validationResult } = require('express-validator');
const User = require('../models/User');
const Board = require('../models/Board');
const Task = require('../models/Task');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Apply auth middleware to all routes
router.use(auth);

// @route   GET /api/users/profile
// @desc    Get current user profile
// @access  Private
router.get('/profile', async (req, res, next) => {
  try {
    res.json({
      status: 'success',
      data: {
        user: req.user
      }
    });
  } catch (error) {
    next(error);
  }
});

// @route   PUT /api/users/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', [
  body('profile.firstName')
    .optional()
    .trim()
    .isLength({ min: 1 })
    .withMessage('First name is required'),
  body('profile.lastName')
    .optional()
    .trim()
    .isLength({ min: 1 })
    .withMessage('Last name is required'),
  body('profile.faculty')
    .optional()
    .isIn([
      'Faculty of Arts and Social Sciences',
      'Faculty of Business and Accountancy',
      'Faculty of Computer Science and Information Technology',
      'Faculty of Economics and Administration',
      'Faculty of Education',
      'Faculty of Engineering',
      'Faculty of Languages and Linguistics',
      'Faculty of Law',
      'Faculty of Medicine',
      'Faculty of Science',
      'Academy of Islamic Studies',
      'Academy of Malay Studies',
      'Faculty of Built Environment',
      'Faculty of Dentistry'
    ])
    .withMessage('Invalid faculty'),
  body('profile.course')
    .optional()
    .trim()
    .isLength({ min: 1 })
    .withMessage('Course is required'),
  body('profile.yearOfStudy')
    .optional()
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

    const allowedUpdates = ['profile'];
    const updates = {};
    
    Object.keys(req.body).forEach(key => {
      if (allowedUpdates.includes(key)) {
        if (key === 'profile') {
          updates.profile = { ...req.user.profile.toObject(), ...req.body.profile };
        } else {
          updates[key] = req.body[key];
        }
      }
    });

    const user = await User.findByIdAndUpdate(
      req.user._id, 
      updates, 
      { new: true, runValidators: true }
    ).select('-password -refreshTokens');

    res.json({
      status: 'success',
      message: 'Profile updated successfully',
      data: { user }
    });

  } catch (error) {
    next(error);
  }
});

// @route   GET /api/users/search
// @desc    Search users by UM ID or name
// @access  Private
router.get('/search', [
  query('q')
    .trim()
    .isLength({ min: 2 })
    .withMessage('Search query must be at least 2 characters'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 20 })
    .withMessage('Limit must be between 1 and 20')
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

    const { q, limit = 10 } = req.query;

    const searchQuery = {
      $or: [
        { umId: { $regex: q, $options: 'i' } },
        { 'profile.firstName': { $regex: q, $options: 'i' } },
        { 'profile.lastName': { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } }
      ],
      isActive: true,
      _id: { $ne: req.user._id } // Exclude current user
    };

    const users = await User.find(searchQuery)
      .select('umId profile.firstName profile.lastName profile.faculty profile.avatar')
      .limit(parseInt(limit))
      .sort('profile.firstName');

    res.json({
      status: 'success',
      data: { users }
    });

  } catch (error) {
    next(error);
  }
});

// @route   GET /api/users/dashboard
// @desc    Get user dashboard data
// @access  Private
router.get('/dashboard', async (req, res, next) => {
  try {
    // Get user's boards
    const boards = await Board.find({
      $or: [
        { owner: req.user._id },
        { 'members.user': req.user._id }
      ],
      isArchived: false
    })
    .select('title template updatedAt')
    .sort({ updatedAt: -1 })
    .limit(5);

    // Get tasks assigned to user
    const tasks = await Task.find({
      assignees: req.user._id,
      status: { $ne: 'completed' }
    })
    .populate('board', 'title')
    .select('title dueDate priority status board')
    .sort({ dueDate: 1 })
    .limit(10);

    // Get overdue tasks
    const overdueTasks = await Task.find({
      assignees: req.user._id,
      dueDate: { $lt: new Date() },
      status: { $ne: 'completed' }
    }).countDocuments();

    // Get SOS tasks (where user can help)
    const sosTasks = await Task.find({
      'sosFlag.isActive': true,
      board: { 
        $in: await Board.find({
          $or: [
            { owner: req.user._id },
            { 'members.user': req.user._id }
          ]
        }).distinct('_id')
      }
    })
    .populate('board', 'title')
    .populate('sosFlag.requestedBy', 'umId profile.firstName profile.lastName')
    .select('title sosFlag board')
    .sort({ 'sosFlag.requestedAt': -1 })
    .limit(5);

    res.json({
      status: 'success',
      data: {
        summary: {
          totalBoards: boards.length,
          totalTasks: tasks.length,
          overdueTasks,
          sosRequestsCount: sosTasks.length
        },
        recentBoards: boards,
        upcomingTasks: tasks,
        sosRequests: sosTasks
      }
    });

  } catch (error) {
    next(error);
  }
});

// @route   GET /api/users/faculty/:faculty
// @desc    Get users by faculty for collaboration
// @access  Private
router.get('/faculty/:faculty', [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50')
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

    const { faculty } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const query = {
      'profile.faculty': faculty,
      isActive: true,
      _id: { $ne: req.user._id }
    };

    const [users, total] = await Promise.all([
      User.find(query)
        .select('umId profile.firstName profile.lastName profile.course profile.yearOfStudy profile.avatar')
        .sort('profile.yearOfStudy profile.firstName')
        .skip(skip)
        .limit(limit),
      User.countDocuments(query)
    ]);

    res.json({
      status: 'success',
      data: {
        users,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalUsers: total,
          hasNext: page < Math.ceil(total / limit),
          hasPrev: page > 1
        }
      }
    });

  } catch (error) {
    next(error);
  }
});

module.exports = router;
