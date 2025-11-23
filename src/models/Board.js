const mongoose = require('mongoose');

const boardSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  description: {
    type: String,
    trim: true,
    maxlength: 500
  },
  template: {
    type: String,
    enum: [
      'course-project',
      'club-society',
      'personal-study',
      'fyp-project',
      'custom'
    ],
    default: 'custom'
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  members: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    role: {
      type: String,
      enum: ['owner', 'admin', 'member'],
      default: 'member'
    },
    joinedAt: {
      type: Date,
      default: Date.now
    }
  }],
  columns: [{
    title: {
      type: String,
      required: true,
      trim: true
    },
    position: {
      type: Number,
      required: true
    },
    color: {
      type: String,
      default: '#1890ff'
    }
  }],
  settings: {
    isPublic: {
      type: Boolean,
      default: false
    },
    allowComments: {
      type: Boolean,
      default: true
    },
    enableNotifications: {
      type: Boolean,
      default: true
    }
  },
  tags: [{
    name: {
      type: String,
      required: true,
      trim: true
    },
    color: {
      type: String,
      default: '#87d068'
    }
  }],
  isArchived: {
    type: Boolean,
    default: false
  },
  archivedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual to get task count
boardSchema.virtual('taskCount', {
  ref: 'Task',
  localField: '_id',
  foreignField: 'board',
  count: true
});

// Index for better performance
boardSchema.index({ owner: 1 });
boardSchema.index({ 'members.user': 1 });
boardSchema.index({ template: 1 });
boardSchema.index({ isArchived: 1 });

// Static method to create board with default columns based on template
boardSchema.statics.createWithTemplate = function(boardData) {
  const templates = {
    'course-project': [
      { title: 'To Do', position: 0, color: '#d9d9d9' },
      { title: 'In Progress', position: 1, color: '#1890ff' },
      { title: 'Review', position: 2, color: '#fa8c16' },
      { title: 'Done', position: 3, color: '#52c41a' }
    ],
    'club-society': [
      { title: 'Planning', position: 0, color: '#d9d9d9' },
      { title: 'Budget Approval', position: 1, color: '#fa8c16' },
      { title: 'Execution', position: 2, color: '#1890ff' },
      { title: 'Completed', position: 3, color: '#52c41a' }
    ],
    'personal-study': [
      { title: 'To Study', position: 0, color: '#d9d9d9' },
      { title: 'Studying', position: 1, color: '#1890ff' },
      { title: 'Review', position: 2, color: '#fa8c16' },
      { title: 'Mastered', position: 3, color: '#52c41a' }
    ],
    'fyp-project': [
      { title: 'Literature Review', position: 0, color: '#d9d9d9' },
      { title: 'Data Collection', position: 1, color: '#1890ff' },
      { title: 'Analysis', position: 2, color: '#fa8c16' },
      { title: 'Writing', position: 3, color: '#722ed1' },
      { title: 'Complete', position: 4, color: '#52c41a' }
    ]
  };

  boardData.columns = templates[boardData.template] || [
    { title: 'To Do', position: 0, color: '#d9d9d9' },
    { title: 'Done', position: 1, color: '#52c41a' }
  ];

  return new this(boardData);
};

module.exports = mongoose.model('Board', boardSchema);
