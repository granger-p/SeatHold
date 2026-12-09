# Inventory Data Issues

The supplied seats.json contains deliberately inconsistent data.

| Issue | Location | Handling |
|---|---|---|
| Incorrect row count | Row E | Entire row rejected |
| Duplicate seat ID | A3 | First valid occurrence retained |
| Lowercase seat ID | a3 | Rejected |
| Invalid seat price | A2 | Row base price used |
| Negative seat price | A5 | Row base price used |
| SOLD status | A7 | Converted to BOOKED |
| String base price | Row B | Converted to number |
| String seat number | B4 | Rejected |
| BROKEN status | B6 | Rejected |
| Incorrect seat ID | C2 in row B | Rejected |
| Duplicate seat ID | C4 | First valid occurrence retained |
| HOLD status | C5 | Expired hold treated as available |
| Incorrect price field | Row D | basePricePaise converted to rupees |
| Incorrect seat ID | D-1 | Rejected |
| Whitespace in seat ID | D3 | Rejected |
| Null seat ID | Row D | Rejected |
| Incorrect seat count | Row D | Invalid D9 rejected |

Invalid records are excluded from the sellable inventory.
Missing seats are not automatically created.