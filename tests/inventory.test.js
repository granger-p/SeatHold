const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { loadSeatInventory } = require('../src/inventory');

test('loads only valid seats from supplied inventory', () => {
    const inventoryPath = path.join(
        __dirname,
        '..',
        'data',
        'seats.json'
    );

    const inventory = loadSeatInventory(inventoryPath);

    assert.equal(inventory.venue, 'Rangmanch Studio Theatre');

    assert.ok(inventory.seats.length > 0);

    const ids = inventory.seats.map(seat => seat.id);

    assert.equal(ids.length, new Set(ids).size);

    for (const seat of inventory.seats) {
        assert.match(seat.id, /^[A-D][1-8]$/);

        assert.ok(
            ['AVAILABLE', 'BOOKED'].includes(seat.status)
        );
    }
});