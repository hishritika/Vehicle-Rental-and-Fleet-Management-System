# FleetDrive – Vehicle Rental & Fleet Management System

## Project Overview

**FleetDrive** is a modern, responsive web application for self-drive vehicle rentals and fleet operations across Mathura and Vrindavan. It is built as two completely separate portals that share a unified `localStorage` data layer:

1. **Customer (User) Portal**: Public fleet browsing, search & filtering, live date-based availability, user registration/login, a 3-step booking & mock payment checkout, **My Bookings** tracking with printable tax invoices, and KYC profile management.
2. **Admin Portal**: Role-protected staff dashboard with live KPIs, offline-ready Chart.js analytics, pending booking approvals, fleet CRUD, dispatch/return (check-out/check-in with late-fee calculation), customer KYC verification, maintenance tracking, payments/refunds, CSV exports, and demo reset.

Every action in one portal (e.g., a customer creating a booking or an admin approving/dispatching/returning it) updates the shared `localStorage` collections and syncs live across open browser tabs.

---

## Features

### Customer Portal
- **Home (`index.html`)**: Hero with inline booking search widget, live category tiles (`from ₹X/day`), featured vehicles, 3-step *How It Works*, USP strip, `WELCOME10` promo banner, sample testimonials, and FAQ accordion.
- **Fleet Listing (`vehicles.html`)**: URL-synced filters (category, hub, price slider, fuel, transmission, seats, brand, available-only toggle), search, sorting, removable filter chips, and `16:9` cards with SVG fallbacks.
- **Vehicle Details (`vehicle.html`)**: Specs, included features, rental terms, sticky live availability & fare calculator, and similar vehicles.
- **Auth (`auth/login.html`, `auth/register.html`)**: Inline validation, password show/hide toggle, duplicate email check, and return-URL redirect.
- **3-Step Checkout (`user/book.html`)**: Trip details & extras, DL validation, mock UPI/Card/Cash payment, and order summary.
- **My Bookings (`user/dashboard.html`)**: Status tabs (`Upcoming`, `Active`, `Completed`, `Cancelled/Rejected`), 4-step status timeline, 24 h cancellation policy, and printable invoice modal.
- **Profile & Payments (`user/profile.html`, `user/payments.html`)**: Personal & DL details, live KYC badge, password update, and transaction history.

### Admin Portal
- **Staff Login (`admin/login.html`)**: Separate dark-themed staff login (`admin@fleetdrive.in`).
- **Dashboard (`admin/dashboard.html`)**: 8 live KPIs, 3 local Chart.js charts (6-month revenue, bookings by category, fleet utilisation %), Needs Attention panels (inline Approve/Reject, overdue returns, 15-day compliance alerts, pending KYC), and activity feed.
- **Vehicles (`admin/vehicles.html`)**: Table/Grid toggle, search/filters, Add/Edit drawer (with 800px JPEG image resizing), deactivate/activate, and vehicle history modal.
- **Bookings (`admin/bookings.html`)**: Status tabs, week schedule grid, Approve/Reject/Dispatch/Cancel actions, and Walk-in Booking modal.
- **Rentals (`admin/rentals.html`)**: Check-out (dispatch) and Check-in (return with auto-calculated hourly late fees and deposit refund).
- **Customers (`admin/customers.html`)**: Searchable directory, Profile & KYC drawer (Verify/Reject KYC, Block/Unblock), and Add Customer modal.
- **Maintenance (`admin/maintenance.html`)**: Service logs, Schedule Service (sets vehicle to `maintenance`), Mark Done (restores to `available`), cost totals, and 15-day compliance list.
- **Payments (`admin/payments.html`)**: Filterable ledger, totals row, Record Payment, Mark Paid/Refund, and CSV export.
- **Reports (`admin/reports.html`)**: Date-range analytics, CSV export, Print, and **Reset Demo Data**.

---

## Folder Structure

```text
├── index.html                  # Customer landing page
├── vehicles.html               # Customer fleet listing & filters
├── vehicle.html                # Vehicle details & live price check
├── about.html, contact.html    # Info & Mathura hub contact pages
├── auth/                       # Customer login & registration
├── user/                       # Protected customer portal (book, dashboard, profile, payments)
├── admin/                      # Protected admin portal (login, dashboard, 7 modules)
├── css/
│   ├── tokens.css              # Design tokens (colors, fonts, spacing, radii, shadows)
│   ├── base.css                # Reset, buttons, forms, badges, tables, modals, drawers
│   ├── user.css                # Customer portal layout
│   └── admin.css               # Admin sidebar, topbar, KPI & chart layout
├── js/
│   ├── db.js                   # localStorage CRUD wrapper, overlap & pricing rules
│   ├── seed.js                 # 45 vehicles, relative-date demo data, 6-month history
│   ├── auth.js                 # SHA-256 hashing, separate role sessions, requireRole()
│   ├── ui.js                   # Toasts, modals, formatters, image resizer, CSV export
│   ├── vendor/chart.umd.min.js # Local Chart.js bundle (offline-safe)
│   ├── user/*.js               # Customer page controllers
│   └── admin/*.js              # Admin page controllers
└── images/
    ├── brand/                  # logo.svg, logo-light.svg
    └── vehicles/               # 45 lowercase-kebab-case vehicle photos
```

---

## How to Run (VS Code Live Server)

1. Open the inner **`Vehicle Rental and Fleet Management System`** folder in VS Code.
2. Install/enable the **Live Server** extension.
3. Right-click **`index.html`** and select **Open with Live Server** (all paths are relative, so it works from any server root).

### Demo Credentials
- **Customer 1**: `rahul@example.com` / `User@123`
- **Customer 2**: `priya@example.com` / `User@123`
- **Admin**: `admin@fleetdrive.in` / `Admin@123` (via footer **Staff login →** or `admin/login.html`)

---

## Tech Stack & Data Model

- **Frontend**: HTML5, CSS3 (Design Tokens), Vanilla JavaScript (ES Modules) — no React, no build step.
- **Storage**: Browser `localStorage` (`fd_vehicles`, `fd_users`, `fd_bookings`, `fd_rentals`, `fd_maintenance`, `fd_payments`, `fd_activity`).
- **Libraries**: Local `Chart.js` (`js/vendor/chart.umd.min.js`), Lucide Icons CDN, Google Fonts (`Plus Jakarta Sans` & `Inter`) with system-font fallbacks.

> **Security Note**: Passwords are stored with a client-side SHA-256 hash in `localStorage` for academic demonstration only. A production system would use a backend server with `bcrypt`/`Argon2` hashing and HTTP-only server-side sessions.

---

## Future Scope
- Real backend API using **Node.js + Express** or **Firebase** (Firestore + Auth).
- Live payment gateway integration (**Razorpay** / **Stripe**).
- Mobile OTP login & automated Aadhaar/DL verification API.
- Real-time GPS fleet tracking and automated geofencing alerts.
