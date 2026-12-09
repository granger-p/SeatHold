const API_URL = '';

// Generate a user ID once and reuse it across page reloads.
let userId = localStorage.getItem('seatHoldUserId');

if (!userId) {
    userId = crypto.randomUUID();
    localStorage.setItem('seatHoldUserId', userId);
}

const headers = {
    'Content-Type': 'application/json',
    'X-User-Id': userId
};

// Application state.
let seats = [];
let selectedSeatIds = [];
let activeHolds = [];

let countdownInterval = null;
let messageTimeout = null;
let isRequestInProgress = false;

// Ensures seat requests execute in order.
let seatLoadQueue = Promise.resolve();

const processingHoldIds = new Set();

const seatGrid = document.getElementById('seatGrid');
const selectedSeatsContainer = document.getElementById('selectedSeats');
const selectedCount = document.getElementById('selectedCount');
const pricePerSeat = document.getElementById('pricePerSeat');
const totalPrice = document.getElementById('totalPrice');
const holdButton = document.getElementById('holdButton');

const activeHoldsContainer =
    document.getElementById('activeHoldsContainer');

const activeHoldsList =
    document.getElementById('activeHoldsList');

const message = document.getElementById('message');


// --------------------------------------------------
// MESSAGES
// --------------------------------------------------

function showMessage(text, type = 'error') {
    clearTimeout(messageTimeout);

    message.textContent = text;
    message.className = `message ${type}`;

    messageTimeout = setTimeout(hideMessage, 10000);
}

function hideMessage() {
    clearTimeout(messageTimeout);

    message.textContent = '';
    message.className = 'message hidden';
}


// --------------------------------------------------
// UTILITIES
// --------------------------------------------------

function formatPrice(amount) {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0
    }).format(amount);
}

async function apiRequest(endpoint, options = {}) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            ...headers,
            ...options.headers
        }
    });

    if (response.status === 204) {
        return null;
    }

    let data = {};

    try {
        data = await response.json();
    } catch {
        data = {};
    }

    if (!response.ok) {
        const error = new Error(
            data.error || `Request failed (${response.status}).`
        );

        error.statusCode = response.status;
        throw error;
    }

    return data;
}

function getHeldSeatCount() {
    return activeHolds.reduce(
        (total, hold) => total + hold.seatIds.length,
        0
    );
}

function isHoldStillActive(hold) {
    return hold.seatIds.every(seatId => {
        const seat = seats.find(item => item.id === seatId);

        return (
            seat &&
            seat.status === 'HELD' &&
            seat.holdId === hold.holdId &&
            seat.heldBy === userId
        );
    });
}


// --------------------------------------------------
// SEAT LOADING
// --------------------------------------------------

function loadSeats() {
    // Queue requests to prevent older responses overwriting newer state.
    const loadTask = seatLoadQueue.then(async () => {
        const data = await apiRequest('/seats');

        const previousSelections = [...selectedSeatIds];

        seats = data.seats;

        // Keep only seats that are still available.
        selectedSeatIds = previousSelections.filter(seatId => {
            const seat = seats.find(item => item.id === seatId);

            return seat && seat.status === 'AVAILABLE';
        });

        // Identify selections taken by another user.
        const unavailableSelections = previousSelections.filter(
            seatId => !selectedSeatIds.includes(seatId)
        );

        if (unavailableSelections.length > 0) {
            const takenSeat = unavailableSelections.find(seatId => {
                const seat = seats.find(item => item.id === seatId);

                return seat &&
                    ['HELD', 'BOOKED'].includes(seat.status);
            });

            if (takenSeat) {
                showMessage(
                    `Sorry, seat ${takenSeat} was just taken by someone else.`,
                    'error'
                );
            } else {
                showMessage(
                    `Seat ${unavailableSelections[0]} is no longer available.`,
                    'warning'
                );
            }
        }

        // Check existing holds.
        const lostHolds = [];

        activeHolds = activeHolds.filter(hold => {
            if (processingHoldIds.has(hold.holdId)) {
                return true;
            }

            if (Date.now() >= new Date(hold.expiresAt).getTime()) {
                lostHolds.push({
                    hold,
                    reason: 'expired'
                });

                return false;
            }

            if (!isHoldStillActive(hold)) {
                lostHolds.push({
                    hold,
                    reason: 'lost'
                });

                return false;
            }

            return true;
        });

        if (lostHolds.length > 0) {
            const expired = lostHolds.some(
                item => item.reason === 'expired'
            );

            if (expired) {
                showMessage(
                    'Your time ran out. The seats are free again.',
                    'warning'
                );
            } else {
                selectedSeatIds = [];

                showMessage(
                    'The server restarted. Your previous holds were released. Please select your seats again.',
                    'warning'
                );
            }
        }

        renderSeats();
        renderSummary();
        renderActiveHolds();
    });

    // Keep the queue usable even if one request fails.
    seatLoadQueue = loadTask.catch(() => {});

    return loadTask;
}


// --------------------------------------------------
// SEAT GRID
// --------------------------------------------------

function renderSeats() {
    seatGrid.innerHTML = '';

    for (const row of ['A', 'B', 'C', 'D']) {
        for (let number = 1; number <= 8; number++) {
            const seatId = `${row}${number}`;
            const seat = seats.find(item => item.id === seatId);

            const button = document.createElement('button');

            button.className = 'seat';
            button.textContent = seatId;
            button.type = 'button';

            if (!seat || seat.status === 'INVALID') {
                button.classList.add('invalid');
                button.disabled = true;
            } else if (seat.status === 'BOOKED') {
                button.classList.add('booked');
                button.disabled = true;
            } else if (seat.status === 'HELD') {
                if (seat.heldBy === userId) {
                    button.classList.add('held-mine');
                } else {
                    button.classList.add('held');
                }

                button.disabled = true;
            } else if (seat.status === 'AVAILABLE') {
                if (selectedSeatIds.includes(seatId)) {
                    button.classList.add('selected');
                } else {
                    button.classList.add('available');
                }

                button.addEventListener('click', () => {
                    selectSeat(seatId);
                });
            } else {
                button.classList.add('invalid');
                button.disabled = true;
            }

            seatGrid.appendChild(button);
        }
    }
}


// --------------------------------------------------
// SEAT SELECTION
// --------------------------------------------------

function selectSeat(seatId) {
    if (isRequestInProgress) return;

    const seat = seats.find(item => item.id === seatId);

    if (!seat || seat.status !== 'AVAILABLE') {
        return;
    }

    if (selectedSeatIds.includes(seatId)) {
        selectedSeatIds = selectedSeatIds.filter(
            id => id !== seatId
        );
    } else {
        const totalSeats =
            getHeldSeatCount() + selectedSeatIds.length;

        if (totalSeats >= 4) {
            showMessage(
                'You can hold a maximum of 4 seats in total.',
                'warning'
            );

            return;
        }

        selectedSeatIds.push(seatId);
    }

    hideMessage();

    renderSeats();
    renderSummary();
}


// --------------------------------------------------
// NO-LONELY-SEAT VALIDATION
// --------------------------------------------------

function findNewLonelySeats(selectedIds) {
    const selected = new Set(selectedIds);

    const seatMap = new Map(
        seats.map(seat => [seat.id, seat])
    );

    function isTaken(seatId) {
        if (selected.has(seatId)) return true;

        const seat = seatMap.get(seatId);

        return seat !== undefined &&
            seat.status !== 'AVAILABLE';
    }

    function getLonelySeats() {
        const lonely = [];

        for (const seat of seats) {
            if (
                seat.status !== 'AVAILABLE' ||
                selected.has(seat.id)
            ) {
                continue;
            }

            const leftTaken =
                seat.number === 1 ||
                isTaken(`${seat.row}${seat.number - 1}`);

            const rightTaken =
                seat.number === 8 ||
                isTaken(`${seat.row}${seat.number + 1}`);

            if (leftTaken && rightTaken) {
                lonely.push(seat.id);
            }
        }

        return lonely;
    }

    const lonelyBefore = new Set(
        getLonelySeatsWithoutSelection()
    );

    return getLonelySeats().filter(
        seatId => !lonelyBefore.has(seatId)
    );
}

function getLonelySeatsWithoutSelection() {
    const seatMap = new Map(
        seats.map(seat => [seat.id, seat])
    );

    const lonely = [];

    for (const seat of seats) {
        if (seat.status !== 'AVAILABLE') continue;

        const leftTaken =
            seat.number === 1 ||
            (
                seatMap.has(`${seat.row}${seat.number - 1}`) &&
                seatMap.get(`${seat.row}${seat.number - 1}`).status !== 'AVAILABLE'
            );

        const rightTaken =
            seat.number === 8 ||
            (
                seatMap.has(`${seat.row}${seat.number + 1}`) &&
                seatMap.get(`${seat.row}${seat.number + 1}`).status !== 'AVAILABLE'
            );

        if (leftTaken && rightTaken) {
            lonely.push(seat.id);
        }
    }

    return lonely;
}


// --------------------------------------------------
// ORDER SUMMARY
// --------------------------------------------------

function renderSummary() {
    const heldCount = getHeldSeatCount();

    const totalSeats = heldCount + selectedSeatIds.length;

    selectedCount.textContent = `${totalSeats} / 4`;

    selectedSeatsContainer.innerHTML = '';

    if (selectedSeatIds.length === 0) {
        const emptyText = document.createElement('span');

        emptyText.className = 'empty-selection';
        emptyText.textContent = 'No new seats selected';

        selectedSeatsContainer.appendChild(emptyText);
    } else {
        for (const seatId of selectedSeatIds) {
            const chip = document.createElement('span');

            chip.className = 'seat-chip';
            chip.textContent = seatId;

            selectedSeatsContainer.appendChild(chip);
        }
    }

    const selectedSeats = selectedSeatIds.map(seatId =>
        seats.find(seat => seat.id === seatId)
    ).filter(Boolean);

    const total = selectedSeats.reduce(
        (sum, seat) => sum + seat.price,
        0
    );

    const prices = [
        ...new Set(selectedSeats.map(seat => seat.price))
    ];

    if (prices.length === 1) {
        pricePerSeat.textContent = formatPrice(prices[0]);
    } else if (prices.length > 1) {
        pricePerSeat.textContent = 'Varies';
    } else {
        pricePerSeat.textContent = '—';
    }

    totalPrice.textContent = formatPrice(total);

    holdButton.disabled =
    selectedSeats.length === 0 ||
    isRequestInProgress;

    holdButton.textContent = isRequestInProgress
        ? 'Please wait...'
        : 'Hold selected seats';
}


// --------------------------------------------------
// CREATE HOLD
// --------------------------------------------------

async function createHold() {
    if (isRequestInProgress) return;

    if (selectedSeatIds.length === 0) {
        showMessage(
            'Please select at least one seat.',
            'warning'
        );

        return;
    }

    if (getHeldSeatCount() + selectedSeatIds.length > 4) {
        showMessage(
            'You can hold a maximum of 4 seats in total.',
            'warning'
        );

        return;
    }

    const lonelySeats = findNewLonelySeats(selectedSeatIds);

    if (lonelySeats.length > 0) {
        showMessage(
            `This would leave seat ${lonelySeats[0]} alone.`,
            'warning'
        );

        return;
    }

    isRequestInProgress = true;

    const requestedSeatIds = [...selectedSeatIds];

    renderSummary();

    let successMessage = null;
    let errorMessage = null;
    let errorType = 'error';

    try {
        const result = await apiRequest('/holds', {
            method: 'POST',
            body: JSON.stringify({
                seatIds: requestedSeatIds
            })
        });

        activeHolds.push({
            ...result,
            seatIds: requestedSeatIds
        });

        selectedSeatIds = [];

        successMessage = 'Your seats have been held successfully!';

        startCountdown();

    } catch (error) {
        if (error.statusCode === 409) {
            const match = error.message.match(
                /Seat ([A-D][1-8]) is not available/i
            );

            errorMessage = match
                ? `Sorry, seat ${match[1]} was just taken by someone else.`
                : 'Sorry, one of your selected seats was just taken by someone else.';
        } else {
            errorMessage = error.message;
        }
    }

    try {
        await loadSeats();
    } catch {
        errorMessage = "Can't connect to the server.";
    }

    isRequestInProgress = false;

    renderSummary();
    renderActiveHolds();

    if (errorMessage) {
        showMessage(errorMessage, errorType);
    } else if (successMessage) {
        showMessage(successMessage, 'success');
    }
}


// --------------------------------------------------
// ACTIVE HOLDS
// --------------------------------------------------

function renderActiveHolds() {
    activeHoldsList.innerHTML = '';

    activeHoldsContainer.classList.toggle(
        'hidden',
        activeHolds.length === 0
    );

    for (const hold of activeHolds) {
        const card = document.createElement('div');

        card.className = 'active-hold-card';

        const title = document.createElement('div');
        title.className = 'active-hold-title';
        title.textContent = 'Temporary reservation';

        const seatsText = document.createElement('div');
        seatsText.className = 'active-hold-seats';
        seatsText.textContent = `Seats: ${hold.seatIds.join(', ')}`;

        const timer = document.createElement('div');
        timer.className = 'active-hold-timer';
        timer.id = `timer-${hold.holdId}`;

        const actions = document.createElement('div');
        actions.className = 'active-hold-actions';

        const confirm = document.createElement('button');
        confirm.className = 'active-hold-confirm';
        confirm.textContent = 'Confirm';

        confirm.disabled =
            isRequestInProgress ||
            processingHoldIds.has(hold.holdId);

        confirm.addEventListener('click', () => {
            confirmBooking(hold.holdId);
        });

        const cancel = document.createElement('button');
        cancel.className = 'active-hold-cancel';
        cancel.textContent = 'Cancel';

        cancel.disabled =
            isRequestInProgress ||
            processingHoldIds.has(hold.holdId);

        cancel.addEventListener('click', () => {
            cancelHold(hold.holdId);
        });

        actions.append(confirm, cancel);

        card.append(
            title,
            seatsText,
            timer,
            actions
        );

        activeHoldsList.appendChild(card);
    }

    updateCountdowns();
}


// --------------------------------------------------
// COUNTDOWN
// --------------------------------------------------

function startCountdown() {
    if (countdownInterval) return;

    countdownInterval = setInterval(
        updateCountdowns,
        1000
    );

    updateCountdowns();
}

function updateCountdowns() {
    for (const hold of [...activeHolds]) {
        const timer = document.getElementById(
            `timer-${hold.holdId}`
        );

        if (!timer) continue;

        const remaining = Math.max(
            0,
            Math.ceil(
                (new Date(hold.expiresAt).getTime() - Date.now()) / 1000
            )
        );

        const minutes = Math.floor(remaining / 60);
        const seconds = remaining % 60;

        timer.textContent =
            `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

        timer.classList.toggle(
            'expiring',
            remaining <= 30
        );

        if (remaining === 0) {
            handleExpiredHold(hold.holdId);
        }
    }

    if (activeHolds.length === 0 && countdownInterval) {
        clearInterval(countdownInterval);
        countdownInterval = null;
    }
}


// --------------------------------------------------
// EXPIRED HOLDS
// --------------------------------------------------

async function handleExpiredHold(holdId) {
    const index = activeHolds.findIndex(
        hold => hold.holdId === holdId
    );

    if (index === -1) return;

    activeHolds.splice(index, 1);

    showMessage(
        'Your time ran out. The seats are free again.',
        'warning'
    );

    renderActiveHolds();
    renderSummary();

    try {
        await loadSeats();
    } catch {
        showMessage("Can't connect to the server.", 'error');
    }
}


// --------------------------------------------------
// CONFIRM BOOKING
// --------------------------------------------------

async function confirmBooking(holdId) {
    if (isRequestInProgress) return;

    const hold = activeHolds.find(
        item => item.holdId === holdId
    );

    if (!hold) return;

    isRequestInProgress = true;
    processingHoldIds.add(holdId);

    renderActiveHolds();
    renderSummary();

    let successMessage = null;
    let errorMessage = null;
    let errorType = 'error';

    try {
        await apiRequest(`/holds/${holdId}/confirm`, {
            method: 'POST'
        });

        activeHolds = activeHolds.filter(
            item => item.holdId !== holdId
        );

        successMessage = 'Booking confirmed!';

    } catch (error) {
        if (
            [400, 404, 409, 410].includes(error.statusCode)
        ) {
            activeHolds = activeHolds.filter(
                item => item.holdId !== holdId
            );
        }

        if (error.statusCode === 410) {
            errorMessage =
                'Your time ran out. The seats are free again.';
            errorType = 'warning';
        } else {
            errorMessage = error.message;
        }
    }

    try {
        await loadSeats();
    } catch {
        errorMessage = "Can't connect to the server.";
    }

    processingHoldIds.delete(holdId);
    isRequestInProgress = false;

    renderActiveHolds();
    renderSummary();

    if (errorMessage) {
        showMessage(errorMessage, errorType);
    } else if (successMessage) {
        showMessage(successMessage, 'success');
    }
}


// --------------------------------------------------
// CANCEL HOLD
// --------------------------------------------------

async function cancelHold(holdId) {
    if (isRequestInProgress) return;

    const hold = activeHolds.find(
        item => item.holdId === holdId
    );

    if (!hold) return;

    isRequestInProgress = true;
    processingHoldIds.add(holdId);

    renderActiveHolds();
    renderSummary();

    let successMessage = null;
    let errorMessage = null;

    try {
        await apiRequest(`/holds/${holdId}`, {
            method: 'DELETE'
        });

        activeHolds = activeHolds.filter(
            item => item.holdId !== holdId
        );

        successMessage = 'Your hold has been cancelled.';

    } catch (error) {
        if ([404, 410].includes(error.statusCode)) {
            activeHolds = activeHolds.filter(
                item => item.holdId !== holdId
            );
        }

        errorMessage = error.message;
    }

    try {
        await loadSeats();
    } catch {
        errorMessage = "Can't connect to the server.";
    }

    processingHoldIds.delete(holdId);
    isRequestInProgress = false;

    renderActiveHolds();
    renderSummary();

    if (errorMessage) {
        showMessage(errorMessage, 'error');
    } else if (successMessage) {
        showMessage(successMessage, 'success');
    }
}


// --------------------------------------------------
// AUTOMATIC REFRESH
// --------------------------------------------------

async function refreshSeats() {
    // Never let polling interfere with an ongoing user action.
    if (isRequestInProgress) return;

    try {
        await loadSeats();
    } catch {
        showMessage("Can't connect to the server.", 'error');
    }
}


// --------------------------------------------------
// INITIALIZATION
// --------------------------------------------------

async function initializeApp() {
    try {
        await loadSeats();
    } catch {
        showMessage("Can't connect to the server.", 'error');
    }

    startCountdown();

    setInterval(refreshSeats, 2500);
}
holdButton.addEventListener('click', createHold);

initializeApp();