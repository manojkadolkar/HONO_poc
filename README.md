# FlowArch Hono Backend

Production-ready Hono backend with cookie-based authentication and Hono RPC.

## Features

- **Zod-first schemas** - All request/response types inferred from Zod schemas
- **Cookie + Header authentication** - Supports both HTTP-only cookies and Bearer token auth
- **Hono RPC** - Type-safe client generation for frontend consumption
- **Drizzle ORM** - Type-safe PostgreSQL database access
- **JWT with Jose** - Secure token generation and validation

## Project Structure

```
src/
├── index.ts              # Server entry point
├── app.ts                # Hono app with all routes
├── client.ts             # Hono RPC client export
├── routes/
│   ├── auth/             # Auth routes (signin, signup, validate, logout)
│   ├── organizations/    # Organization CRUD routes
│   └── workspaces/       # Workspace CRUD routes
├── middleware/
│   └── auth.ts           # Cookie + Header auth middleware
├── schemas/              # Zod schemas (no manual types!)
│   ├── auth.schema.ts
│   ├── org.schema.ts
│   └── workspace.schema.ts
├── db/
│   ├── schema/           # Drizzle database schemas
│   └── index.ts          # Database connection
└── lib/
    ├── auth.ts           # Password hash, JWT utilities
    └── cookies.ts        # Cookie handling utilities
```

## Setup

1. **Clone and install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment**
   ```bash
   cp .env.example .env
   # Edit .env with your database credentials
   ```

3. **Run database migrations** (if using existing database)
   ```bash
   npm run db:push
   ```

4. **Start development server**
   ```bash
   npm run dev
   ```

Server runs on `http://localhost:3001`

## API Endpoints

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/signup` | Create new user account |
| POST | `/api/auth/signin` | Sign in and receive JWT |
| GET | `/api/auth/validate` | Check if current token is valid |
| GET | `/api/auth/validate/me` | Get current user (requires auth) |
| POST | `/api/auth/logout` | Clear auth cookie |

### Organizations

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/organizations` | List user's organizations |
| POST | `/api/organizations` | Create organization |
| GET | `/api/organizations/:orgId` | Get organization |
| PATCH | `/api/organizations/:orgId` | Update organization |
| DELETE | `/api/organizations/:orgId` | Delete organization |
| GET | `/api/organizations/:orgId/members` | List members |
| POST | `/api/organizations/:orgId/members` | Add member |

### Workspaces

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/workspaces` | List user's workspaces |
| GET | `/api/workspaces/org/:orgId` | List org workspaces |
| POST | `/api/workspaces/org/:orgId` | Create workspace |
| GET | `/api/workspaces/:workspaceId` | Get workspace |
| PATCH | `/api/workspaces/:workspaceId` | Update workspace |
| DELETE | `/api/workspaces/:workspaceId` | Delete workspace |
| GET | `/api/workspaces/:workspaceId/members` | List members |
| POST | `/api/workspaces/:workspaceId/members` | Add member |

## Authentication

The server supports **both** cookie and header-based authentication:

### Cookie Authentication (Recommended for browsers)
The signin/signup endpoints automatically set an HTTP-only cookie. Subsequent requests will be authenticated via this cookie.

### Header Authentication (For API clients)
Include the JWT token in the Authorization header:
```
Authorization: Bearer <token>
```

### Middleware Priority
1. Cookie is checked first
2. Falls back to Authorization header if no cookie

## Using the Type-Safe Client (Hono RPC)

```typescript
import { createClient } from "flowarch-hono-backend/client";

const client = createClient("http://localhost:3001/api");

// Sign in
const response = await client.auth.signin.$post({
  json: { email: "user@example.com", password: "password123" }
});

if (response.ok) {
  const data = await response.json();
  console.log("Token:", data.token);
  console.log("User:", data.user);
}

// List organizations (with cookie auth)
const orgsResponse = await client.organizations.$get();
const orgs = await orgsResponse.json();
```

## Cookie Configuration

| Option | Value |
|--------|-------|
| httpOnly | true |
| secure | true (production) |
| sameSite | lax |
| path | / |
| maxAge | 7 days |

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| PORT | Server port | 3001 |
| NODE_ENV | Environment | development |
| DATABASE_URL | PostgreSQL connection string | required |
| JWT_SECRET | Secret for JWT signing | (fallback provided) |
| CORS_ORIGINS | Allowed CORS origins (comma-separated) | localhost:3000,5173 |

## Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Build for production |
| `npm start` | Run production build |
| `npm run db:generate` | Generate Drizzle migrations |
| `npm run db:migrate` | Run migrations |
| `npm run db:push` | Push schema to database |
| `npm run db:studio` | Open Drizzle Studio |
