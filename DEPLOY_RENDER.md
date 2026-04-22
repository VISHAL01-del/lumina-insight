# Render Deployment

This repo is prepared to run the backend stack as a single Docker-based Render web service:

- Express API on the public `PORT`
- FastAPI analysis engine on internal `127.0.0.1:8000`
- Streamlit dashboard on internal `127.0.0.1:8503`, proxied publicly at `/dashboard`

## 1. Create the backend service

In Render:

1. Create a new Blueprint or Web Service from this repository.
2. If you use a Blueprint, point Render to the root `render.yaml`.
3. Set `MONGO_URI` before the first production deploy.

The service health check is:

- `/api/health`

After deploy, your backend base URL will look like:

- `https://lumina-insight-api.onrender.com`

The Streamlit dashboard will be reachable at:

- `https://lumina-insight-api.onrender.com/dashboard`

## 2. Update the Vercel frontend

In the Vercel project for the client app, set:

- `VITE_API_BASE_URL=https://YOUR-RENDER-BACKEND`
- `VITE_STREAMLIT_URL=https://YOUR-RENDER-BACKEND/dashboard`

Then redeploy the Vercel project.

## 3. Recommended server env vars

- `MONGO_URI`
- `JWT_SECRET`
- `CORS_ALLOWED_ORIGINS=https://lumina-insight.vercel.app`

## Notes

- The backend keeps dashboard session files on the service filesystem. On free/ephemeral instances, those files are temporary and are recreated as uploads happen.
- The Streamlit dashboard is proxied through Express, so users only need the backend URL.
