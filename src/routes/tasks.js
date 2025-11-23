const express = require('express');
const { body, validationResult } = require('express-validator');
const Task = require('../models/Task');
const Board = require('../models/Board');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Apply auth middleware to all routes
router.use(auth);

// @route   POST /api/tasks
// @desc    Create a new task
// @access  Private
router.post('/', [
  body('title')
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Title must be between 1 and 200 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Description must not exceed 2000 characters'),
  body('board')
    .isMongoId()
    .withMessage('Valid board ID is required'),
  body('column')
    .notEmpty()
    .withMessage('Column is required'),
  body('priority')
    .optional()
    .isIn(['low', 'medium', 'high', 'critical'])
    .withMessage('Invalid priority level')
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

    const { title, description, board, column, priority, assignees, dueDate, tags } = req.body;

    // Check if board exists and user has access
    const boardDoc = await Board.findById(board);
    if (!boardDoc) {
      return res.status(404).json({
        status: 'error',
        message: 'Board not found'
      });
    }

    const hasAccess = boardDoc.owner.equals(req.user._id) || 
      boardDoc.members.some(member => member.user.equals(req.user._id));

    if (!hasAccess) {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied'
      });
    }

    // Get next position in column
    const lastTask = await Task.findOne({ board, column }).sort({ position: -1 });
    const position = lastTask ? lastTask.position + 1 : 0;

    const task = new Task({
      title,
      description,
      board,
      column,
      creator: req.user._id,
      priority: priority || 'medium',
      assignees: assignees || [],
      dueDate: dueDate || null,
      tags: tags || [],
      position
    });

    await task.save();
    await task.populate(['assignees', 'creator'], 'umId profile.firstName profile.lastName profile.avatar');

    res.status(201).json({
      status: 'success',
      message: 'Task created successfully',
      data: { task }
    });

  } catch (error) {
    next(error);
  }
});

// @route   GET /api/tasks/:id
// @desc    Get task details
// @access  Private
router.get('/:id', async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id)
      .populate('assignees', 'umId profile.firstName profile.lastName profile.avatar')
      .populate('creator', 'umId profile.firstName profile.lastName profile.avatar')
      .populate('comments.user', 'umId profile.firstName profile.lastName profile.avatar')
      .populate('comments.mentions', 'umId profile.firstName profile.lastName')
      .populate('timeTracking.timeEntries.user', 'umId profile.firstName profile.lastName');

    if (!task) {
      return res.status(404).json({
        status: 'error',
        message: 'Task not found'
      });
    }

    // Check board access
    const board = await Board.findById(task.board);
    const hasAccess = board.owner.equals(req.user._id) || 
      board.members.some(member => member.user.equals(req.user._id)) ||
      board.settings.isPublic;

    if (!hasAccess) {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied'
      });
    }

    res.json({
      status: 'success',
      data: { task }
    });

  } catch (error) {
    next(error);
  }
});

// @route   PUT /api/tasks/:id
// @desc    Update task
// @access  Private
router.put('/:id', [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Title must be between 1 and 200 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Description must not exceed 2000 characters')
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

    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({
        status: 'error',
        message: 'Task not found'
      });
    }

    // Check permissions
    const board = await Board.findById(task.board);
    const isOwner = board.owner.equals(req.user._id);
    const isAssignee = task.assignees.some(assignee => assignee.equals(req.user._id));
    const isCreator = task.creator.equals(req.user._id);

    if (!isOwner && !isAssignee && !isCreator) {
      return res.status(403).json({
        status: 'error',
        message: 'Permission denied'
      });
    }

    // Update allowed fields
    const allowedUpdates = ['title', 'description', 'status', 'priority', 'dueDate', 'tags', 'assignees', 'column'];
    const updates = {};
    
    Object.keys(req.body).forEach(key => {
      if (allowedUpdates.includes(key)) {
        updates[key] = req.body[key];
      }
    });

    Object.assign(task, updates);
    await task.save();

    await task.populate(['assignees', 'creator'], 'umId profile.firstName profile.lastName profile.avatar');

    res.json({
      status: 'success',
      message: 'Task updated successfully',
      data: { task }
    });

  } catch (error) {
    next(error);
  }
});

// @route   POST /api/tasks/:id/sos
// @desc    Activate SOS flag on task
// @access  Private
router.post('/:id/sos', [
  body('reason')
    .trim()
    .isLength({ min: 1, max: 500 })
    .withMessage('SOS reason must be between 1 and 500 characters')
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

    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({
        status: 'error',
        message: 'Task not found'
      });
    }

    // Check if user is assignee or creator
    const isAssignee = task.assignees.some(assignee => assignee.equals(req.user._id));
    const isCreator = task.creator.equals(req.user._id);

    if (!isAssignee && !isCreator) {
      return res.status(403).json({
        status: 'error',
        message: 'Only task assignees or creator can request SOS'
      });
    }

    await task.activateSOS(req.body.reason, req.user._id);

    res.json({
      status: 'success',
      message: 'SOS flag activated successfully',
      data: { sosFlag: task.sosFlag }
    });

  } catch (error) {
    next(error);
  }
});

// @route   DELETE /api/tasks/:id/sos
// @desc    Clear SOS flag on task
// @access  Private
router.delete('/:id/sos', async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({
        status: 'error',
        message: 'Task not found'
      });
    }

    // Check permissions (owner, creator, or person who requested SOS)
    const board = await Board.findById(task.board);
    const isOwner = board.owner.equals(req.user._id);
    const isCreator = task.creator.equals(req.user._id);
    const requestedBySelf = task.sosFlag.requestedBy && task.sosFlag.requestedBy.equals(req.user._id);

    if (!isOwner && !isCreator && !requestedBySelf) {
      return res.status(403).json({
        status: 'error',
        message: 'Permission denied'
      });
    }

    await task.clearSOS();

    res.json({
      status: 'success',
      message: 'SOS flag cleared successfully'
    });

  } catch (error) {
    next(error);
  }
});

// @route   POST /api/tasks/:id/comments
// @desc    Add comment to task
// @access  Private
router.post('/:id/comments', [
  body('content')
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Comment must be between 1 and 1000 characters')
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

    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({
        status: 'error',
        message: 'Task not found'
      });
    }

    const { content, mentions = [] } = req.body;

    task.comments.push({
      user: req.user._id,
      content,
      mentions,
      createdAt: new Date()
    });

    await task.save();
    await task.populate('comments.user', 'umId profile.firstName profile.lastName profile.avatar');

    res.status(201).json({
      status: 'success',
      message: 'Comment added successfully',
      data: { 
        comment: task.comments[task.comments.length - 1]
      }
    });

  } catch (error) {
    next(error);
  }
});

module.exports = router;
