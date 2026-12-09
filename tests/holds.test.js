const test = require('node:test');
const assert = require('node:assert/strict');

const { HoldManager } = require('../src/holdManager');

function createSeats() {
    const seats = [];

    for (const row of ['A', 'B', 'C', 'D']) {
        for (let number = 1; number <= 8; number++) {
            seats.push({
                id: `${row}${number}`,
                row,
                number,
                status: 'AVAILABLE'
            });
        }
    }

    return seats;
}

test('creates a hold for available seats', () => {
    const manager = new HoldManager(createSeats());

    // A3 and A4 can be held without leaving a lonely seat.
    const result = manager.createHold('user-1', ['A3', 'A4']);

    assert.ok(result.holdId);
    assert.ok(result.expiresAt);

    assert.equal(manager.getSeats()[2].status, 'HELD');
    assert.equal(manager.getSeats()[3].status, 'HELD');
});

test('rejects a hold when a requested seat is unavailable', () => {
    const seats = createSeats();
    seats[0].status = 'BOOKED';

    const manager = new HoldManager(seats);

    assert.throws(
        () => manager.createHold('user-1', ['A1', 'A2']),
        /not available/
    );

    assert.equal(manager.getSeats()[1].status, 'AVAILABLE');
});

test('does not allow more than four seats in one hold', () => {
    const manager = new HoldManager(createSeats());

    assert.throws(
        () => manager.createHold(
            'user-1',
            ['A1', 'A2', 'A3', 'A4', 'B1']
        ),
        /between 1 and 4/
    );
});

test('does not allow duplicate seat IDs', () => {
    const manager = new HoldManager(createSeats());

    assert.throws(
        () => manager.createHold('user-1', ['A1', 'A1']),
        /Duplicate/
    );
});

test('does not allow a user to create a second active hold', () => {
    const manager = new HoldManager(createSeats());

    manager.createHold('user-1', ['A3']);

    assert.throws(
        () => manager.createHold('user-1', ['B3']),
        /already have an active hold/
    );
});

test('releases seats when a hold expires', () => {
    const manager = new HoldManager(createSeats());

    const result = manager.createHold('user-1', ['A3']);

    // Simulate the passage of two minutes.
    const hold = manager.getHold(result.holdId);
    hold.expiresAt = Date.now() - 1;

    manager.cleanupExpiredHolds();

    assert.equal(manager.getSeats()[2].status, 'AVAILABLE');
    assert.equal(manager.getHold(result.holdId), undefined);
});

test('confirms a hold and permanently books its seats', () => {
    const fs = require('node:fs');
    const os = require('node:os');
    const path = require('node:path');

    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'seathold-'));
    const bookingsPath = path.join(directory, 'bookings.json');

    try {
        fs.writeFileSync(bookingsPath, '[]');

        const manager = new HoldManager(createSeats(), bookingsPath);
        const hold = manager.createHold('user-1', ['A3', 'A4']);

        const booking = manager.confirmHold('user-1', hold.holdId);

        assert.ok(booking.bookingId);
        assert.equal(manager.getSeats()[2].status, 'BOOKED');
        assert.equal(manager.getSeats()[3].status, 'BOOKED');

        // Check that the booking survives a manager restart.
        const newManager = new HoldManager(createSeats(), bookingsPath);

        assert.equal(newManager.getSeats()[2].status, 'BOOKED');
        assert.equal(newManager.getSeats()[3].status, 'BOOKED');
    } finally {
        fs.rmSync(directory, { recursive: true, force: true });
    }
});

test('prevents another user from confirming a hold', () => {
    const manager = new HoldManager(createSeats());
    const hold = manager.createHold('user-1', ['A3']);

    assert.throws(
        () => manager.confirmHold('user-2', hold.holdId),
        error => error.statusCode === 403
    );
});

test('cancels a hold and releases its seats', () => {
    const manager = new HoldManager(createSeats());
    const hold = manager.createHold('user-1', ['A3']);

    manager.cancelHold('user-1', hold.holdId);

    assert.equal(manager.getSeats()[2].status, 'AVAILABLE');
    assert.equal(manager.getHold(hold.holdId), undefined);
});

test('returns 410 when confirming an expired hold', () => {
    const manager = new HoldManager(createSeats());
    const hold = manager.createHold('user-1', ['A3']);

    manager.getHold(hold.holdId).expiresAt = Date.now() - 1;
    manager.cleanupExpiredHolds();

    assert.throws(
        () => manager.confirmHold('user-1', hold.holdId),
        error => error.statusCode === 410
    );
});