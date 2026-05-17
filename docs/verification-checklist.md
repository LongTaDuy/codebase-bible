# Final verification checklist

Run before hackathon submission or demo recording.

## Setup

- [ ] Node.js 22.5+ (`node -v`)
- [ ] `npm install` completes with no errors
- [ ] `cp .env.example .env` (fill only what you need)
- [ ] `.env` is **not** committed

## Services

- [ ] ChromaDB: `docker run --rm -p 8000:8000 -v repo-bible-chroma:/chroma/chroma chromadb/chroma`
- [ ] `npm run dev` — client :5173, API :4177
- [ ] `GET http://localhost:4177/api/health` → `status: ok`, `chroma.ok: true` (when Docker running)

## Smoke tests

| Command | Requires Chroma | Expected |
|---------|-----------------|----------|
| `npm run test:chunk` | No | PASS |
| `npm run test:llm` | No | Demo provider OK |
| `npm run test:index` | Yes | PASS |
| `npm run test:retrieve` | Yes | PASS |
| `npm run test:generate` | Yes | PASS |
| `npm run test:chat` | Yes | PASS |

## UI flows

- [ ] **Load Demo Repo Bible** — workflow animates, guide appears with citations
- [ ] Fetch public GitHub repo — tree + preview load
- [ ] Analyze files — chunk stats appear
- [ ] Index repository — “Indexed repository” badge
- [ ] Generate with LLM — markdown + citations panel
- [ ] Save locally — appears in Saved Bibles sidebar
- [ ] Download Markdown — file downloads
- [ ] Follow-up chat (after index) — answer + citations + retrieved files
- [ ] Citations render in guide and chat

## LLM providers

- [ ] **Demo** (no keys): `LLM_PROVIDER=demo` or empty — grounded demo content
- [ ] **OpenAI**: `LLM_PROVIDER=openai` + `OPENAI_API_KEY` — `llm.active: openai` on health
- [ ] **IBM Bob**: `LLM_PROVIDER=ibm` + URL + KEY — `llm.active: ibm` on health

## Security

- [ ] Secret scan per [security-checklist.md](security-checklist.md)
- [ ] `.env.example` has no real secrets

## Build

- [ ] `npm run build` — client builds without errors
