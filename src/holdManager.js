const { randomUUID } = require('node:crypto');
const { findNewLonelySeats } = require('./seatRules');
const { loadBookings, saveBookings } = require('./storage');

const HOLD_DURATION = 2 * 60 * 1000;
const MAX_SEATS_PER_USER = 4;

class HoldManager {
    constructor(seats, bookingsFilePath) {
        this.seats = seats;
        this.holds = new Map();
        this.expiredHolds = new Set();
        this.bookingsFilePath = bookingsFilePath;

        this.bookings = bookingsFilePath
            ? loadBookings(bookingsFilePath)
            : [];

        // Restore previously confirmed bookings.
        for (const booking of this.bookings) {
            for (const seatId of booking.seatIds) {
                const seat = this.seats.find(s => s.id === seatId);

                if (seat) {
                    seat.status = 'BOOKED';
                }
            }
        }
    }

    cleanupExpiredHolds() {
        const now = Date.now();

        for (const [holdId, hold] of this.holds) {
            if (now >= hold.expiresAt) {
                this.releaseSeats(hold);
                this.holds.delete(holdId);
                this.expiredHolds.add(holdId);
            }
        }
    }

    releaseSeats(hold) {
        for (const seatId of hold.seatIds) {
            const seat = this.seats.find(s => s.id === seatId);

            if (seat && seat.holdId === hold.holdId) {
                seat.status = 'AVAILABLE';
                delete seat.holdId;
                delete seat.heldBy;
            }
        }
    }

    createHold(userId, seatIds) {
        this.cleanupExpiredHolds();

        if (!Array.isArray(seatIds) ||
            seatIds.length < 1 ||
            seatIds.length > 4) {
            throw new Error('You must select between 1 and 4 seats.');
        }

        if (new Set(seatIds).size !== seatIds.length) {
            throw new Error('Duplicate seats are not allowed.');
        }

        // Count all seats currently held by this user.
        let currentSeatCount = 0;

        for (const hold of this.holds.values()) {
            if (hold.userId === userId) {
                currentSeatCount += hold.seatIds.length;
            }
        }

        if (currentSeatCount + seatIds.length > MAX_SEATS_PER_USER) {
            throw new Error('You can hold a maximum of 4 seats at a time.');
        }

        // Verify that every requested seat exists and is available.
        for (const seatId of seatIds) {
            const seat = this.seats.find(s => s.id === seatId);

            if (!seat) {
                throw new Error(`Seat ${seatId} does not exist.`);
            }

            if (seat.status !== 'AVAILABLE') {
                const error = new Error(`Seat ${seatId} is not available.`);
                error.statusCode = 409;
                throw error;
            }
        }

        // Check the no-lonely-seat rule before creating the hold.
        const lonelySeats = findNewLonelySeats(this.seats, seatIds);

        if (lonelySeats.length > 0) {
            throw new Error(
                `This hold would leave seat ${lonelySeats[0]} alone.`
            );
        }

        const holdId = randomUUID();
        const expiresAt = Date.now() + HOLD_DURATION;

        for (const seatId of seatIds) {
            const seat = this.seats.find(s => s.id === seatId);
            seat.status = 'HELD';
            seat.holdId = holdId;
            seat.heldBy = userId;
        }

        this.holds.set(holdId, {
            holdId,
            userId,
            seatIds: [...seatIds],
            expiresAt
        });

        return {
            holdId,
            expiresAt: new Date(expiresAt).toISOString()
        };
    }

    confirmHold(userId, holdId) {
        this.cleanupExpiredHolds();

        if (this.expiredHolds.has(holdId)) {
            const error = new Error('This hold has expired.');
            error.statusCode = 410;
            throw error;
        }

        const hold = this.holds.get(holdId);

        if (!hold) {
            const error = new Error('Hold not found.');
            error.statusCode = 404;
            throw error;
        }

        if (hold.userId !== userId) {
            const error = new Error("You cannot confirm another user's hold.");
            error.statusCode = 403;
            throw error;
        }

        // Verify that every seat still belongs to this hold.
        const seatsAreValid = hold.seatIds.every(seatId => {
            const seat = this.seats.find(s => s.id === seatId);

            return seat &&
                seat.status === 'HELD' &&
                seat.holdId === holdId &&
                seat.heldBy === userId;
        });

        if (!seatsAreValid) {
            this.releaseSeats(hold);
            this.holds.delete(holdId);

            const error = new Error(
                'These seats have been booked. Please select other seats.'
            );
            error.statusCode = 409;
            throw error;
        }

        // Reconstruct the seat state immediately before this hold.
        const seatsBeforeHold = this.seats.map(seat => {
            if (hold.seatIds.includes(seat.id)) {
                const restoredSeat = { ...seat };
                restoredSeat.status = 'AVAILABLE';
                delete restoredSeat.holdId;
                delete restoredSeat.heldBy;
                return restoredSeat;
            }

            return { ...seat };
        });

        // Recheck the no-lonely-seat rule.
        const lonelySeats = findNewLonelySeats(
            seatsBeforeHold,
            hold.seatIds
        );

        if (lonelySeats.length > 0) {
            this.releaseSeats(hold);
            this.holds.delete(holdId);

            const error = new Error(
                `This hold violates the no-lonely-seat rule. Seat ${lonelySeats[0]} would be left alone.`
            );
            error.statusCode = 400;
            throw error;
        }

        const booking = {
            bookingId: randomUUID(),
            holdId,
            userId,
            seatIds: [...hold.seatIds],
            confirmedAt: new Date().toISOString()
        };

        // Save the booking before changing the seat states.
        const updatedBookings = [...this.bookings, booking];

        if (this.bookingsFilePath) {
            saveBookings(this.bookingsFilePath, updatedBookings);
        }

        this.bookings = updatedBookings;

        for (const seatId of hold.seatIds) {
            const seat = this.seats.find(s => s.id === seatId);

            seat.status = 'BOOKED';
            delete seat.holdId;
            delete seat.heldBy;
        }

        this.holds.delete(holdId);

        return booking;
    }

    cancelHold(userId, holdId) {
        this.cleanupExpiredHolds();

        const hold = this.holds.get(holdId);

        if (!hold) {
            const error = new Error('Hold not found.');
            error.statusCode = 404;
            throw error;
        }

        if (hold.userId !== userId) {
            const error = new Error("You cannot cancel another user's hold.");
            error.statusCode = 403;
            throw error;
        }

        this.releaseSeats(hold);
        this.holds.delete(holdId);

        return true;
    }

    getSeats() {
        this.cleanupExpiredHolds();
        return this.seats;
    }

    getHold(holdId) {
        this.cleanupExpiredHolds();
        return this.holds.get(holdId);
    }
}

module.exports = { HoldManager };
