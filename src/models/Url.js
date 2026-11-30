const mongoose = require('mongoose');

const clickSchema = new mongoose.Schema({
  timestamp: {
    type: Date,
    default: Date.now,
  },
  referrer: {
    type: String,
    default: 'Direct',
  },
  userAgent: {
    type: String,
  },
  ip: {
    type: String,
  },
  country: {
    type: String,
  },
  city: {
    type: String,
  },
  device: {
    type: String,
    enum: ['mobile', 'desktop', 'tablet', 'unknown'],
    default: 'unknown',
  },
  browser: {
    type: String,
  },
  os: {
    type: String,
  },
});

const urlSchema = new mongoose.Schema({
  originalUrl: {
    type: String,
    required: true,
    validate: {
      validator: function(v) {
        return /^https?:\/\/.+/.test(v);
      },
      message: 'Invalid URL format',
    },
  },
  shortCode: {
    type: String,
    required: true,
    unique: true,
    index: true,
    minlength: 3,
    maxlength: 20,
  },
  customSlug: {
    type: Boolean,
    default: false,
  },
  title: {
    type: String,
    maxlength: 200,
  },
  description: {
    type: String,
    maxlength: 500,
  },
  clicks: {
    type: Number,
    default: 0,
  },
  clickData: [clickSchema],
  createdAt: {
    type: Date,
    default: Date.now,
  },
  expiresAt: {
    type: Date,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  createdBy: {
    type: String, // IP or user ID for future auth
  },
});

// Index for faster queries
urlSchema.index({ createdAt: -1 });
urlSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Virtual for short URL
urlSchema.virtual('shortUrl').get(function() {
  return `${process.env.BASE_URL}/${this.shortCode}`;
});

// Method to add click data
urlSchema.methods.addClick = function(clickData) {
  this.clicks += 1;
  this.clickData.push(clickData);
  return this.save();
};

// Static method to find by short code
urlSchema.statics.findByShortCode = function(code) {
  return this.findOne({ shortCode: code, isActive: true });
};

module.exports = mongoose.model('Url', urlSchema);