function findNewLonelySeats(seats, selectedSeatIds) {
    const selectedIds = new Set(selectedSeatIds);

    // Create a map so we can quickly find a seat by its ID.
    const seatMap = new Map();

    for (const seat of seats) {
        seatMap.set(seat.id, seat);
    }

    function isTaken(seatId) {
        // A selected seat will become held.
        if (selectedIds.has(seatId)) {
            return true;
        }

        const seat = seatMap.get(seatId);

        return seat !== undefined && seat.status !== 'AVAILABLE';
    }

    function getLonelySeats() {
        const lonelySeats = [];

        for (const seat of seats) {
            // Only available seats can be lonely.
            if (seat.status !== 'AVAILABLE' || selectedIds.has(seat.id)) {
                continue;
            }

            const leftTaken =
                seat.number === 1 ||
                isTaken(`${seat.row}${seat.number - 1}`);

            const rightTaken =
                seat.number === 8 ||
                isTaken(`${seat.row}${seat.number + 1}`);

            if (leftTaken && rightTaken) {
                lonelySeats.push(seat.id);
            }
        }

        return lonelySeats;
    }

    // Find lonely seats before the proposed hold.
    const lonelyBefore = new Set(
        findLonelySeatsWithoutSelection(seats)
    );

    // Find lonely seats after applying the proposed selection.
    const lonelyAfter = getLonelySeats();

    // Return only the lonely seats that are newly created.
    return lonelyAfter.filter(seatId => !lonelyBefore.has(seatId));
}

function findLonelySeatsWithoutSelection(seats) {
    const seatMap = new Map();

    for (const seat of seats) {
        seatMap.set(seat.id, seat);
    }

    const lonelySeats = [];

    for (const seat of seats) {
        if (seat.status !== 'AVAILABLE') {
            continue;
        }

        const leftTaken =
            seat.number === 1 ||
            (seatMap.has(`${seat.row}${seat.number - 1}`) &&
                seatMap.get(`${seat.row}${seat.number - 1}`).status !== 'AVAILABLE');

        const rightTaken =
            seat.number === 8 ||
            (seatMap.has(`${seat.row}${seat.number + 1}`) &&
                seatMap.get(`${seat.row}${seat.number + 1}`).status !== 'AVAILABLE');

        if (leftTaken && rightTaken) {
            lonelySeats.push(seat.id);
        }
    }

    return lonelySeats;
}

module.exports = { findNewLonelySeats };
