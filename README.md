# SnapSplit

> Upload a bill → system understands it → track as personal expense OR split with a group.

A simple, consumer-friendly expense tracking and bill splitting SaaS.

## Features

- 📸 **Bill Upload & Understanding** - Upload photo or PDF, OCR extracts total, merchant, date
- 💰 **Personal Expenses** - Timeline view with monthly totals and simple search
- 👥 **Shared Expenses** - Create groups, split bills equally or custom, auto-calculate balances

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, TypeScript, Vite, TailwindCSS, shadcn/ui |
| Backend | Express, TypeScript |
| Database | PostgreSQL, Drizzle ORM |
| OCR | Tesseract.js |
| Auth | JWT |

## Getting Started

### Prerequisites

- Node.js >= 18
- PostgreSQL

### Installation

```bash
# Install dependencies
npm install

# Setup environment
cp backend/.env.example backend/.env
# Edit backend/.env with your database credentials

# Run database migrations
npm run db:migrate --workspace=backend

# Start development servers
npm run dev
```

### Development URLs

- Frontend: http://localhost:5173
- Backend: http://localhost:3000

## Project Structure

```
SnapSplit/
├── frontend/          # React + Vite application
├── backend/           # Express API server
├── shared/            # Shared TypeScript types
└── package.json       # Monorepo root
```

## License

MIT
