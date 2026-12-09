# SeatHold – Implementation Decisions

## 1. Multiple Holds by the Same User

A user can create multiple active holds, but the total number of seats across all their active holds cannot exceed four.

For example, a user can hold A1 and A2, then create another hold for B3 and B4. They cannot hold a fifth seat until one of their existing holds is confirmed, cancelled, or expires.

## 2. Impossible Seat Requests

If a requested selection would create a lonely seat, the entire request is rejected with HTTP 400.

We do not make exceptions to the no-lonely-seat rule, even if other available seats exist in the row.

## 3. Server Restart During Active Holds

Active holds are stored in memory and are discarded when the server restarts. Their seats become available again.

Confirmed bookings are persisted in the bookings file and remain booked after a restart.

## 4. Inventory Data Handling

Obvious formatting mistakes are corrected when the intended seat is unambiguous.

For example:
- B4's string seat number is converted to a number.
- D3's surrounding spaces are removed.
- D1's formatting is corrected.

Seats with genuinely invalid information remain visible in the theatre but are marked INVALID and cannot be held or booked.

Missing seat positions are also displayed as INVALID so the theatre always shows all 32 positions.

Invalid prices fall back to the corresponding row's base price.

## 5. Confirmation Validation

Seat availability and the no-lonely-seat rule are checked again when a hold is confirmed.

If confirmation fails validation, the entire hold is cancelled and all its seats are released. Other active holds belonging to the same user remain unaffected.

## 6. Hold Expiration

Each hold expires exactly two minutes after creation.

Expired holds automatically release their seats, even if the user does not make another request.

## 7. User Notifications

Success, error, and warning messages automatically disappear after 10 seconds.

Displaying a new message resets the timer.