// Public API of the `booking` feature. Other features and src/app may import ONLY from this file
// (as '@features/booking'). Everything else in this folder is private. See .rules/RULES.md §8.

// Store-side booking administration (TASK-027, backend epic 17). Pages are lazy-loaded by src/app/routes/router.jsx.
export { ResourcesPage } from './pages/ResourcesPage.jsx';
export { ResourcePage } from './pages/ResourcePage.jsx';
export { SlotsPage } from './pages/SlotsPage.jsx';
export { BookingsPage } from './pages/BookingsPage.jsx';
export { TicketCheckInPage } from './pages/TicketCheckInPage.jsx';
export { bookingKeys } from './hooks/useBooking.js';
