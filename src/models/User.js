const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  umId: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    match: [/^[A-Z]{3}\d{6}$/, 'Invalid UM ID format (e.g., ABC123456)']
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Invalid email format']
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  googleId: {
    type: String,
    sparse: true,
    unique: true
  },
  needsOnboarding: {
    type: Boolean,
    default: false
  },
  profile: {
    firstName: {
      type: String,
      required: true,
      trim: true
    },
    lastName: {
      type: String,
      required: true,
      trim: true
    },
    faculty: {
      type: String,
      required: true,
      enum: [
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
      ]
    },
    course: {
      type: String,
      required: true,
      trim: true
    },
    yearOfStudy: {
      type: Number,
      required: true,
      min: 1,
      max: 6
    },
    avatar: {
      type: String,
      default: null
    }
  },
  role: {
    type: String,
    enum: ['student', 'admin'],
    default: 'student'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastLoginAt: {
    type: Date,
    default: null
  },
  refreshTokens: [{
    token: String,
    createdAt: {
      type: Date,
      default: Date.now,
      expires: 30 * 24 * 60 * 60 // 30 days
    }
  }]
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for full name
userSchema.virtual('profile.fullName').get(function() {
  return `${this.profile.firstName} ${this.profile.lastName}`;
});

// Index for better query performance
userSchema.index({ umId: 1 });
userSchema.index({ email: 1 });
userSchema.index({ 'profile.faculty': 1 });

// Hash password before saving
userSchema.pre('save', async function(next) {
  // Skip password hashing if user has Google ID and password hasn't changed
  if (!this.isModified('password')) return next();
  
  // For Google OAuth users, password is auto-generated, no need to hash
  if (this.googleId && !this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Remove sensitive data from JSON output
userSchema.methods.toJSON = function() {
  const userObject = this.toObject();
  delete userObject.password;
  delete userObject.refreshTokens;
  return userObject;
};

module.exports = mongoose.model('User', userSchema);
