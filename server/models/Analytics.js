const mongoose = require('mongoose');

const recognitionHistorySchema = new mongoose.Schema({
  timestamp: {
    type: Date,
    default: Date.now
  },
  source: {
    type: String,
    required: true
  },
  fingerprintCount: {
    type: Number,
    required: true
  },
  matchCount: {
    type: Number,
    required: true
  },
  success: {
    type: Boolean,
    required: true
  },
  processingTime: {
    type: Number,
    required: true
  },
  matchedSongs: [{
    songId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Song'
    },
    confidence: Number,
    hashMatches: Number
  }]
});

const performanceMetricsSchema = new mongoose.Schema({
  totalRecognitions: {
    type: Number,
    default: 0
  },
  successfulRecognitions: {
    type: Number,
    default: 0
  },
  averageProcessingTime: {
    type: Number,
    default: 0
  },
  averageFingerprintsPerSong: {
    type: Number,
    default: 0
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  }
});

const analyticsSchema = new mongoose.Schema({
  recognitionHistory: [recognitionHistorySchema],
  processingTimes: [Number],
  accuracyData: {
    type: [Number],
    default: [85, 88, 92, 89, 94]
  },
  performanceMetrics: performanceMetricsSchema,
  systemUptime: {
    type: Number,
    default: 0
  },
  lastReset: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Indexes
analyticsSchema.index({ 'recognitionHistory.timestamp': -1 });

// Static method to get or create analytics document
analyticsSchema.statics.getAnalytics = async function() {
  let analytics = await this.findOne();
  if (!analytics) {
    analytics = new this({
      performanceMetrics: {
        totalRecognitions: 0,
        successfulRecognitions: 0,
        averageProcessingTime: 0,
        averageFingerprintsPerSong: 0
      }
    });
    await analytics.save();
  }
  return analytics;
};

// Method to add recognition history
analyticsSchema.methods.addRecognition = async function(recognitionData) {
  this.recognitionHistory.push(recognitionData);
  
  // Update performance metrics
  this.performanceMetrics.totalRecognitions += 1;
  if (recognitionData.success) {
    this.performanceMetrics.successfulRecognitions += 1;
  }
  
  // Update processing times
  this.processingTimes.push(recognitionData.processingTime);
  if (this.processingTimes.length > 100) {
    this.processingTimes.shift(); // Keep only last 100 entries
  }
  
  // Update average processing time
  const totalTime = this.processingTimes.reduce((sum, time) => sum + time, 0);
  this.performanceMetrics.averageProcessingTime = Math.round(totalTime / this.processingTimes.length);
  
  // Update accuracy data (simplified)
  if (this.accuracyData.length >= 5) {
    this.accuracyData.shift();
  }
  const successRate = (this.performanceMetrics.successfulRecognitions / this.performanceMetrics.totalRecognitions) * 100;
  this.accuracyData.push(Math.round(successRate));
  
  this.performanceMetrics.lastUpdated = new Date();
  return this.save();
};

// Method to update average fingerprints per song
analyticsSchema.methods.updateFingerprintMetrics = async function(averageFingerprints) {
  this.performanceMetrics.averageFingerprintsPerSong = averageFingerprints;
  this.performanceMetrics.lastUpdated = new Date();
  return this.save();
};

// Method to get recognition statistics
analyticsSchema.methods.getRecognitionStats = function() {
  const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recentRecognitions = this.recognitionHistory.filter(
    rec => rec.timestamp >= last24h
  );
  
  const successful = recentRecognitions.filter(rec => rec.success).length;
  const total = recentRecognitions.length;
  const successRate = total > 0 ? (successful / total) * 100 : 0;
  
  return {
    total24h: total,
    successful24h: successful,
    successRate24h: Math.round(successRate),
    totalOverall: this.performanceMetrics.totalRecognitions,
    successRateOverall: this.performanceMetrics.totalRecognitions > 0 ? 
      (this.performanceMetrics.successfulRecognitions / this.performanceMetrics.totalRecognitions) * 100 : 0
  };
};

// Method to clear old recognition history
analyticsSchema.methods.cleanupHistory = function(maxAgeDays = 30) {
  const cutoffDate = new Date(Date.now() - maxAgeDays * 24 * 60 * 60 * 1000);
  this.recognitionHistory = this.recognitionHistory.filter(
    rec => rec.timestamp >= cutoffDate
  );
  return this.save();
};

module.exports = mongoose.model('Analytics', analyticsSchema);
