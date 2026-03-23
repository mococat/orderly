# Orderly - CLAUDE.md

## Project Overview

**Orderly** is a personal task management tool for a manager/team leader. It enables "brain-dead" prioritized task execution with AI parallel execution support, Google Calendar integration, and time tracking/analysis.

## Tech Stack

- **Frontend:** React + TypeScript + Vite (port 5173)
- **Backend:** Go + Gin + GORM (port 8081)
- **DB:** SQLite (file-based, `orderly.db`)

## Project Structure

```
orderly/
├── backend/          # Go API server
│   ├── main.go
│   ├── go.mod
│   ├── handlers/     # Gin route handlers
│   ├── models/       # GORM models
│   ├── services/     # Business logic (scoring, scheduling)
│   ├── database/     # DB connection & migration
│   └── routes/       # Router setup
├── frontend/         # React app
│   ├── src/
│   │   ├── components/   # React components
│   │   ├── pages/        # Page-level components
│   │   ├── api/          # API client
│   │   ├── types/        # TypeScript types
│   │   └── hooks/        # Custom hooks
│   ├── package.json
│   └── vite.config.ts
├── REQUIREMENTS.md   # Full requirements document
└── CLAUDE.md         # This file
```

## Development Commands

### Backend
```bash
cd backend && go run main.go        # Start API server on :8081
cd backend && go test ./...          # Run all tests
```

### Frontend
```bash
cd frontend && npm run dev           # Start Vite dev server
cd frontend && npm run build         # Production build
cd frontend && npm run lint          # Lint
cd frontend && npm test              # Run all tests (vitest)
cd frontend && npm run test:watch    # Run tests in watch mode
```

## API Base URL

- Backend: `http://localhost:8081/api`
- Frontend: `http://localhost:5173`

## Key Design Decisions

- No authentication (single user tool)
- SQLite for zero-config database
- Priority score auto-calculated on task create/update
- Google Calendar events shown as read-only blocks in timeline
- Parallel execution lanes: "Self" lane and "AI" lane in daily view

## Development Phases

See REQUIREMENTS.md Section 9 for full phase breakdown.
Current focus: Phase 1 (Task CRUD + List view)

## Agent Team Workflow

When developing with parallel agents:
1. API contract (request/response types) must be defined first
2. Backend agent and Frontend agent can then work in parallel
3. Both agents should reference REQUIREMENTS.md for specifications
