const express = require('express');
const { auth } = require('../middleware/auth');

const router = express.Router();

// Apply auth middleware to all routes
router.use(auth);

// @route   GET /api/projects/templates
// @desc    Get available project templates
// @access  Private
router.get('/templates', (req, res) => {
  const templates = {
    'course-project': {
      name: 'Course Project',
      description: 'Manage individual or group course assignments',
      defaultColumns: [
        { title: 'To Do', color: '#d9d9d9' },
        { title: 'In Progress', color: '#1890ff' },
        { title: 'Review', color: '#fa8c16' },
        { title: 'Done', color: '#52c41a' }
      ],
      suggestedTasks: [
        'Research topic selection',
        'Literature review',
        'Data collection/Analysis',
        'First draft',
        'Peer review',
        'Final submission'
      ]
    },
    'club-society': {
      name: 'Club & Society Events',
      description: 'Plan and execute student organization events',
      defaultColumns: [
        { title: 'Planning', color: '#d9d9d9' },
        { title: 'Budget Approval', color: '#fa8c16' },
        { title: 'Execution', color: '#1890ff' },
        { title: 'Completed', color: '#52c41a' }
      ],
      suggestedTasks: [
        'Event concept proposal',
        'Budget planning',
        'Venue booking',
        'Promotion strategy',
        'Registration setup',
        'Event execution',
        'Post-event review'
      ]
    },
    'personal-study': {
      name: 'Personal Study Tracker',
      description: 'Monitor personal academic progress',
      defaultColumns: [
        { title: 'To Study', color: '#d9d9d9' },
        { title: 'Studying', color: '#1890ff' },
        { title: 'Review', color: '#fa8c16' },
        { title: 'Mastered', color: '#52c41a' }
      ],
      suggestedTasks: [
        'Read chapter notes',
        'Practice problems',
        'Create summary',
        'Take practice test',
        'Review weak areas'
      ]
    },
    'fyp-project': {
      name: 'Final Year Project',
      description: 'Manage thesis and capstone projects',
      defaultColumns: [
        { title: 'Literature Review', color: '#d9d9d9' },
        { title: 'Data Collection', color: '#1890ff' },
        { title: 'Analysis', color: '#fa8c16' },
        { title: 'Writing', color: '#722ed1' },
        { title: 'Complete', color: '#52c41a' }
      ],
      suggestedTasks: [
        'Topic proposal',
        'Supervisor meeting',
        'Literature search',
        'Methodology design',
        'Data collection',
        'Data analysis',
        'Chapter drafts',
        'Thesis defense preparation'
      ]
    }
  };

  res.json({
    status: 'success',
    data: { templates }
  });
});

module.exports = router;
