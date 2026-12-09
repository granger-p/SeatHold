const http = require('node:http');
const path = require('node:path');

const { loadSeatInventory } = require('./src/inventory');
const { HoldManager } = require('./src/holdManager');

const PORT = 3000;

const inventoryPath = path.join(__dirname, 'data', 'seats.json');
const bookingsPath = path.join(__dirname, 'data', 'bookings.json');

// Load the supplied seat inventory.
let inventory;

try {
    inventory = loadSeatInventory(inventoryPath);
    console.log(`Loaded ${inventory.seats.length} valid seats.`);
} catch (error) {
    console.error('Could not load seat inventory:', error.message);
    process.exit(1);
}

// Create the hold manager.
const holdManager = new HoldManager(inventory.seats, bookingsPath);

// Release expired holds even when nobody sends an API request.
const expiryTimer = setInterval(() => {
    holdManager.cleanupExpiredHolds();
}, 1000);

expiryTimer.unref();

function sendJson(response, statusCode, data) {
    response.writeHead(statusCode, {
        'Content-Type': 'application/json'
    });

    response.end(JSON.stringify(data));
}

function getUserId(request) {
    const userId = request.headers['x-user-id'];

    if (typeof userId !== 'string' || userId.trim() === '') {
        return null;
    }

    return userId;
}

function readRequestBody(request) {
    return new Promise((resolve, reject) => {
        let body = '';

        request.on('data', chunk => {
            body += chunk;

            if (body.length > 10000) {
                reject(new Error('Request body is too large.'));
                request.destroy();
            }
        });

        request.on('end', () => {
            try {
                resolve(JSON.parse(body));
            } catch {
                reject(new Error('Invalid JSON request body.'));
            }
        });

        request.on('error', reject);
    });
}

const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, `http://${request.headers.host}`);
    const method = request.method;
    const pathname = url.pathname;

    try {
        // GET /seats
        if (method === 'GET' && pathname === '/seats') {
            return sendJson(response, 200, {
                venue: inventory.venue,
                seats: holdManager.getSeats()
            });
        }

        // All hold-related routes require a user ID.
        const userId = getUserId(request);

        if (!userId) {
            return sendJson(response, 400, {
                error: 'Missing or invalid X-User-Id header.'
            });
        }

        // POST /holds
        if (method === 'POST' && pathname === '/holds') {
            const body = await readRequestBody(request);

            if (!body || !Array.isArray(body.seatIds)) {
                return sendJson(response, 400, {
                    error: 'Request must contain a seatIds array.'
                });
            }

            const hold = holdManager.createHold(userId, body.seatIds);

            return sendJson(response, 201, hold);
        }

        // POST /holds/:holdId/confirm
        const confirmMatch = pathname.match(/^\/holds\/([^/]+)\/confirm$/);

        if (method === 'POST' && confirmMatch) {
            const holdId = decodeURIComponent(confirmMatch[1]);
            const booking = holdManager.confirmHold(userId, holdId);

            return sendJson(response, 200, booking);
        }

        // DELETE /holds/:holdId
        const cancelMatch = pathname.match(/^\/holds\/([^/]+)$/);

        if (method === 'DELETE' && cancelMatch) {
            const holdId = decodeURIComponent(cancelMatch[1]);

            holdManager.cancelHold(userId, holdId);

            response.writeHead(204);
            return response.end();
        }

        return sendJson(response, 404, {
            error: 'Route not found.'
        });

    } catch (error) {
        const statusCode = error.statusCode || 400;

        return sendJson(response, statusCode, {
            error: error.message
        });
    }
});

server.listen(PORT, () => {
    console.log(`SeatHold server running at http://localhost:${PORT}`);
});