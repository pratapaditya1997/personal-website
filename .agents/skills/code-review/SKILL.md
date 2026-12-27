---
name: code-review
description: Review git diffs or commits for bugs, security issues, React/Tailwind conventions, and diff hygiene before committing or opening a PR. Use when asked to review changes, staged diffs, or recent commits.
---

# Code Review

Follow this workflow to deliver a concise, high-signal code review.

## 1. Determine What to Review

Run read-only git commands unless the caller specified an explicit target (e.g., `HEAD`, `main..HEAD`, or a commit hash):

1. Run `git status --short`.
2. If there are **staged changes**, review `git diff --cached`.
3. Else if there are **unstaged changes**, review `git diff`.
4. Else review the latest commit (`git show HEAD`).

Skip noisy or generated files unless explicitly asked: `package-lock.json`, `dist/**`, `node_modules/**`, `*.svg`, `public/**`.

## 2. Read Surrounding Context

Do not review diff hunks in isolation. Use `read` on each modified source file to understand component props, state flow, routing, and surrounding conventions.

## 3. Review Checklist

Check changes in priority order:

1. **Correctness & Edge Cases**
   - Logic bugs, broken `react-router-dom` paths, or unhandled empty/loading/error states (e.g., external feed/fetch failures).
   - React hook pitfalls: missing or unstable `useEffect` dependencies, accidental infinite re-render loops, uncleaned listeners/timers.
2. **Security & Secrets**
   - Accidental secrets, tokens, or `.env` leaks.
   - Unsafe HTML/Markdown rendering (`dangerouslySetInnerHTML`, unsanitized URLs) or `target="_blank"` links missing `rel="noopener noreferrer"`.
3. **Repo Conventions & Diff Hygiene**
   - Prefer Tailwind v4 utility classes over adding custom CSS to `index.css`.
   - Keep reusable UI in `src/components/` and route views in `src/pages/`.
   - Flag leftover `console.log`, debug code, dead imports, or unrelated changes snuck into the diff.
4. **Accessibility & UX (quick pass)**
   - Missing `alt` text on images, non-semantic clickable `<div>` elements where `<button>`/`<a>` belongs, obvious responsive/overflow issues.

## 4. Review Standards (Signal Over Noise)

- Cite exact `file:line` references for every finding.
- Explain **why** it matters and give a concrete fix (short snippet or clear instruction).
- Do not nitpick pure formatting that Prettier/ESLint handles unless it causes an error.
- Never invent issues to look thorough—if the diff is clean, say so briefly.

## 5. Output Format

```markdown
## Scope Reviewed
- Target: <staged changes / unstaged changes / commit SHA>
- Files: `path/to/file.jsx` (+N/-M)

## Critical (must fix)
- `file:line` — Issue, why it matters, concrete fix. *(Write "None." if empty.)*

## Should Fix
- `file:line` — Issue and suggested fix.

## Minor / Optional
- `file:line` — Brief suggestion.

## Verdict
**Ready to commit/PR** or **Fix critical items first** — 1–2 sentence summary.
```
