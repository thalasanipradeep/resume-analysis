const express = require('express');
const Booking = require('../models/Booking');
const Resource = require('../models/Resource');
const { auth } = require('../middleware/auth');
const router = express.Router();

// Get all bookings
router.get('/', auth, async (req, res) => {
  try {
    let query = {};
    
    // If not admin, only show user's bookings
    if (req.user.role !== 'Admin') {
      query.userId = req.user._id;
    }

    const { resourceId, status, date } = req.query;
    if (resourceId) query.resourceId = resourceId;
    if (status) query.status = status;
    if (date) {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);
      query.date = { $gte: startOfDay, $lte: endOfDay };
    }

    const bookings = await Booking.find(query)
      .populate('userId', 'name email')
      .populate('resourceId', 'name type capacity images')
      .sort({ date: -1, createdAt: -1 });

    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get single booking
router.get('/:id', auth, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('userId', 'name email')
      .populate('resourceId', 'name type capacity images');

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    // Check if user has access
    if (req.user.role !== 'Admin' && booking.userId._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json(booking);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create booking
router.post('/', auth, async (req, res) => {
  try {
    const { resourceId, date, startTime, endTime, purpose } = req.body;

    // Check if resource exists
    const resource = await Resource.findById(resourceId);
    if (!resource) {
      return res.status(404).json({ message: 'Resource not found' });
    }

    // Check for overlapping bookings
    const bookingDate = new Date(date);
    const startOfDay = new Date(bookingDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(bookingDate);
    endOfDay.setHours(23, 59, 59, 999);

    // Find bookings on the same date and resource
    const existingBookings = await Booking.find({
      resourceId,
      date: { $gte: startOfDay, $lte: endOfDay },
      status: { $in: ['pending', 'confirmed'] }
    });

    // Check for time overlap
    const overlappingBooking = existingBookings.find(existing => {
      const existingStart = existing.startTime;
      const existingEnd = existing.endTime;
      // Check if times overlap
      return (startTime < existingEnd && endTime > existingStart);
    });

    if (overlappingBooking) {
      return res.status(400).json({ 
        message: 'Time slot already booked. Please choose another time.' 
      });
    }

    // Create booking
    const booking = new Booking({
      userId: req.user._id,
      resourceId,
      date,
      startTime,
      endTime,
      purpose
    });

    await booking.save();
    await booking.populate('userId', 'name email');
    await booking.populate('resourceId', 'name type capacity images');

    res.status(201).json(booking);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update booking
router.put('/:id', auth, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    // Check if user has access
    if (req.user.role !== 'Admin' && booking.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // If updating time, check for conflicts
    if (req.body.startTime || req.body.endTime || req.body.date) {
      const { resourceId, date, startTime, endTime } = {
        ...booking.toObject(),
        ...req.body
      };

      const bookingDate = new Date(date);
      const startOfDay = new Date(bookingDate);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(bookingDate);
      endOfDay.setHours(23, 59, 59, 999);

      // Find bookings on the same date and resource
      const existingBookings = await Booking.find({
        _id: { $ne: req.params.id },
        resourceId,
        date: { $gte: startOfDay, $lte: endOfDay },
        status: { $in: ['pending', 'confirmed'] }
      });

      // Check for time overlap
      const overlappingBooking = existingBookings.find(existing => {
        const existingStart = existing.startTime;
        const existingEnd = existing.endTime;
        // Check if times overlap
        return (startTime < existingEnd && endTime > existingStart);
      });

      if (overlappingBooking) {
        return res.status(400).json({ 
          message: 'Time slot already booked. Please choose another time.' 
        });
      }
    }

    Object.assign(booking, req.body);
    await booking.save();
    await booking.populate('userId', 'name email');
    await booking.populate('resourceId', 'name type capacity images');

    res.json(booking);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Cancel/Delete booking
router.delete('/:id', auth, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    // Check if user has access
    if (req.user.role !== 'Admin' && booking.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // If admin, delete; otherwise, cancel
    if (req.user.role === 'Admin') {
      await Booking.findByIdAndDelete(req.params.id);
      res.json({ message: 'Booking deleted successfully' });
    } else {
      booking.status = 'cancelled';
      await booking.save();
      res.json({ message: 'Booking cancelled successfully', booking });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;

