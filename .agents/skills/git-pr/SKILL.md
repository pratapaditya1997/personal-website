---
name: git-pr
description: Stage intended changes, run quick repo checks, commit with a clear message matching repo history, push the branch, and open a concise GitHub PR via `gh`. Use when asked to commit, push, or create a pull request.
---

# Git Commit & PR Workflow

Follow this lightweight workflow whenever committing, pushing, or opening a GitHub PR.

## 1. Check Branch & Working Tree

1. Run `git branch --show-current` and `git status --short`.
2. **Never commit or push directly to `main` or `master`** without explicit user confirmation. If on `main`/`master`, suggest creating a feature branch first.

## 2. Stage Intentionally

1. Inspect `git diff` and `git diff --cached`.
2. Stage specific files (`git add <file1> <file2>`). Avoid blind `git add -A` / `git add .`.
3. Never stage secrets (`.env`, `.env.*`), build output (`dist/`), or unrelated edits.

## 3. Run Quick Verification

If the repository defines fast checks (for example `npm run lint` or `npm run build` in `package.json`), run them before committing. If a check fails, report it and wait or fix before continuing.

## 4. Draft Commit & PR Details

1. Run `git log -n 5 --oneline` to match the repo's commit style.
2. Draft a concise, imperative commit message (subject ≤72 chars).
3. Draft a short, scannable PR title and body:

```markdown
## Summary
- <2–4 bullets covering what changed and why>

## Verification
- <checks run, e.g. `npm run lint`, `npm run build`, or manual checks>
```

## 5. Confirm Before Pushing

Unless the user explicitly asked to proceed without confirmation, briefly show:
- Target branch and files to be committed
- Proposed commit message
- Proposed PR title & summary

Wait for a quick go-ahead before running `git commit`, `git push`, and `gh pr create`.

## 6. Commit, Push & Open PR

1. `git commit -m "<message>"`
2. `git push -u origin HEAD` (never `--force` unless explicitly requested)
3. `gh pr create --title "<title>" --body "<body>"` (add `--draft` if requested)
4. Return the PR URL.
