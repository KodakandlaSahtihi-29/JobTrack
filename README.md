# JobTrack

JobTrack is a full-stack **Job Application Tracking System** built for a software developer internship assessment. It helps candidates log, organize, filter, and visualize their job and internship applications in one clean, responsive dashboard backed by MongoDB Atlas.

## Features

- **Modern Dashboard UI**: Clean, responsive layout built with React, Vite, and custom CSS for desktop, tablet, and mobile screens.
- **Pipeline Statistics**: Real-time counts for total applications, applied, interviews, offers, and rejections, plus interview/offer rates calculated server-side via MongoDB aggregation.
- **Status Distribution Chart**: Interactive SVG donut chart and breakdown bars. Click any status segment or card to filter applications immediately.
- **Full CRUD Workflow**: Add, view full details, edit, and delete applications with confirmation dialogs and toast notifications.
- **Search, Filter & Sort**: Debounced search across company name and role title (regex-escaped on the backend), status filter tabs, and sorting (newest, oldest, company A–Z, status, recently updated).
- **Resilient UX States**: Loading skeletons, distinct empty states (no records yet vs. no matching filters), inline client + server validation, and API error recovery with retry.
- **REST API & Health Monitoring**: Modular Express 5 API with Mongoose schema validation, centralized error handling, lightweight security headers, and a live `/api/health` endpoint reporting database connectivity.
- **Zero Fake Data by Default**: The dashboard displays real records from MongoDB Atlas. Optional sample data is available solely through an explicit seed script.

## Tech Stack

| Layer    | Technology                                  |
| -------- | ------------------------------------------- |
| Frontend | React 19, Vite 6, JavaScript, Lucide Icons, Modern CSS |
| Backend  | Node.js (ESM), Express 5, CORS, dotenv      |
| Database | MongoDB Atlas, Mongoose 9                   |
| Testing  | Node.js built-in test runner (`node:test`)  |

## Project Structure

```text
JobTrack/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment loader & MongoDB connection helpers
│   │   ├── controllers/     # Application CRUD & stats aggregation logic
│   │   ├── middleware/      # 404 & centralized error handler
│   │   ├── models/          # Mongoose Application schema with timestamps
│   │   ├── routes/          # Health and application Express routers
│   │   ├── scripts/         # Explicit database seed script
│   │   ├── utils/           # Validation, sanitization, AppError
│   │   ├── app.js           # Express app factory (testable)
│   │   └── server.js        # Server entrypoint with graceful shutdown
│   ├── tests/               # Unit validation & HTTP API integration tests
│   ├── .env                 # Local secrets (gitignored — do not commit)
│   ├── .env.example         # Placeholder environment configuration
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/      # Header, StatsCards, StatusChart, Toolbar, List, Modals, Toasts
│   │   ├── constants/       # Status metadata & sort options
│   │   ├── services/        # Fetch API wrapper with normalized errors
│   │   ├── styles/          # Responsive CSS design system
│   │   ├── utils/           # Date formatters, URL helpers, form validation
│   │   ├── App.jsx          # Main dashboard container
│   │   └── main.jsx
│   ├── .env.example         # Optional frontend env overrides
│   ├── index.html
│   ├── vite.config.js       # Vite config with /api dev proxy
│   └── package.json
├── docs/
│   └── AI_DEV_LOG.md        # Log of four Code0 review activities and independent verification
├── .env.example
├── .gitignore
└── README.md
```

## Setup & Installation

### Prerequisites

- Node.js `>= 20.0.0` (tested on `v24.14.1`)
- npm `>= 10`
- A MongoDB Atlas cluster (or local MongoDB instance)

### 1. Configure Environment Variables

Copy the example values into `backend/.env` if you do not already have one:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/jobtrack?retryWrites=true&w=majority
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
```

> **Note:** Both `MONGODB_URI` and `MONGO_URI` are supported by `backend/src/config/env.js`. Never commit `.env` files to Git.

Optional `frontend/.env` overrides (defaults work out of the box in local dev via Vite's `/api` proxy):

```env
VITE_API_BASE_URL=
VITE_DEV_PROXY_TARGET=http://localhost:5000
```

### 2. Install Dependencies

Install backend and frontend packages in separate terminals (or sequentially):

```bash
cd backend
npm install

cd ../frontend
npm install
```

### 3. Run the Application

**Backend** (from `backend/`):

```bash
npm run dev     # watches for file changes using node --watch
# or
npm start       # standard production-style start
```

The API listens on `http://localhost:5000` by default.

**Frontend** (from `frontend/`):

```bash
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api` requests to `http://localhost:5000`.

### 4. Optional: Seed Sample Data

Sample records are **never** inserted automatically. To populate your database with 10 realistic internship/job applications for demoing:

```bash
cd backend
npm run seed
```

If records already exist, the script skips insertion to avoid duplicates. To replace existing records with the sample dataset, pass `--reset`:

```bash
cd backend
npm run seed -- --reset
```

## API Endpoints

Base URL: `http://localhost:5000`

| Method | Endpoint                  | Description                                              |
| ------ | ------------------------- | -------------------------------------------------------- |
| `GET`  | `/api/health`             | Returns API uptime and MongoDB connection state (`200` / `503`) |
| `GET`  | `/api/applications`       | List applications. Supports `?search=`, `?status=`, `?sort=`, `?page=`, `?limit=` |
| `GET`  | `/api/applications/stats` | Aggregated counts, interview/offer rates, and distribution |
| `GET`  | `/api/applications/:id`   | Fetch a single application by MongoDB ObjectId           |
| `POST` | `/api/applications`       | Create a new application with validation                 |
| `PUT`  | `/api/applications/:id`   | Update an existing application (partial or full body)    |
| `PATCH`| `/api/applications/:id`   | Partially update an existing application                 |
| `DELETE`| `/api/applications/:id`  | Delete an application by ID                              |

### Query Parameters for `GET /api/applications`

- `search`: Case-insensitive substring match on `company` or `role` (special regex characters are safely escaped).
- `status`: `All` (default), `Applied`, `Interview`, `Offer`, or `Rejected`.
- `sort`: `newest` (default), `oldest`, `company`, `status`, or `updated`.
- `page`: Page number, default `1` (positive integer).
- `limit`: Records per page, default `50`, maximum `100` (positive integer; values above `100` are clamped to `100`).

Responses from `GET /api/applications` include pagination metadata in `meta` (`total`, `page`, `limit`, `totalPages`, and applied `filters`).

### Application Schema

| Field             | Type     | Required | Rules                                                  |
| ----------------- | -------- | -------- | ------------------------------------------------------ |
| `company`         | `String` | Yes      | Trimmed, max 120 characters                            |
| `role`            | `String` | Yes      | Trimmed, max 120 characters                            |
| `status`          | `String` | No       | One of `Applied`, `Interview`, `Offer`, `Rejected` (default: `Applied`) |
| `applicationDate` | `Date`   | Yes      | Valid date, max 1 year in the future (default: today)  |
| `jobUrl`          | `String` | No       | Optional, must use `http://` or `https://`, max 500 chars |
| `notes`           | `String` | No       | Optional, trimmed, max 2000 characters                 |
| `createdAt`       | `Date`   | Auto     | Managed by Mongoose `timestamps: true`                 |
| `updatedAt`       | `Date`   | Auto     | Managed by Mongoose `timestamps: true`                 |

## Screenshots

### Dashboard overview
![JobTrack dashboard overview](docs/screenshots/dashboard.jpeg)
*Main dashboard showing live API/database status, summary statistics cards, applications list, and status distribution chart.*

### Application list and filtering
![JobTrack application list and filtering](docs/screenshots/applications-list.jpeg)
*Responsive applications view with search, status filter pills, sorting, and quick view/edit/delete actions.*

### Add/edit application form
![JobTrack add/edit application form](docs/screenshots/application-form.jpeg)
*Modal form for creating or updating an application with inline validation, date picker, job URL, and notes.*

### Application status statistics
![JobTrack application status statistics](docs/screenshots/statistics.jpeg)
*Interactive SVG donut chart and breakdown bars displaying application counts and percentages by status.*

## Testing & Build

### Backend Tests

Uses Node's built-in test runner (`node:test`) with zero extra test dependencies. Validation tests run against the real Mongoose schema, and API tests run against an ephemeral HTTP server with an in-memory model double so your Atlas database is never mutated during automated tests.

```bash
cd backend
npm test
```

### Frontend Tests

Uses Node's built-in test runner (`node:test`) to verify pagination query construction, safe API error/JSON parsing, and `ApplicationList` empty-state rendering.

```bash
cd frontend
npm test
```

### Frontend Production Build

```bash
cd frontend
npm run build
npm run preview   # preview the built bundle locally
```

## Security Notes

- `.env` and `.env.*` (except `.env.example`) are ignored by Git.
- Only `http://` and `https://` URLs are accepted for job postings.
- Search inputs are escaped before building regular expressions.
- Strict ObjectId validation prevents unnecessary cast errors.
- Error responses omit internal stack traces and never leak connection strings.
