const fs = require('node:fs');

function loadBookings(filePath) {
    if (!fs.existsSync(filePath)) {
        return [];
    }

    const content = fs.readFileSync(filePath, 'utf8');

    if (content.trim() === '') {
        return [];
    }

    const bookings = JSON.parse(content);

    if (!Array.isArray(bookings)) {
        throw new Error('Invalid bookings file');
    }

    return bookings;
}

function saveBookings(filePath, bookings) {
    if (!Array.isArray(bookings)) {
        throw new Error('Bookings must be an array');
    }

    fs.writeFileSync(
        filePath,
        JSON.stringify(bookings, null, 2),
        'utf8'
    );
}

module.exports = {
    loadBookings,
    saveBookings
};