# SeatHold – Theatre Seat Booking System

SeatHold is a simple theatre seat booking application that allows users to view available seats, temporarily hold seats, and confirm bookings.

The application supports concurrent booking requests, automatic hold expiration, and rules that prevent isolated available seats.

## Features

- Interactive theatre layout with 4 rows and 8 seats per row.
- Select and deselect seats using the frontend.
- Maximum of 4 seats per user across all active holds.
- Two-minute temporary seat holds.
- Countdown timer for active holds.
- Confirm or cancel active holds.
- Automatic release of expired holds.
- Persistent confirmed bookings.
- Prevention of double booking during concurrent requests.
- No-lonely-seat rule to prevent isolated available seats.
- Invalid inventory positions remain visible but cannot be booked.
- Automatic frontend refresh to reflect seat availability.
- User identification using a randomly generated ID stored in localStorage.

## Technologies Used

- Node.js – Backend server.
- JavaScript – Backend logic and frontend functionality.
- HTML – Application structure.
- CSS – Frontend styling.
- JSON – Seat inventory and booking persistence.
- Node.js built-in test runner – Automated testing.

No external backend framework is required.

## Project Structure

```text
SeatHold/
│
├── server.js
├── package.json
│
├── src/
│   ├── inventory.js
│   ├── holdManager.js
│   ├── seatRules.js
│   └── storage.js
│
├── data/
│   ├── seats.json
│   └── bookings.json
│
├── public/
│   ├── index.html
│   ├── style.css
│   └── app.js
│
├── tests/
│   ├── inventory.test.js
│   ├── holds.test.js
│   ├── seatRules.test.js
│   ├── concurrency.test.js
│   └── storage.test.js
│
├── scripts/
│   └── concurrency-test.js
│
├── README.md
├── DECISIONS.md
├── DATA_ISSUES.md
└── AI_USAGE.md
```

## Getting Started

### Prerequisites

- Node.js installed.
- npm installed.

### Installation

Clone the repository:

```bash
git clone https://github.com/granger-p/SeatHold.git
```

Navigate to the project directory:

```bash
cd SeatHold
```

### Start the application

```bash
npm start
```

Open the application in your browser at:

```text
http://localhost:3000
```

## How It Works

1. Each user receives a randomly generated ID when opening the application.
2. The user selects up to four available seats.
3. The application validates the selection before creating a hold.
4. Successfully held seats remain unavailable to other users for two minutes.
5. The user can confirm or cancel the hold before it expires.
6. Confirmed bookings are saved to the bookings file.
7. Expired or cancelled holds release their seats.

## Booking Rules

### 1. Maximum Seat Limit

A user can hold a maximum of four seats across all their active holds.

### 2. Hold Expiration

Each hold expires after two minutes. Expired seats automatically become available again.

### 3. No-Lonely-Seat Rule

A booking is rejected if it creates a new lonely available seat.

A seat is considered lonely when it is available but both its neighbouring seats are unavailable, or when it is an available seat at a row edge with its only neighbour unavailable.

### 4. Concurrent Requests

The application processes booking requests through a shared in-memory hold manager.

When multiple users attempt to hold the same seat simultaneously, the first successful request reserves it. Subsequent requests receive an HTTP 409 Conflict response.

### 5. Persistence

Confirmed bookings are stored in `data/bookings.json`.

Active holds are maintained in memory and are discarded when the server restarts.

## API Endpoints

All endpoints use JSON where applicable.

### Get Seats

```http
GET /seats
```

Returns the current theatre seat inventory and seat statuses.

### Create a Hold

```http
POST /holds
```

Request body:

```json
{
  "seatIds": ["A1", "A2"]
}
```

Required header:

```http
X-User-Id: user-123
```

Successful response: `201 Created`

Returns the hold ID and expiration time.

Possible errors:
- `400 Bad Request` – Invalid selection or lonely-seat rule violation.
- `409 Conflict` – One or more requested seats are unavailable.

### Confirm a Hold

```http
POST /holds/{holdId}/confirm
```

Required header:

```http
X-User-Id: user-123
```

Successful response: `200 OK`

Confirms the hold and permanently books its seats.

Possible errors:
- `403 Forbidden` – The hold belongs to another user.
- `404 Not Found` – The hold does not exist.
- `410 Gone` – The hold has expired.

### Cancel a Hold

```http
DELETE /holds/{holdId}
```

Required header:

```http
X-User-Id: user-123
```

Successful response: `204 No Content`

Releases the held seats.

## Running Tests

Run the automated test suite:

```bash
npm test
```

The tests cover:

- Seat inventory validation and normalization.
- Invalid and missing seat positions.
- Hold creation and expiration.
- Multiple holds and seat limits.
- Booking confirmation and cancellation.
- No-lonely-seat validation.
- Persistent booking storage.
- Concurrent booking requests.

### Concurrency Test

With the application running, execute:

```bash
node scripts/concurrency-test.js
```

The script sends 50 simultaneous requests from different users attempting to hold the same seat.

Expected result:

- 1 successful hold (`201 Created`).
- 49 conflict responses (`409 Conflict`).

This verifies that a seat cannot be held by multiple users simultaneously.

## Additional Documentation

- `DECISIONS.md` – Implementation decisions and handling of edge cases.
- `DATA_ISSUES.md` – Inventory data problems and how they are handled.
- `AI_USAGE.md` – Documentation of AI tools used during development.

---

**SeatHold** – A simple and reliable theatre seat booking system.