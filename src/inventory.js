const fs = require('node:fs');

const VALID_ROWS = ['A', 'B', 'C', 'D'];
const SEATS_PER_ROW = 8;

function loadSeatInventory(filePath) {
    const fileContent = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(fileContent);

    if (!data || !Array.isArray(data.rows)) {
        throw new Error('Invalid inventory format');
    }

    const seats = [];
    const usedIds = new Set();

    for (const rowData of data.rows) {

        // Ignore rows that are not part of the theatre.
        if (!VALID_ROWS.includes(rowData.row)) {
            continue;
        }

        // Convert a valid numeric base price.
        let basePrice = Number(rowData.basePrice);

        // Row D provides its price in paise.
        if (rowData.basePricePaise !== undefined) {
            basePrice = Number(rowData.basePricePaise) / 100;
        }

        if (!Number.isFinite(basePrice) || basePrice <= 0) {
            continue;
        }

        if (!Array.isArray(rowData.seats)) {
            continue;
        }

        for (const seat of rowData.seats) {

            if (!seat || typeof seat.id !== 'string') {
                continue;
            }

            const seatId = seat.id;

            // Only accept IDs such as A1, B4 or D8.
            const match = seatId.match(/^([A-D])([1-8])$/);

            if (!match) {
                continue;
            }

            const row = match[1];
            const number = Number(match[2]);

            // The seat must belong to its declared row.
            if (row !== rowData.row) {
                continue;
            }

            // Reject duplicate IDs.
            if (usedIds.has(seatId)) {
                continue;
            }

            // Seat number must be a valid integer.
            if (seat.seat !== number) {
                continue;
            }

            let status;

            if (seat.status === 'AVAILABLE') {
                status = 'AVAILABLE';
            } else if (seat.status === 'SOLD' || seat.status === 'sold') {
                status = 'BOOKED';
            } else if (seat.status === 'HOLD') {

                const expiry = Date.parse(seat.holdExpiresAt);

                if (!Number.isFinite(expiry) || expiry <= Date.now()) {
                    status = 'AVAILABLE';
                } else {
                    // We cannot restore an active hold without its owner.
                    continue;
                }

            } else {
                continue;
            }

            let price = Number(seat.price);

            if (!Number.isFinite(price) || price <= 0) {
                price = basePrice;
            }

            usedIds.add(seatId);

            seats.push({
                id: seatId,
                row,
                number,
                status,
                price
            });
        }
    }

    return {
        venue: data.venue,
        seats
    };
}

module.exports = {
    loadSeatInventory
};