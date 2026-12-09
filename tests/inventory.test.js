const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { loadSeatInventory } = require('../src/inventory');

test('loads all 32 theatre positions', () => {
    const inventoryPath = path.join(
        __dirname,
        '..',
        'data',
        'seats.json'
    );

    const inventory = loadSeatInventory(inventoryPath);

    assert.equal(inventory.venue, 'Rangmanch Studio Theatre');
    assert.equal(inventory.seats.length, 32);

    const ids = inventory.seats.map(seat => seat.id);

    assert.equal(ids.length, new Set(ids).size);

    for (const row of ['A', 'B', 'C', 'D']) {
        for (let number = 1; number <= 8; number++) {
            assert.ok(ids.includes(`${row}${number}`));
        }
    }
});

test('keeps invalid seats visible but unavailable', () => {
    const inventoryPath = path.join(
        __dirname,
        '..',
        'data',
        'seats.json'
    );

    const inventory = loadSeatInventory(inventoryPath);

    const invalidSeats = inventory.seats
        .filter(seat => seat.status === 'INVALID')
        .map(seat => seat.id);

    assert.deepEqual(
        invalidSeats.sort(),
        ['B6', 'B8', 'D6']
    );
});

test('corrects obvious formatting mistakes', () => {
    const inventoryPath = path.join(
        __dirname,
        '..',
        'data',
        'seats.json'
    );

    const inventory = loadSeatInventory(inventoryPath);

    const b4 = inventory.seats.find(seat => seat.id === 'B4');
    const d1 = inventory.seats.find(seat => seat.id === 'D1');
    const d3 = inventory.seats.find(seat => seat.id === 'D3');

    assert.equal(b4.status, 'AVAILABLE');
    assert.equal(d1.status, 'AVAILABLE');
    assert.equal(d3.status, 'AVAILABLE');
});

test('uses row base prices when individual prices are invalid', () => {
    const inventoryPath = path.join(
        __dirname,
        '..',
        'data',
        'seats.json'
    );

    const inventory = loadSeatInventory(inventoryPath);

    const a2 = inventory.seats.find(seat => seat.id === 'A2');
    const a5 = inventory.seats.find(seat => seat.id === 'A5');
    const d4 = inventory.seats.find(seat => seat.id === 'D4');

    assert.equal(a2.price, 500);
    assert.equal(a5.price, 500);
    assert.equal(d4.price, 200);
});

test('converts expired holds into available seats', () => {
    const inventoryPath = path.join(
        __dirname,
        '..',
        'data',
        'seats.json'
    );

    const inventory = loadSeatInventory(inventoryPath);

    const c5 = inventory.seats.find(seat => seat.id === 'C5');

    assert.equal(c5.status, 'AVAILABLE');
});