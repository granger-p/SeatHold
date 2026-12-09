const test = require('node:test');
const assert = require('node:assert/strict');

const { findNewLonelySeats } = require('../src/seatRules');

function createRowA() {
    const seats = [];

    for (let number = 1; number <= 8; number++) {
        seats.push({
            id: `A${number}`,
            row: 'A',
            number,
            status: 'AVAILABLE'
        });
    }

    return seats;
}

test('rejects a hold that would leave a lonely seat', () => {
    const seats = createRowA();

    // A1 is already booked.
    seats[0].status = 'BOOKED';

    const lonelySeats = findNewLonelySeats(seats, ['A3']);

    assert.deepEqual(lonelySeats, ['A2']);
});

test('allows a hold when it does not create a lonely seat', () => {
    const seats = createRowA();

    seats[0].status = 'BOOKED';

    const lonelySeats = findNewLonelySeats(seats, ['A2']);

    assert.deepEqual(lonelySeats, []);
});

test('allows holding two adjacent seats together', () => {
    const seats = createRowA();

    seats[0].status = 'BOOKED';

    const lonelySeats = findNewLonelySeats(seats, ['A2', 'A3']);

    assert.deepEqual(lonelySeats, []);
});

test('detects a lonely seat at the end of a row', () => {
    const seats = createRowA();

    // Holding A7 would leave A8 lonely at the row edge.
    const lonelySeats = findNewLonelySeats(seats, ['A7']);

    assert.deepEqual(lonelySeats, ['A8']);
});