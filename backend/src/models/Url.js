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
    default: 'Unknown',
  },
  city: {
    type: String,
    default: 'Unknown',
  },
  device: {
    type: String,
    enum: ['mobile', 'desktop', 'tablet', 'unknown'],
    default: 'unknown',
  },
  browser: {
    type: String,
    default: 'Unknown',
  },
  os: {
    type: String,
    default: 'Unknown',
  },
});

const urlSchema = new mongoose.Schema(
  {
    originalUrl: {
      type: String,
      required: true,
      trim: true,
      validate: {
        validator: function (v) {
          try {
            const parsed = new URL(v);
            return parsed.protocol === 'http:' || parsed.protocol === 'https:';
          } catch {
            return false;
          }
        },
        message: 'Invalid URL format',
      },
    },
    shortCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
      minlength: 3,
      maxlength: 20,
      match: [/^[a-zA-Z0-9_-]+$/, 'Short code may only contain letters, numbers, hyphens, and underscores'],
    },
    customSlug: {
      type: Boolean,
      default: false,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      trim: true,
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
      type: String,
    },
  },
  {
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for faster queries and TTL cleanup
urlSchema.index({ createdAt: -1 });
urlSchema.index({ createdBy: 1, createdAt: -1 });
urlSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Virtual for short URL
urlSchema.virtual('shortUrl').get(function () {
  const baseUrl = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
  return `${baseUrl}/${this.shortCode}`;
});

// Virtual for expiration status
urlSchema.virtual('isExpired').get(function () {
  return Boolean(this.expiresAt && new Date() > this.expiresAt);
});

// Atomic click recording, capped at the latest 1,000 click entries
urlSchema.methods.addClick = function (clickData) {
  return this.constructor.updateOne(
    { _id: this._id },
    {
      $inc: { clicks: 1 },
      $push: {
        clickData: {
          $each: [clickData],
          $slice: -1000,
        },
      },
    }
  );
};

// Static method to find active URL by short code
urlSchema.statics.findByShortCode = function (code) {
  return this.findOne({ shortCode: code, isActive: true });
};

module.exports = mongoose.model('Url', urlSchema);
