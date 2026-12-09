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

test('only one of 50 simultaneous users can hold the same seat', async () => {
    const manager = new HoldManager(createSeats());
    const USER_COUNT = 50;

    const requests = Array.from({ length: USER_COUNT }, (_, index) => {
        return Promise.resolve().then(() => {
            try {
                manager.createHold(`user-${index + 1}`, ['A4']);
                return 201;
            } catch (error) {
                return error.statusCode;
            }
        });
    });

    const results = await Promise.all(requests);

    const successCount = results.filter(status => status === 201).length;
    const conflictCount = results.filter(status => status === 409).length;

    assert.equal(successCount, 1);
    assert.equal(conflictCount, 49);
});