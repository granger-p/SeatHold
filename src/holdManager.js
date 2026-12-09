const { randomUUID } = require('node:crypto');
const { findNewLonelySeats } = require('./seatRules');

const HOLD_DURATION = 2 * 60 * 1000;

class HoldManager {
    constructor(seats) {
        this.seats = seats;
        this.holds = new Map();
    }

    // Release seats belonging to expired holds.
    cleanupExpiredHolds() {
        const now = Date.now();

        for (const [holdId, hold] of this.holds) {
            if (now >= hold.expiresAt) {
                for (const seatId of hold.seatIds) {
                    const seat = this.seats.find(s => s.id === seatId);

                    if (seat && seat.holdId === holdId) {
                        seat.status = 'AVAILABLE';
                        delete seat.holdId;
                        delete seat.heldBy;
                    }
                }

                this.holds.delete(holdId);
            }
        }
    }

    createHold(userId, seatIds) {
        this.cleanupExpiredHolds();

        if (!Array.isArray(seatIds) || seatIds.length < 1 || seatIds.length > 4) {
            throw new Error('You must select between 1 and 4 seats.');
        }

        if (new Set(seatIds).size !== seatIds.length) {
            throw new Error('Duplicate seats are not allowed.');
        }

        // A user can have only one active hold at a time.
        for (const hold of this.holds.values()) {
            if (hold.userId === userId) {
                throw new Error('You already have an active hold.');
            }
        }

        // Validate every requested seat before changing anything.
        for (const seatId of seatIds) {
            const seat = this.seats.find(s => s.id === seatId);

            if (!seat) {
                throw new Error(`Seat ${seatId} does not exist.`);
            }

            if (seat.status !== 'AVAILABLE') {
                throw new Error(`Seat ${seatId} is not available.`);
            }
        }

        // Check whether this selection creates any lonely seats.
        const lonelySeats = findNewLonelySeats(this.seats, seatIds);

        if (lonelySeats.length > 0) {
            throw new Error(
                `This hold would leave seat ${lonelySeats[0]} alone.`
            );
        }

        // All checks passed. Reserve every seat together.
        const holdId = randomUUID();
        const expiresAt = Date.now() + HOLD_DURATION;

        for (const seatId of seatIds) {
            const seat = this.seats.find(s => s.id === seatId);

            seat.status = 'HELD';
            seat.holdId = holdId;
            seat.heldBy = userId;
        }

        const hold = {
            holdId,
            userId,
            seatIds: [...seatIds],
            expiresAt
        };

        this.holds.set(holdId, hold);

        return {
            holdId,
            expiresAt: new Date(expiresAt).toISOString()
        };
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