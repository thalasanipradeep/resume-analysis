const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  type: {
    type: String,
    enum: ['Lab', 'Room', 'Ground'],
    required: true
  },
  capacity: {
    type: Number,
    required: true,
    min: 1
  },
  images: {
    type: [String],
    default: []
  },
  status: {
    type: String,
    enum: ['available', 'booked', 'maintenance'],
    default: 'available'
  },
  description: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Resource', resourceSchema);

