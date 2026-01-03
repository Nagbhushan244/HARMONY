const mongoose = require('mongoose');

const fingerprintSchema = new mongoose.Schema({
  hash: {
    type: String,
    required: true,
    index: true
  },
  time: {
    type: Number,
    required: true
  },
  anchorFreq: {
    type: Number,
    required: true
  },
  targetFreq: {
    type: Number,
    required: true
  },
  timeDelta: {
    type: Number,
    required: true
  },
  magnitude: {
    type: Number,
    required: true
  }
});

const songSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  artist: {
    type: String,
    required: true,
    trim: true
  },
  album: {
    type: String,
    trim: true
  },
  year: {
    type: Number,
    min: 1900,
    max: new Date().getFullYear()
  },
  genre: {
    type: String,
    trim: true
  },
  duration: {
    type: String,
    trim: true
  },
  country: {
    type: String,
    trim: true
  },
  language: {
    type: String,
    trim: true
  },
  recordLabel: {
    type: String,
    trim: true
  },
  composer: {
    type: String,
    trim: true
  },
  artworkUrl: {
    type: String,
    trim: true
  },
  fingerprints: [Number],
  fingerprintCount: {
    type: Number,
    default: 0
  },
  dateAdded: {
    type: Date,
    default: Date.now
  },
  isDemo: {
    type: Boolean,
    default: false
  },
  audioFile: {
    filename: String,
    originalName: String,
    size: Number,
    mimetype: String,
    uploadDate: Date
  }
}, {
  timestamps: true
});

// Indexes for better query performance
songSchema.index({ title: 1, artist: 1 });
songSchema.index({ genre: 1 });
songSchema.index({ year: 1 });
songSchema.index({ dateAdded: -1 });
songSchema.index({ fingerprintCount: -1 });
songSchema.index({ fingerprints: 1 }); // Multikey index for fingerprint matching

// Virtual for formatted date
songSchema.virtual('formattedDateAdded').get(function() {
  return this.dateAdded.toLocaleDateString();
});

// Method to update fingerprint count
songSchema.methods.updateFingerprintCount = function() {
  this.fingerprintCount = this.fingerprints.length;
  return this.save();
};

// Static method to search songs
songSchema.statics.searchSongs = function(query, filters = {}) {
  const searchQuery = {};
  
  if (query) {
    searchQuery.$or = [
      { title: { $regex: query, $options: 'i' } },
      { artist: { $regex: query, $options: 'i' } },
      { album: { $regex: query, $options: 'i' } }
    ];
  }
  
  if (filters.genre) {
    searchQuery.genre = filters.genre;
  }
  
  return this.find(searchQuery).sort({ title: 1 });
};

// Static method to get genre distribution
songSchema.statics.getGenreDistribution = function() {
  return this.aggregate([
    { $group: { _id: '$genre', count: { $sum: 1 } } },
    { $sort: { count: -1 } }
  ]);
};

// Static method to get total fingerprint count
songSchema.statics.getTotalFingerprints = function() {
  return this.aggregate([
    { $group: { _id: null, total: { $sum: '$fingerprintCount' } } }
  ]);
};

module.exports = mongoose.model('Song', songSchema);
