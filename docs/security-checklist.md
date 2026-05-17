# Security checklist — Repo Bible

Complete this **before every public push** to GitHub.

---

## Hard rules

- [ ] **No hardcoded secrets** in `client/`, `server/src/`, `docs/`, or `README.md`
- [ ] **`.env` is never committed** — only `.env.example` (empty key placeholders)
- [ ] **API keys are provided locally** via `.env` on each machine
- [ ] **Do not commit generated docs** from private or customer repos (`generated-docs/`, `server/generated-docs/`)
- [ ] **Rotate immediately** any key that was pasted into chat, screenshots, or git history

---

## Environment files

| Check | Action |
|-------|--------|
| `.env` in `.gitignore` | Confirm root `.gitignore` lists `.env` and `.env.*` with `!.env.example` |
| `.env.example` safe | Keys must be empty: `OPENAI_API_KEY=`, `GITHUB_TOKEN=`, `IBM_BOB_API_KEY=` |
| Local `.env` only | Run `git check-ignore -v .env` after `git init` — should show as ignored |
| Never stage `.env` | Run `git status` — `.env` must **not** appear as staged or tracked |

---

## Secret scan (re-run from repo root)

Exclude dependencies and build artifacts:

```bash
# PowerShell — search application source only
rg "sk-proj-|sk-[a-zA-Z0-9]{20,}" --glob "!node_modules/**" --glob "!client/dist/**" --glob "!.env"
rg "ghp_[a-zA-Z0-9]{20,}|github_pat_" --glob "!node_modules/**" --glob "!.env"
rg "OPENAI_API_KEY\s*=\s*\S+|GITHUB_TOKEN\s*=\s*\S+|IBM_BOB_API_KEY\s*=\s*\S+" --glob "!node_modules/**" --glob "!.env" --glob "!.env.example"
```

**Expected:** no matches outside `.env` on your machine.

Also verify:

```bash
git ls-files .env
git ls-files "**/*.sqlite" "**/generated-docs/**"
```

Both should return **nothing**.

---

## Files that must stay untracked

| Path | Why |
|------|-----|
| `.env` | OpenAI, GitHub, IBM Bob credentials |
| `server/data/`, `*.sqlite`, `*.db` | Saved bible / local DB content |
| `generated-docs/`, `server/generated-docs/` | Output from real repos (may be private) |
| `logs/`, `*.log` | May contain API errors with headers/tokens |
| `node_modules/`, `dist/`, `client/dist/` | Dependencies and build output |
| Screenshots / terminal captures | Often show `.env` or tokens |

---

## Optional credentials

| Variable | Required? | Purpose |
|----------|-----------|---------|
| `GITHUB_TOKEN` | No | Higher GitHub API rate limits |
| `OPENAI_API_KEY` | No | OpenAI when `LLM_PROVIDER=openai` |
| `IBM_BOB_API_KEY` + `IBM_BOB_API_URL` | No | IBM Bob when `LLM_PROVIDER=ibm` |

The app runs in **demo mode** without any LLM keys.

---

## If a secret was committed

1. **Rotate the credential** at the provider (OpenAI, GitHub, IBM) — old key is compromised.
2. **Remove from history** before making the repo public:
   ```bash
   pip install git-filter-repo
   git filter-repo --path .env --invert-paths
   ```
   Or use [GitHub secret scanning remediation](https://docs.github.com/en/code-security/secret-scanning/working-with-secret-scanning-and-push-protection).
3. Force-push only if you understand the impact on collaborators.

---

## Pre-push checklist

1. `cp .env.example .env` on new machines — fill keys **only** in `.env`.
2. Run secret scans (commands above).
3. Confirm `git status` has no `.env`, `generated-docs/`, or `.sqlite` files.
4. Demo recordings: blur or avoid showing `.env` and terminal exports.
5. After this audit: if keys appeared in logs or AI chat, **rotate them** even if git never tracked them.

---

## Audit log

| Date | Result |
|------|--------|
| Pre-push audit | Real keys found **only** in local `.env` (not in source). `server/generated-docs/` contains repo output — must stay gitignored. No git repository initialized yet at audit time — no historical leak in this folder. |
