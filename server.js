
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const { loadSeatInventory } = require('./src/inventory');
const { HoldManager } = require('./src/holdManager');

const PORT = 3000;

const inventoryPath = path.join(__dirname, 'data', 'seats.json');
const bookingsPath = path.join(__dirname, 'data', 'bookings.json');
const publicDirectory = path.join(__dirname, 'public');

const contentTypes = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript'
};

// Load the supplied seat inventory.
let inventory;

try {
    inventory = loadSeatInventory(inventoryPath);
    console.log(`Loaded ${inventory.seats.length} seat positions.`);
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

function serveFrontendFile(pathname, response) {
    const requestedPath = pathname === '/'
        ? 'index.html'
        : decodeURIComponent(pathname).slice(1);

    const filePath = path.resolve(publicDirectory, requestedPath);

    // Prevent requests from accessing files outside the public folder.
    if (!filePath.startsWith(publicDirectory + path.sep)) {
        return sendJson(response, 403, {
            error: 'Access denied.'
        });
    }

    const contentType = contentTypes[path.extname(filePath)];

    if (!contentType) {
        return sendJson(response, 404, {
            error: 'File not found.'
        });
    }

    try {
        const file = fs.readFileSync(filePath);

        response.writeHead(200, {
            'Content-Type': `${contentType}; charset=utf-8`
        });

        return response.end(file);
    } catch {
        return sendJson(response, 404, {
            error: 'File not found.'
        });
    }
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

        // POST /holds
        if (method === 'POST' && pathname === '/holds') {
            const userId = getUserId(request);

            if (!userId) {
                return sendJson(response, 400, {
                    error: 'Missing or invalid X-User-Id header.'
                });
            }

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
            const userId = getUserId(request);

            if (!userId) {
                return sendJson(response, 400, {
                    error: 'Missing or invalid X-User-Id header.'
                });
            }

            const holdId = decodeURIComponent(confirmMatch[1]);
            const booking = holdManager.confirmHold(userId, holdId);

            return sendJson(response, 200, booking);
        }

        // DELETE /holds/:holdId
        const cancelMatch = pathname.match(/^\/holds\/([^/]+)$/);

        if (method === 'DELETE' && cancelMatch) {
            const userId = getUserId(request);

            if (!userId) {
                return sendJson(response, 400, {
                    error: 'Missing or invalid X-User-Id header.'
                });
            }

            const holdId = decodeURIComponent(cancelMatch[1]);

            holdManager.cancelHold(userId, holdId);

            response.writeHead(204);
            return response.end();
        }

        // Serve frontend files.
        if (method === 'GET') {
            return serveFrontendFile(pathname, response);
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