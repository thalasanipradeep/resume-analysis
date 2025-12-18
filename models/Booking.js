const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  resourceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Resource',
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  startTime: {
    type: String,
    required: true
  },
  endTime: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled', 'completed'],
    default: 'confirmed'
  },
  purpose: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

// Index to prevent duplicate bookings
bookingSchema.index({ resourceId: 1, date: 1, startTime: 1, endTime: 1 });

module.exports = mongoose.model('Booking', bookingSchema);

