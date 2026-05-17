# Repo Bible — Hackathon demo script

Use this script for IBM Bob Hackathon judging. Practice once with **Load Demo Repo Bible** (offline), then optionally run the **live** path if Chroma and network cooperate.

---

## 2-minute pitch (exact lines)

> **Hi — this is Repo Bible.**
>
> **One sentence:** we turn any GitHub repository into a practical, citation-backed developer onboarding guide.
>
> **The problem:** new engineers spend days clicking through unfamiliar repos. Generic chatbots invent file names and APIs that are not in the codebase.
>
> **Our solution:** a full RAG pipeline. We fetch the repo, chunk code with symbol awareness, embed into ChromaDB, retrieve evidence for every question, and only then call an LLM — IBM Bob first, OpenAI as fallback.
>
> **Why IBM Bob:** Bob is meant to be a developer’s AI partner. Repo Bible gives Bob structured, labeled context from the actual repo — paths, functions, routes — with citations like `[1]` and `[2]`. No evidence, no claim.
>
> **What you will see:** seven workflow steps in the UI — fetch, analyze, index, retrieve, generate, save, download — plus follow-up chat that re-retrieves on every message.
>
> **If our live API is down:** click **Load Demo Repo Bible** for the same UX with an offline sample repo and a pre-generated guide. Retrieval and Bob still work when credentials and Chroma are available.
>
> **Thank you — happy to dive into architecture or code.**

---

## 5-minute demo flow

| Time | Action | Say |
|------|--------|-----|
| 0:00 | Open http://localhost:5173 | “This is the Repo Bible home screen — hero, status badges, and the seven-step workflow.” |
| 0:20 | Point at badges | “Green means indexed and Chroma up; provider shows IBM Bob, OpenAI, or demo. Citations only work after index.” |
| 0:40 | **Option A:** Click **Load Demo Repo Bible** | “For judges without Docker, this runs the full UI flow offline — sample repo, chunks, index, and a cited guide in about two seconds.” |
| 0:40 | **Option B:** Paste a small public repo URL → Fetch | “Live path: we pull the tree and important files from GitHub.” |
| 1:30 | Show tree + file preview (Explorer) | “Developers can browse the repo while building context — important files are highlighted.” |
| 1:50 | Analyze files | “Step two chunks the codebase — symbol-aware splits plus sliding windows.” |
| 2:10 | Index repository | “Step three embeds with a deterministic offline model and stores vectors in ChromaDB — no LLM cost yet.” |
| 2:40 | Generate with LLM | “Step four and five: multi-query retrieval, then IBM Bob — or OpenAI — writes a twelve-section Repo Bible. Every section ties to retrieved files.” |
| 3:30 | Scroll guide + open Citations | “Here are inline citations and the diagnostics panel — chunk count, paths, provider, timing.” |
| 3:50 | Save locally / Download | “Step six and seven: persist to SQLite or export Markdown for the team.” |
| 4:10 | Open Follow-up chat | “Chat is not a generic bot — each question triggers a new Chroma retrieval. Ask: *Where should I start reading?*” |
| 4:40 | Show answer + retrieved files | “Answer, citations, and which files were retrieved — all grounded.” |
| 4:55 | Close | “Repo Bible — grounded onboarding with IBM Bob. Questions?” |

---

## Exact lines (live demo — small repo)

**Fetch**

> “I’ll use a small public repo so we stay within GitHub rate limits.”

Paste URL, click fetch. Wait for tree.

**Analyze**

> “Analyze runs our chunker — you can see total chunks, languages, and symbol vs sliding strategy.”

**Index**

> “Index pushes embeddings to Chroma. Without Docker on port 8000, this step fails — that’s why we have the demo button.”

**Generate**

> “Generate runs several retrieval queries — README, routes, tests, risks — then builds one markdown guide. Watch the loading steps: retrieving, grounding, calling the LLM, rendering.”

**Chat**

> “I’ll ask: *Which files control routing?* — notice the app retrieves before it answers.”

---

## Backup plan — IBM Bob API unavailable

### Symptoms

- `GET /api/health` shows `llm.active: demo` or `demoMode: true`
- Yellow banner: “LLM credentials missing” or “Demo mode active”
- Generate still returns content but labeled as demo / grounded on chunks

### What to say (exact)

> “IBM Bob credentials aren’t configured in this environment, so we’re on **grounded demo mode**. The important part for judging is unchanged: **Chroma retrieval still runs**, citations still map to real files, and the guide is built from retrieved chunks — not hallucinated boilerplate. In production we set `LLM_PROVIDER=ibm` with `IBM_BOB_API_URL` and `IBM_BOB_API_KEY`.”

### What to do

1. Click **Load Demo Repo Bible** — guaranteed UI success.
2. If Chroma is running, fetch + index a tiny repo, then generate — demo prose will still cite retrieved paths.
3. Optionally set OpenAI fallback before the demo:

   ```env
   LLM_PROVIDER=openai
   OPENAI_API_KEY=your-key
   ```

   Say: “OpenAI is our documented fallback; IBM Bob remains the primary integration.”

4. Show `server/src/llm/ibmBobProvider.js` and `provider.js` — “Bob is wired; we only need endpoint and key from IBM.”

### What not to do

- Do not claim live Bob responses if health shows demo.
- Do not skip indexing and pretend chat works — chat is blocked until indexed.

---

## Pre-demo checklist (5 minutes before)

- [ ] `npm install` && `npm run dev`
- [ ] Chroma: `docker run --rm -p 8000:8000 -v repo-bible-chroma:/chroma/chroma chromadb/chroma`
- [ ] `curl http://localhost:4177/api/health` → `chroma.ok: true`
- [ ] Browser tab open; **Load Demo Repo Bible** tested once
- [ ] Optional: small repo URL copied (e.g. your hackathon repo)
- [ ] `.env` not shared on screen

---

## Q&A shortcuts

| Question | Answer |
|----------|--------|
| Why local embeddings? | Reliability for hackathon; same vector space at index and query time. |
| How do you prevent hallucinations? | Retrieval-only prompts; “not enough evidence” when chunks are empty. |
| Can it run without Chroma? | UI demo yes; real RAG no. |
| Where is Bob? | `server/src/llm/ibmBobProvider.js`, selected via `LLM_PROVIDER`. |
