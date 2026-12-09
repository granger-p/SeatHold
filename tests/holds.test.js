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
        error => error.statusCode === 409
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

test('allows a user to create multiple active holds', () => {
    const manager = new HoldManager(createSeats());

    const firstHold = manager.createHold('user-1', ['A3']);
    const secondHold = manager.createHold('user-1', ['B3']);

    assert.ok(firstHold.holdId);
    assert.ok(secondHold.holdId);
    assert.notEqual(firstHold.holdId, secondHold.holdId);

    assert.equal(manager.getHold(firstHold.holdId).userId, 'user-1');
    assert.equal(manager.getHold(secondHold.holdId).userId, 'user-1');
});

test('allows a maximum of four active seats across multiple holds', () => {
    const manager = new HoldManager(createSeats());

    manager.createHold('user-1', ['A3', 'A4']);
    manager.createHold('user-1', ['B3', 'B4']);

    assert.throws(
        () => manager.createHold('user-1', ['C3']),
        /maximum of 4 seats/
    );
});

test('allows another hold after one of the existing holds is cancelled', () => {
    const manager = new HoldManager(createSeats());

    const firstHold = manager.createHold('user-1', ['A3', 'A4']);
    manager.createHold('user-1', ['B3', 'B4']);

    manager.cancelHold('user-1', firstHold.holdId);

    const thirdHold = manager.createHold('user-1', ['C3', 'C4']);

    assert.ok(thirdHold.holdId);
});

test('does not allow two users to hold the same seat', () => {
    const manager = new HoldManager(createSeats());

    manager.createHold('user-1', ['A3']);

    assert.throws(
        () => manager.createHold('user-2', ['A3']),
        error => error.statusCode === 409
    );
});

test('releases seats when a hold expires', () => {
    const manager = new HoldManager(createSeats());

    const result = manager.createHold('user-1', ['A3']);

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

        const newManager = new HoldManager(createSeats(), bookingsPath);

        assert.equal(newManager.getSeats()[2].status, 'BOOKED');
        assert.equal(newManager.getSeats()[3].status, 'BOOKED');
    } finally {
        fs.rmSync(directory, { recursive: true, force: true });
    }
});

test('confirming one hold does not affect another active hold', () => {
    const manager = new HoldManager(createSeats());

    const firstHold = manager.createHold('user-1', ['A3']);
    const secondHold = manager.createHold('user-1', ['B3']);

    manager.confirmHold('user-1', firstHold.holdId);

    assert.equal(manager.getSeats()[2].status, 'BOOKED');
    assert.equal(manager.getSeats()[10].status, 'HELD');
    assert.ok(manager.getHold(secondHold.holdId));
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