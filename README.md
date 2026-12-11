# finnable-admin-fe

Admin portal for Finnable Loans. Next.js 16 + Tailwind 4, same brand tokens as `finnable-loans-frontend`.

## Run

```bash
cp .env.example .env.local   # BACKEND_URL=http://localhost:5001
npm install
npm run dev                  # http://localhost:3001
```

The browser only calls this app's origin; `next.config.ts` rewrites `/api/*` to `BACKEND_URL`,
so the backend's CORS allow-list doesn't need to include the admin origin.

## Pages → endpoints

| Page | Endpoints |
|---|---|
| `/login` | `POST /api/admin/auth`, `GET /api/admin/auth` |
| `/` Dashboard | `GET /api/admin/stats`, `GET /api/admin/analytics?range=` |
| `/applications` | `GET /api/admin/applications`, `GET /api/admin/export-applications` |
| `/applications/[id]` | `GET/PATCH/DELETE /api/admin/applications/:id`, `POST …/reveal-sensitive`, `GET …/download-loan-agreement` |
| `/users` (admin) | `GET /api/admin/users`, `PUT /users/:id/activate|deactivate`, `POST /api/admin/auth/register` |
| `/messages` | `GET /api/admin/messages` |
| `/account` | `DELETE /api/admin/auth/delete` |

The JWT is kept in `localStorage`; any 401 signs the user out. UI actions are gated by role
(admin / reviewer / viewer) to match the backend's `requireAuth` checks.
