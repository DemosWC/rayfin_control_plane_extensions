# Fabric Control Plane

A React SPA deployed as a Rayfin Fabric Data App that calls the Microsoft Fabric REST API to manage workspaces and items (lakehouses, warehouses, notebooks, pipelines, etc.) directly from the browser.

## Architecture

![Architecture Diagram](docs/architecture.excalidraw)

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Browser (SPA)                                 │
│                                                                     │
│  ┌──────────────────┐   ┌──────────────────┐   ┌────────────────┐  │
│  │  React 19 + Vite │   │  MSAL Browser    │   │  Rayfin Auth   │  │
│  │  ControlPlanePage│   │  (fabricToken.ts) │   │  Provider      │  │
│  └────────┬─────────┘   └────────┬─────────┘   └───────┬────────┘  │
│           │                      │                      │           │
└───────────┼──────────────────────┼──────────────────────┼───────────┘
            │                      │                      │
            │                      ▼                      ▼
            │         ┌────────────────────┐   ┌──────────────────────┐
            │         │   Microsoft Entra  │   │   Rayfin Backend     │
            │         │   ID (OAuth2 PKCE) │   │   (Fabric SSO)       │
            │         │                    │   │   - Session mgmt     │
            │         │  Custom App Reg:   │   │   - User identity    │
            │         │  SPA redirect flow │   └──────────────────────┘
            │         └────────┬───────────┘
            │                  │ Access Token
            ▼                  ▼
     ┌─────────────────────────────────┐
     │   Fabric REST API v1            │
     │   api.fabric.microsoft.com      │
     │                                 │
     │   • GET  /workspaces            │
     │   • POST /workspaces/{id}/items │
     │   • Supports 20+ item types     │
     └─────────────────────────────────┘
```

### Dual Auth Flow

This app uses **two independent authentication systems** that serve different purposes:

| System | Purpose | Token Audience | How |
|--------|---------|----------------|-----|
| **Rayfin Fabric SSO** | User identity & session management | Rayfin backend | Automatic via `@microsoft/rayfin-auth-provider-fabric` — no popup, no redirect |
| **MSAL SPA (custom app reg)** | Fabric REST API access tokens | `https://api.fabric.microsoft.com` | OAuth2 Authorization Code + PKCE via `@azure/msal-browser` |

**Why two systems?** The Rayfin client ID is Microsoft-managed and cannot have custom redirect URIs or API permissions added. To call the Fabric REST API with delegated permissions (`Item.ReadWrite.All`, `Workspace.ReadWrite.All`), a separate Entra app registration is required with SPA platform configured.

### Token Acquisition Flow (MSAL)

1. **ssoSilent** — attempt silent SSO using the login hint from the Rayfin session
2. **acquireTokenSilent** — use cached token if available
3. **acquireTokenRedirect** — full-page redirect to Entra (fallback, no popups)

### Key Components

| File | Role |
|------|------|
| `src/services/fabricToken.ts` | MSAL configuration, token acquisition/caching |
| `src/services/fabricApi.ts` | Fabric REST API service (list workspaces, create items) |
| `src/pages/ControlPlanePage.tsx` | Main UI — workspace picker, item type selector, create form |
| `src/hooks/AuthContext.tsx` | React context for Rayfin SSO session |

## Getting started

```bash
# Install dependencies
npm install

# Deploy app to Fabric and start the local dev server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) to view the app.

### Entra App Registration

The app uses a custom SPA app registration (`e1ae5856-1ddb-456f-a172-54c05c572a9b`) with:
- **Sign-in audience:** AzureADMyOrg (single-tenant)
- **Platform:** SPA with redirect URI pointing to the Fabric Apps hosting URL
- **API permissions:** `Item.ReadWrite.All` and `Workspace.ReadWrite.All` (Power BI Service, delegated)
- **Admin consent:** Granted

## Project structure

```text
├── docs/
│   └── architecture.excalidraw  # Architecture diagram (open in Excalidraw)
├── rayfin/
│   ├── rayfin.yml               # Fabric service config (auth, data, hosting)
│   └── data/
│       ├── Todo.ts              # Todo entity (scaffolded starter)
│       └── schema.ts            # Schema export for typed client
├── src/
│   ├── main.tsx                 # Entry point + Rayfin client bootstrap
│   ├── App.tsx                  # Routes → ControlPlanePage
│   ├── main.css                 # Fabric design tokens (CSS custom properties)
│   ├── hooks/
│   │   └── AuthContext.tsx      # React context wrapping Rayfin SSO
│   ├── components/
│   │   └── AuthPage.tsx         # Sign-in UI
│   ├── pages/
│   │   ├── ControlPlanePage.tsx # Main control plane UI
│   │   └── HomePage.tsx         # Original todo page (unused)
│   └── services/
│       ├── fabricToken.ts       # MSAL SPA token acquisition
│       ├── fabricApi.ts         # Fabric REST API calls
│       ├── IAuthService.ts      # Auth service contract
│       ├── MockAuthService.ts   # Local-dev auth impl
│       ├── RayfinAuthService.ts # Production auth impl (Fabric SSO)
│       ├── rayfinClient.ts      # Typed Rayfin client singleton
│       ├── bootstrap.ts         # Env detection, service selection
│       └── todos.ts             # Todo CRUD (starter scaffolding)
└── package.json
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Deploy app to Fabric and start local dev server |
| `npm run build` | Production build |
| `npm run build:fabric` | Build for Fabric deployment (entrypoint for `rayfin up staticapp deploy`) |
| `npm run lint` | Lint with ESLint |
| `npm run test` | Run unit tests with Vitest |
| `npm run rayfin:up` | Deploy app to Fabric (no local dev server) |
| `npm run rayfin:db` | Apply database migrations |

## Tech Stack

- **React 19** + **Vite 7** + **TypeScript 5.8**
- **Tailwind CSS 4** with Fabric design tokens
- **@azure/msal-browser** — OAuth2 PKCE token acquisition
- **@microsoft/rayfin-auth-provider-fabric** — Fabric SSO
- **Fabric REST API v1** — workspace and item management
