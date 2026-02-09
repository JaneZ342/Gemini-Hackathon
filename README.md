# Reddit Insights Hackathon App

Interactive B2B Reddit insights dashboard with a RAG backend and a filter-driven frontend. Designed to be hackathon-friendly with RSS-only ingestion and a guaranteed demo mode.

## Monorepo Structure

- `backend/` FastAPI service (Render)
- `frontend/` Next.js App Router UI (Vercel)

## Local Development

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

## Environment Variables

Copy `.env.example` and add your keys:

- `backend/.env.example`
- `frontend/.env.example`

## Deployment

### Render (Backend)

1. Create a new Web Service.
2. Root directory: `backend`
3. Build command: `pip install -r requirements.txt`
4. Start command: `uvicorn app.main:app --host 0.0.0.0 --port 8000`
5. Add env vars from `backend/.env.example`.

### Vercel (Frontend)

1. Import the repo.
2. Root directory: `frontend`
3. Framework: Next.js
4. Add `NEXT_PUBLIC_API_BASE_URL` pointing to the Render URL.

## Demo Mode

The UI includes a **Try Demo** button which calls `GET /api/demo`. The backend ships with a cached demo response at `backend/data/demo/demo_response.json` so the demo works even without RSS or LLM access.
