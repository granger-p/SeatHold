# Inventory Data Issues

The supplied `seats.json` contains deliberately inconsistent inventory data. The application validates and normalizes the records before making seats available for booking.

## Inventory Issues and Actions

| Issue | Location | Action Taken |
|---|---|---|
| Incorrect row count | Row E | Entire row ignored because the theatre has only rows A–D |
| Duplicate seat ID | A3 / a3 | Duplicate ignored; only one A3 is retained |
| Lowercase seat ID | a3 | Normalized during validation; duplicate A3 is ignored |
| Invalid seat price | A2 | Falls back to row A base price of ₹500 |
| Negative seat price | A5 | Falls back to row A base price of ₹500 |
| SOLD status | A7 | Converted to BOOKED |
| String base price | Row B | Converted to a numeric value |
| String seat number | B4 | Converted to numeric seat number 4 |
| BROKEN status | B6 | Displayed as INVALID and cannot be booked |
| Incorrect seat ID | C2 in row B | Rejected because it does not belong to row B |
| Duplicate seat ID | C4 | First valid occurrence retained |
| Expired HOLD status | C5 | Converted to AVAILABLE |
| Incorrect price field | Row D | `basePricePaise` converted into rupees |
| Incorrect seat ID | D-1 | Normalized to D1 |
| Whitespace in seat ID | D3 | Surrounding spaces removed and ID normalized |
| Null seat ID | D6 | Displayed as INVALID and cannot be booked |
| Seat outside theatre layout | D9 | Ignored because each row has only eight seats |
| Missing seat position | B8 | Displayed as INVALID and cannot be booked |
| Other missing positions | Theatre layout | Added as visible INVALID positions |

## Important Handling Rules

1. The theatre always displays its fixed layout of four rows and eight seats per row (32 positions).
2. Invalid seats remain visible in the frontend but cannot be held or booked.
3. Missing seat positions are represented as INVALID rather than being treated as available.
4. Duplicate records do not create additional seats. Only the first valid occurrence is retained.
5. Obvious formatting mistakes are corrected when the intended seat is unambiguous.
6. Invalid individual prices fall back to the corresponding row's base price.
7. Records outside the theatre layout are ignored.

These measures ensure that malformed inventory data does not cause the application to crash or allow invalid seats to be sold.