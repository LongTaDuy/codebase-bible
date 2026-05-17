# Repo Bible

**Paste a GitHub repository URL → get a commit-ready `docs.md` and a grounded chatbot.**

Repo Bible is built for the **IBM Bob Hackathon**. It fetches a public GitHub repo, reads important source files, and generates a **file-by-file documentation** markdown file. A follow-up chat answers questions using that documentation plus the same file context.

---

## What it does

1. **Generate Repo Docs** — one API call fetches the repo and writes structured markdown (overview, tech stack, tree walkthrough, setup, reading order).
2. **Chat** — ask questions about the repo; answers cite real paths from your generated docs and fetched files.

**LLM providers:** IBM Bob (primary) → OpenAI (fallback) → grounded **demo mode** (no API keys required).

---

## Quick start

### Requirements

- **Node.js 22.5+**
- **GitHub token** (recommended): set `GITHUB_TOKEN` in `.env` to avoid rate limits

### Install & run

```bash
cp .env.example .env
npm install
npm run dev
```

| Service | URL |
|---------|-----|
| Web UI | http://localhost:5173 |
| API | http://localhost:4177 |

Click **Load Demo Repo** for an offline showcase, or paste any public `https://github.com/owner/repo` URL and click **Generate Repo Docs**.

---

## Environment

```env
PORT=4177
CLIENT_ORIGIN=http://localhost:5173
LLM_PROVIDER=demo          # demo | ibm | openai

# Optional — IBM Bob
IBM_BOB_API_URL=
IBM_BOB_API_KEY=
IBM_BOB_MODEL=

# Optional — OpenAI fallback
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini

# Recommended for GitHub fetch
GITHUB_TOKEN=
```

---

## API (MVP)

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/health` | API + LLM provider status |
| `POST` | `/api/docs/generate` | `{ "repoUrl": "https://github.com/owner/repo" }` → `docsMarkdown`, `treeText`, `citations`, `importantFiles` |
| `POST` | `/api/chat` | `{ "repoUrl", "question", "repoContext", "chatHistory" }` → grounded answer |
| `GET` | `/api/llm/status` | Provider configuration |

### Example: generate docs

```bash
curl -X POST http://localhost:4177/api/docs/generate \
  -H "Content-Type: application/json" \
  -d '{"repoUrl":"https://github.com/octocat/Hello-World"}'
```

---

## Project structure

```
repo_bible/
├── client/                 # React + Vite UI
│   └── src/
│       ├── pages/HomePage.jsx
│       ├── components/     # DocsOutput, ChatPanel, TreePreview
│       └── hooks/
├── server/
│   └── src/
│       ├── routes/         # health, docs, chat, llm
│       ├── services/       # generateRepoDocs, chat, github
│       ├── docs/           # prompts + demo doc builder
│       ├── llm/            # IBM Bob, OpenAI, demo providers
│       └── rag/            # chunking/retrieval (optional chat enhancement)
├── shared/constants.js
└── docs/                   # hackathon checklists (developer reference)
```

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start client + server |
| `npm run build` | Production client build |
| `npm start` | API only |
| `npm run test:docs` | Docs generation smoke test |
| `npm run test:chat` | Chat smoke test |
| `npm run test:e2e` | Health + docs + chat (server must be running) |
| `npm run test:chunk` | Chunker unit smoke |
| `npm run test:chroma` | ChromaDB smoke (optional; not required for MVP UI) |

---

## Architecture

```
GitHub URL
    → fetch tree + file contents (github service)
    → build tree-ordered walkthrough plan
    → LLM (or demo builder) → single docs.md
    → UI preview / download

Chat question + repoContext (from generate response)
    → optional Chroma retrieval if repo was indexed
    → else docsMarkdown + importantFiles
    → LLM answer with citations
```

ChromaDB indexing is **not** required for the main UI flow. RAG modules remain in the codebase for optional chat enrichment and developer smoke tests.

---

## Security

- **Never commit `.env`** — it holds your real API keys. Use [`.env.example`](.env.example) as a template with empty placeholders.
- Add **GitHub**, **OpenAI**, and **IBM Bob** keys **locally only** on each machine (`cp .env.example .env`, then edit `.env`).
- Do **not** commit `server/generated-docs/` or docs generated from **private** repositories.
- If a key is leaked (commit, screenshot, or chat), **rotate it immediately** at the provider and review [docs/security-checklist.md](docs/security-checklist.md).

---

## License

Hackathon / MIT — see repository for details.
