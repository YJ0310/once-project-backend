const express = require('express');
const { body, query, validationResult } = require('express-validator');
const Board = require('../models/Board');
const Task = require('../models/Task');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Apply auth middleware to all routes
router.use(auth);

// @route   GET /api/boards
// @desc    Get user's boards with pagination and filters
// @access  Private
router.get('/', [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('template').optional().isIn(['course-project', 'club-society', 'personal-study', 'fyp-project', 'custom']),
  query('search').optional().trim()
], async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid query parameters',
        errors: errors.array()
      });
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    const { template, search } = req.query;

    // Build query
    const query = {
      $or: [
        { owner: req.user._id },
        { 'members.user': req.user._id }
      ],
      isArchived: false
    };

    if (template) {
      query.template = template;
    }

    if (search) {
      query.$and = [
        query.$and || {},
        {
          $or: [
            { title: { $regex: search, $options: 'i' } },
            { description: { $regex: search, $options: 'i' } }
          ]
        }
      ];
    }

    const [boards, total] = await Promise.all([
      Board.find(query)
        .populate('owner', 'umId profile.firstName profile.lastName profile.avatar')
        .populate('members.user', 'umId profile.firstName profile.lastName profile.avatar')
        .populate('taskCount')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit),
      Board.countDocuments(query)
    ]);

    res.json({
      status: 'success',
      data: {
        boards,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalBoards: total,
          hasNext: page < Math.ceil(total / limit),
          hasPrev: page > 1
        }
      }
    });

  } catch (error) {
    next(error);
  }
});

// @route   POST /api/boards
// @desc    Create a new board
// @access  Private
router.post('/', [
  body('title')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Title must be between 1 and 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description must not exceed 500 characters'),
  body('template')
    .optional()
    .isIn(['course-project', 'club-society', 'personal-study', 'fyp-project', 'custom'])
    .withMessage('Invalid template'),
  body('isPublic')
    .optional()
    .isBoolean()
    .withMessage('isPublic must be a boolean')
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

    const { title, description, template = 'custom', isPublic = false } = req.body;

    // Create board with template
    const board = Board.createWithTemplate({
      title,
      description,
      template,
      owner: req.user._id,
      members: [{
        user: req.user._id,
        role: 'owner',
        joinedAt: new Date()
      }],
      settings: {
        isPublic,
        allowComments: true,
        enableNotifications: true
      }
    });

    await board.save();
    await board.populate('owner', 'umId profile.firstName profile.lastName profile.avatar');

    res.status(201).json({
      status: 'success',
      message: 'Board created successfully',
      data: { board }
    });

  } catch (error) {
    next(error);
  }
});

// @route   GET /api/boards/:id
// @desc    Get board details
// @access  Private
router.get('/:id', async (req, res, next) => {
  try {
    const board = await Board.findById(req.params.id)
      .populate('owner', 'umId profile.firstName profile.lastName profile.avatar')
      .populate('members.user', 'umId profile.firstName profile.lastName profile.avatar');

    if (!board) {
      return res.status(404).json({
        status: 'error',
        message: 'Board not found'
      });
    }

    // Check if user has access to board
    const hasAccess = board.owner.equals(req.user._id) || 
      board.members.some(member => member.user.equals(req.user._id)) ||
      board.settings.isPublic;

    if (!hasAccess) {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied'
      });
    }

    // Get tasks for this board
    const tasks = await Task.find({ board: board._id })
      .populate('assignees', 'umId profile.firstName profile.lastName profile.avatar')
      .populate('creator', 'umId profile.firstName profile.lastName profile.avatar')
      .populate('comments.user', 'umId profile.firstName profile.lastName profile.avatar')
      .sort({ position: 1 });

    res.json({
      status: 'success',
      data: {
        board,
        tasks
      }
    });

  } catch (error) {
    next(error);
  }
});

// @route   PUT /api/boards/:id
// @desc    Update board
// @access  Private
router.put('/:id', [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Title must be between 1 and 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description must not exceed 500 characters')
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

    const board = await Board.findById(req.params.id);

    if (!board) {
      return res.status(404).json({
        status: 'error',
        message: 'Board not found'
      });
    }

    // Check if user is owner or admin
    const userMember = board.members.find(member => member.user.equals(req.user._id));
    const canEdit = board.owner.equals(req.user._id) || 
      (userMember && ['admin'].includes(userMember.role));

    if (!canEdit) {
      return res.status(403).json({
        status: 'error',
        message: 'Permission denied'
      });
    }

    // Update allowed fields
    const allowedUpdates = ['title', 'description', 'settings'];
    const updates = {};
    
    Object.keys(req.body).forEach(key => {
      if (allowedUpdates.includes(key)) {
        updates[key] = req.body[key];
      }
    });

    Object.assign(board, updates);
    await board.save();

    await board.populate('owner', 'umId profile.firstName profile.lastName profile.avatar');
    await board.populate('members.user', 'umId profile.firstName profile.lastName profile.avatar');

    res.json({
      status: 'success',
      message: 'Board updated successfully',
      data: { board }
    });

  } catch (error) {
    next(error);
  }
});

// @route   DELETE /api/boards/:id
// @desc    Delete/Archive board
// @access  Private
router.delete('/:id', async (req, res, next) => {
  try {
    const board = await Board.findById(req.params.id);

    if (!board) {
      return res.status(404).json({
        status: 'error',
        message: 'Board not found'
      });
    }

    // Only owner can delete board
    if (!board.owner.equals(req.user._id)) {
      return res.status(403).json({
        status: 'error',
        message: 'Only board owner can delete the board'
      });
    }

    // Archive instead of delete (safer)
    board.isArchived = true;
    board.archivedAt = new Date();
    await board.save();

    res.json({
      status: 'success',
      message: 'Board archived successfully'
    });

  } catch (error) {
    next(error);
  }
});

// @route   POST /api/boards/:id/members
// @desc    Add member to board
// @access  Private
router.post('/:id/members', [
  body('umId')
    .matches(/^[A-Z]{3}\d{6}$/)
    .withMessage('Invalid UM ID format'),
  body('role')
    .optional()
    .isIn(['admin', 'member'])
    .withMessage('Invalid role')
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

    const board = await Board.findById(req.params.id);

    if (!board) {
      return res.status(404).json({
        status: 'error',
        message: 'Board not found'
      });
    }

    // Only owner can add members
    if (!board.owner.equals(req.user._id)) {
      return res.status(403).json({
        status: 'error',
        message: 'Only board owner can add members'
      });
    }

    const { umId, role = 'member' } = req.body;

    // Check if user is already a member
    const existingMember = board.members.find(member => member.user.equals(umId));
    if (existingMember) {
      return res.status(400).json({
        status: 'error',
        message: 'User is already a member'
      });
    }

    // Add new member
    board.members.push({
      user: umId,
      role,
      joinedAt: new Date()
    });
    await board.save();

    // Populate member details
    await board.populate('members.user', 'umId profile.firstName profile.lastName profile.avatar');

    res.json({
      status: 'success',
      message: 'Member added successfully',
      data: { members: board.members }
    });

  } catch (error) {
    next(error);
  }
});

module.exports = router;