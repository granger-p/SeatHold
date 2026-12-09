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

    // Store seats by their correct position.
    const seatMap = new Map();

    for (const row of VALID_ROWS) {
        for (let number = 1; number <= SEATS_PER_ROW; number++) {
            const id = `${row}${number}`;

            seatMap.set(id, {
                id,
                row,
                number,
                status: 'INVALID',
                price: 0
            });
        }
    }

    for (const rowData of data.rows) {

        if (!VALID_ROWS.includes(rowData.row)) {
            continue;
        }

        let basePrice = Number(rowData.basePrice);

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

            if (!seat) {
                continue;
            }

            // Convert seat number strings into numbers.
            const number = Number(seat.seat);

            if (
                !Number.isInteger(number) ||
                number < 1 ||
                number > SEATS_PER_ROW
            ) {
                continue;
            }

            const row = rowData.row;
            const expectedId = `${row}${number}`;

            // Normalize obvious ID formatting mistakes.
            let seatId = '';

            if (typeof seat.id === 'string') {
                seatId = seat.id.trim().toUpperCase();

                // Correct IDs such as D-1 to D1.
                seatId = seatId.replace(/^([A-D])-([1-8])$/, '$1$2');
            }

            // If the ID is malformed but the declared position
            // is unambiguous, preserve that position as INVALID.
            if (!seatId || seatId !== expectedId) {
                continue;
            }

            const existingSeat = seatMap.get(expectedId);

            // Do not overwrite an already accepted record.
            if (existingSeat.status !== 'INVALID' || existingSeat.price !== 0) {
                continue;
            }

            let price = Number(seat.price);

            if (!Number.isFinite(price) || price <= 0) {
                price = basePrice;
            }

            let status = 'INVALID';

            if (seat.status === 'AVAILABLE') {
                status = 'AVAILABLE';
            } else if (seat.status === 'SOLD' || seat.status === 'sold') {
                status = 'BOOKED';
            } else if (seat.status === 'HOLD') {
                const expiry = Date.parse(seat.holdExpiresAt);

                if (Number.isFinite(expiry) && expiry <= Date.now()) {
                    status = 'AVAILABLE';
                }
            }

            seatMap.set(expectedId, {
                id: expectedId,
                row,
                number,
                status,
                price
            });
        }
    }

    // Return all 32 positions in theatre order.
    for (const row of VALID_ROWS) {
        for (let number = 1; number <= SEATS_PER_ROW; number++) {
            const id = `${row}${number}`;
            const seat = seatMap.get(id);

            // Missing seats stay INVALID.
            if (seat.price === 0) {
                const rowData = data.rows.find(item => item.row === row);

                let basePrice = Number(rowData?.basePrice);

                if (rowData?.basePricePaise !== undefined) {
                    basePrice = Number(rowData.basePricePaise) / 100;
                }

                seat.price =
                    Number.isFinite(basePrice) && basePrice > 0
                        ? basePrice
                        : 0;
            }

            seats.push(seat);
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