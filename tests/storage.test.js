const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { loadBookings, saveBookings } = require('../src/storage');

test('saves bookings and loads them again', () => {
    const directory = fs.mkdtempSync(
        path.join(os.tmpdir(), 'seathold-')
    );

    const filePath = path.join(directory, 'bookings.json');

    try {
        const bookings = [
            {
                bookingId: 'booking-1',
                seatIds: ['A1', 'A2']
            }
        ];

        saveBookings(filePath, bookings);

        const loadedBookings = loadBookings(filePath);

        assert.deepEqual(loadedBookings, bookings);
    } finally {
        fs.rmSync(directory, { recursive: true, force: true });
    }
});