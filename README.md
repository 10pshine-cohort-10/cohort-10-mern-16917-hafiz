# Notely: Full-Stack Notes Application

Notely is a secure, responsive notes application built with Node.js, Express, MySQL, React and TypeScript.
Users create an account, then write, organise, search, export and import rich-text notes in a light or dark interface.

## Features

| Area | Details |
|---|---|
| Authentication | Sign up, log in, log out. Passwords are hashed with bcrypt and sessions use JWT. Every note belongs to one user and is never visible to others. |
| Notes | Create, edit and delete notes with a rich-text editor (bold, italic, underline, headings, lists, quotes, code, dividers). Pin notes, choose one of eight colours, see a live word count, save with Ctrl+S. |
| Dashboard | Statistics, server-side search, pinned filter, sorting, grouped pinned notes, JSON export and import. |
| Interface | Light and dark theme that remembers your choice, responsive layout, toast notifications, confirmation dialogs, accessible forms and dialogs. |
| Real time | Optional Socket.IO live updates: a change made in one tab or on one device appears in every other open session of the same account. Connections are authenticated with the JWT. |
| Resilience | Session restore on reload, retry screen when the server is unreachable, automatic logout when a token expires, safe behaviour when browser storage is blocked, warning before leaving with unsaved changes. |
| Backend quality | Layered architecture (routes, controllers, services, repositories), Joi validation, HTML sanitisation, rate limiting, Helmet and CORS. |
| Observability | Pino structured logging for HTTP requests and responses, errors and user activity (sign up, log in, failed login, log out, note changes, imports). Credentials are redacted. A global error-handling middleware logs every exception. |
| Testing and quality | Mocha, Chai, Sinon and Supertest on the backend; Jest and React Testing Library on the frontend; SonarQube analysis; TypeScript in strict mode. |

## Requirements coverage

| Requirement | Where it is implemented |
|---|---|
| User authentication and authorization (sign up, log in, log out, notes per user) | `backend/src/services/authService.ts`, `middlewares/authenticate.ts`, every note query is filtered by `user_id` |
| Create, edit and delete notes with rich text | `frontend/src/pages/NoteEditor.tsx` (TipTap), `backend/src/services/noteService.ts` |
| Logging with Pino (events, errors, HTTP request and response, user activity) | `backend/src/config/logger.ts`, `pino-http` in `app.ts`, activity logs in the services |
| MySQL database schema | `database/schema.sql`, Sequelize models in `backend/src/models` |
| Global exception handling middleware, errors logged with Pino | `backend/src/middlewares/errorHandler.ts`, `notFound.ts`, `utils/AppError.ts` |
| Unit tests: Mocha and Chai (backend), Jest (frontend); controllers, services and data access layers | `backend/tests` (controllers, services, repositories, routes, validators, realtime), `frontend/tests` |
| SonarQube integration | `docker-compose.yml`, `sonar-project.properties`, `scripts/sonar-analysis.sh` |
| React frontend with dashboard and user profile | `frontend/src/pages` |
| Git workflow with branches and pull requests | One feature branch and pull request per delivery, Conventional Commits |
| Node.js CRUD APIs | `backend/src/routes`, `controllers` |
| Optional: Socket.IO real-time updates | `backend/src/realtime/socket.ts`, `frontend/src/services/realtime.ts` |
| Optional: export and import | `GET /api/notes/export`, `POST /api/notes/import`, dashboard buttons |
| Optional: search and filter | `GET /api/notes?search=&pinned=`, dashboard search, pinned filter and sorting |
| Screens: sign up and log in, dashboard, note editor, user profile | `Signup.tsx`, `Login.tsx`, `Dashboard.tsx`, `NoteEditor.tsx`, `Profile.tsx` |

## Tech stack

Node.js 20, Express 5, Sequelize, MySQL 8, Pino, Joi, JSON Web Tokens, bcryptjs, Socket.IO, React 19, Vite, React Router, TipTap, Axios, Mocha, Chai, Jest.

## Project structure

```
backend/
  src/
    config/          environment, logger (Pino), database (Sequelize)
    controllers/     HTTP layer
    services/        business logic
    repositories/    data access layer
    models/          Sequelize models (User, Note)
    realtime/        Socket.IO server (authenticated, one room per user)
    routes/          route definitions
    middlewares/     authentication, validation, rate limiting, error handling
    validators/      Joi schemas
    utils/           AppError, sanitisers, shared error helper
  tests/             Mocha and Chai tests
  requests.http      ready-made API requests for the VS Code REST Client
frontend/
  src/
    components/      navbar, note card, rich-text editor, dialogs, route guards, form field
    context/         authentication, theme and toast providers
    hooks/           useDebounce
    pages/           login, signup, dashboard, note editor, profile
    services/        Axios client, API calls, token storage, realtime client
    utils/           formatting and note helpers
  tests/             Jest and React Testing Library tests
database/            SQL schema
scripts/             SonarQube analysis script
```

## Getting started

### Prerequisites

Node.js 20 or newer, MySQL 8 and Git. Docker is only needed for SonarQube.

### 1. Database

```sql
CREATE DATABASE IF NOT EXISTS notes_app;
```

The tables are created automatically the first time the backend starts.

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env     # set DB_PASSWORD and a long random JWT_SECRET
npm run dev              # http://localhost:5000
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev              # http://localhost:5173
```

The development server proxies `/api` to the backend. If your backend runs on another port, change the proxy target in `frontend/vite.config.ts`.

## Scripts

| Folder | Command | Purpose |
|---|---|---|
| backend | `npm run dev` | Start the API with automatic reload |
| backend | `npm test` | Run the Mocha test suite |
| backend | `npm run coverage` | Run tests with coverage (lcov) |
| backend | `npm run typecheck` | Type-check without emitting files |
| backend | `npm run build` | Compile to `dist/` |
| frontend | `npm run dev` | Start the Vite development server |
| frontend | `npm test` | Run the Jest test suite |
| frontend | `npm run coverage` | Run tests with coverage (lcov) |
| frontend | `npm run typecheck` | Type-check the application |
| frontend | `npm run build` | Type-check and create a production build |

## REST API

Every `/api/notes` route requires the header `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/signup` | Register a user |
| POST | `/api/auth/login` | Log in and receive a JWT |
| GET | `/api/auth/me` | Current user |
| POST | `/api/auth/logout` | Record the logout activity (the client then discards its token) |
| GET | `/api/notes?search=&pinned=` | List the user's notes, pinned first |
| GET | `/api/notes/:id` | Get one note |
| POST | `/api/notes` | Create a note |
| PUT | `/api/notes/:id` | Update title, content, colour or pin state |
| DELETE | `/api/notes/:id` | Delete a note |
| GET | `/api/notes/export` | Export all notes as JSON |
| POST | `/api/notes/import` | Import up to 500 notes |

### Real-time events (Socket.IO)

Connect to the same origin with `auth: { token }`. The server rejects connections without a valid JWT and delivers events only to the owner of the notes.

| Event | Payload | Sent when |
|---|---|---|
| `notes:changed` | `{ type: 'created' \| 'updated' \| 'deleted' \| 'imported', noteId?: number }` | The user's notes change in any session |

Errors always have the shape `{ "success": false, "message": "...", "details": [...] }`.
Note titles are plain text and may not contain the characters `<` or `>`. Note bodies are sanitised HTML.

## Database schema

The full DDL is in [`database/schema.sql`](database/schema.sql). The backend also creates the tables automatically on first start.

```mermaid
erDiagram
    USERS ||--o{ NOTES : owns
    USERS {
        int id PK
        varchar name
        varchar email UK
        varchar password "bcrypt hash"
        datetime created_at
        datetime updated_at
    }
    NOTES {
        int id PK
        int user_id FK "ON DELETE CASCADE"
        varchar title
        longtext content "sanitised HTML"
        varchar color
        boolean is_pinned
        datetime created_at
        datetime updated_at
    }
```

Deleting a user removes all of their notes. Emails are unique and stored in lower case.

## Testing

```bash
(cd backend && npm test)     # 86 tests
(cd frontend && npm test)    # 113 tests
```

Backend tests cover controllers, services, repositories (data access layer), validators, sanitisers, routes, error handling and the Socket.IO server. Frontend tests cover the authentication context, route guards, forms, dashboard, editor, profile, dialogs, services and helpers.

## Code quality with SonarQube

1. Start SonarQube: `docker compose up -d`, then open http://localhost:9000 (first login `admin` / `admin`, you are asked to change the password).
2. Create a project named `notely-notes-app` and generate a token under My Account, Security.
3. From the repository root run:

```bash
SONAR_TOKEN=<your-token> bash scripts/sonar-analysis.sh
```

The script runs both test suites with coverage and uploads the results. The rules live in `sonar-project.properties`.

## Security notes

- Passwords are hashed with bcrypt and limited to 72 bytes, which is bcrypt's real limit.
- `JWT_SECRET` is mandatory outside the test environment.
- Every note query is scoped to the authenticated user.
- Rich-text bodies are sanitised on the server with a tag whitelist. Titles reject markup.
- Authorization and cookie headers and password fields are redacted from logs, and malformed request bodies are never logged.
- Authentication endpoints are rate limited, and real-time connections require a valid JWT.
- The SonarQube port is bound to localhost only.

## Git workflow

Work is delivered in small feature branches and pull requests with Conventional Commit messages (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
