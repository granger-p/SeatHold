# AI Usage – SeatHold

AI tools were used during the development of SeatHold as development assistants. They helped with understanding implementation approaches, reviewing code, debugging and improving test coverage.

However, the project structure, engineering decisions, validation of requirements and testing were actively directed and reviewed by me.

## 1. Tools Used

**ChatGPT**
- Discussing assignment requirements and breaking the project into manageable modules.
- Understanding backend architecture and implementation approaches.
- Reviewing code and identifying potential edge cases.
- Debugging errors and improving test coverage.
- Reviewing documentation for completeness and consistency.

**Codex**
- Assisting with code implementation and development tasks.
- Reviewing existing code and helping identify possible improvements.

## 2. My Contribution and Engineering Decisions

I played an active role throughout development rather than simply accepting AI-generated code.

Some of my major contributions included:

- **Project structure:** I actively participated in designing and refining the modular project structure, separating inventory validation, seat rules, hold management, storage, server logic and frontend functionality.
- **Requirement analysis:** I carefully examined the assignment requirements and ensured that important edge cases were considered before implementation.
- **Architecture decisions:** I decided how multiple active holds, seat limits, impossible seat requests and server restarts should be handled.
- **Code review:** I questioned implementation choices, identified inconsistencies and asked for corrections instead of blindly accepting suggested solutions.
- **Testing:** I ran the application, tested API behaviour, checked concurrent requests and verified that booking, cancellation and expiration worked correctly.
- **Documentation:** I ensured that implementation decisions and inventory issues were documented clearly.

I focused on keeping the code modular, understandable and maintainable instead of putting the entire application into a single file.

## 3. An Instance Where AI Made a Mistake

During the implementation of inventory handling, an AI-generated approach did not account for all 32 seat positions required by the assignment.

The theatre layout was supposed to contain exactly four rows with eight seats each. However, the initial approach did not properly represent missing seat positions.

I identified this by comparing the implementation against the assignment requirements. I pointed out that missing seats should not simply disappear from the layout or be treated as available.

We corrected the implementation so that all 32 positions are represented. Missing or invalid positions are displayed as INVALID in the frontend and cannot be booked.

I also ensured that the inventory tests verified the complete 32-seat layout and the handling of invalid positions.

This reinforced the importance of independently reviewing AI-generated code against the actual requirements.

## 4. What I Personally Reviewed and Changed

One important example was the inventory validation logic.

The supplied inventory contained duplicate IDs, malformed seat identifiers, invalid prices, missing seats and records outside the theatre layout.

I reviewed these cases and ensured that the application handled them appropriately instead of rejecting the entire inventory or allowing invalid seats to be booked.

I also personally tested the no-lonely-seat rule and concurrent booking behaviour, checking whether the implementation matched the assignment requirements.

Throughout development, I questioned suggestions that did not match the expected behaviour and requested corrections where necessary.

## 5. Final Responsibility

AI tools assisted with development, but I remained responsible for understanding the implementation, making engineering decisions, reviewing generated suggestions, testing functionality and ensuring that the final application followed the assignment requirements.

My primary focus was to build a working, understandable and maintainable booking system rather than simply producing code that passed a few tests.