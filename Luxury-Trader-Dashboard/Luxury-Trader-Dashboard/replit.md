# ॐ श्री श्याम देवाय नमः Trader

## Overview

A private trading dashboard application with role-based access control for admins and clients. The platform enables admins to manage client accounts, track capital and profit transactions, and process withdrawal requests. Clients can view their portfolio stats, transaction history, and request withdrawals. All monetary values are displayed in INR (₹).

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript
- **Routing**: Wouter (lightweight client-side routing)
- **State Management**: TanStack React Query for server state caching and synchronization
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with custom design tokens (deep charcoal & gold color palette)
- **Animations**: Framer Motion for page transitions and micro-interactions
- **Forms**: React Hook Form with Zod validation

### Backend Architecture
- **Runtime**: Node.js with Express 5
- **Language**: TypeScript with ES modules
- **API Design**: RESTful endpoints under `/api` prefix
- **Authentication**: Passport.js with local strategy, session-based auth using express-session
- **Password Security**: scrypt hashing with timing-safe comparison

### Data Storage
- **Database**: PostgreSQL
- **ORM**: Drizzle ORM with drizzle-zod for schema validation
- **Session Store**: connect-pg-simple for PostgreSQL-backed sessions
- **Schema Location**: `shared/schema.ts` contains all table definitions

### Key Database Tables
- `users`: Stores admin and client accounts with role enum
- `transactions`: Records capital and profit entries per user
- `withdrawals`: Tracks withdrawal requests with status workflow (pending/approved/rejected)

### Build System
- **Dev Server**: Vite for frontend with HMR, tsx for backend
- **Production Build**: esbuild bundles server, Vite builds client to `dist/public`
- **Path Aliases**: `@/` maps to client source, `@shared/` maps to shared code

### Project Structure
```
client/           # React frontend application
  src/
    components/   # Reusable UI components
    pages/        # Route-level page components
    hooks/        # Custom React hooks (auth, data fetching)
    lib/          # Utilities and query client setup
server/           # Express backend
  routes.ts       # API route definitions
  storage.ts      # Database access layer
  db.ts           # Database connection
shared/           # Code shared between frontend and backend
  schema.ts       # Drizzle database schema
  routes.ts       # API route type definitions
```

## External Dependencies

### Database
- **PostgreSQL**: Primary data store, connection via `DATABASE_URL` environment variable
- **Drizzle Kit**: Database migrations with `db:push` command

### Authentication
- **express-session**: Session management with 30-day cookie expiration
- **passport-local**: Username/password authentication strategy

### Frontend Libraries
- **Radix UI**: Accessible component primitives (dialogs, dropdowns, forms, etc.)
- **Recharts**: Data visualization for capital and profit history
- **date-fns**: Date formatting utilities

### Development Tools
- **Replit Plugins**: Runtime error overlay, cartographer, and dev banner for Replit environment