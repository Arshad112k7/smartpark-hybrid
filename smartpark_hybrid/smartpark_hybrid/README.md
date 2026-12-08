# SmartPark Hybrid — Render deployment package

This package combines the React/Vite frontend and FastAPI backend into one Docker-based Render web service.

## Expected GitHub layout

Place the contents of this `smartpark_hybrid` folder inside the existing repository's `smartpark_hybrid/` folder:

- `Dockerfile`
- `backend/`
- `frontend/`
- `README.md`

The existing Render service can retain:
- Branch: `main`
- Root Directory: `smartpark_hybrid`
- Dockerfile Path: `./Dockerfile`
- Docker Build Context Directory: `.`

## Render environment

Set `DATABASE_URL` to the **Internal Database URL** from a Render PostgreSQL database. The backend normalizes Render's `postgres://` / `postgresql://` URL to the installed psycopg v3 driver.

No `VITE_API_URL` is needed for this single-service deployment: the frontend calls the API on the same origin.

After deploy:
- App: your existing Render service URL
- Health: `/health`
- API docs: `/docs`

## Important demo limitations

This is a booking-based software demo. The vision endpoint accepts updates from an external vision system; it does not itself detect vehicles from a camera. The Admin routes and booking data are not protected by login in this starter package. Use only test/demo data until authentication and authorization are added.
