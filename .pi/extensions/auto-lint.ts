/**
 * Project Auto-Format & Lint Hook (Prettier + ESLint)
 *
 * Tracks edited source files during an agent run, then runs Prettier + ESLint
 * once right before Pi settles (`agent_before_settle`). If ESLint reports errors,
 * Pi automatically gets one continuation turn to fix them (capped at 2 retries).
 */

import * as fs from "node:fs";
import * as path from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const MAX_LINT_RETRIES = 2;
const PRETTIER_EXTS = /\.(jsx?|css|html)$/i;
const ESLINT_EXTS = /\.jsx?$/i;
const IGNORED_SEGMENTS = ["/node_modules/", "/dist/", "/.pi/", "/.agents/"];

function isTrackedSourceFile(absPath: string): boolean {
	const normalized = absPath.replaceAll("\\", "/");
	return !IGNORED_SEGMENTS.some((seg) => normalized.includes(seg));
}

export default function (pi: ExtensionAPI) {
	const editedFiles = new Set<string>();
	let lintFixAttempts = 0;

	// 1. Reset retry budget at the start of every new user prompt
	pi.on("input", () => {
		lintFixAttempts = 0;
		editedFiles.clear();
	});

	// 2. Record every source file modified by `write` or `edit`
	pi.on("tool_result", (event, ctx) => {
		if (event.isError) return;
		if (event.toolName !== "write" && event.toolName !== "edit") return;

		const rawPath = event.input?.path;
		if (typeof rawPath !== "string" || !rawPath) return;

		const absPath = path.resolve(ctx.cwd, rawPath);
		if (isTrackedSourceFile(absPath) && PRETTIER_EXTS.test(absPath)) {
			editedFiles.add(absPath);
		}
	});

	// 3. Run Prettier + ESLint once after the agent finishes its edits
	pi.on("agent_before_settle", async (event, ctx) => {
		if (editedFiles.size === 0) return;

		const files = Array.from(editedFiles).filter((f) => fs.existsSync(f));
		editedFiles.clear();
		if (files.length === 0) return;

		const prettierBin = path.join(ctx.cwd, "node_modules", ".bin", "prettier");
		const eslintBin = path.join(ctx.cwd, "node_modules", ".bin", "eslint");

		// Step A: Auto-format silently with Prettier (if installed in this worktree)
		if (fs.existsSync(prettierBin)) {
			const fmt = await pi.exec(prettierBin, ["--write", ...files]);
			if (fmt.code !== 0 && ctx.hasUI) {
				ctx.ui.notify("Prettier failed on edited files (check syntax)", "warning");
			}
		}

		// Step B: Lint JS/JSX files with ESLint
		const eslintFiles = files.filter((f) => ESLINT_EXTS.test(f));
		if (eslintFiles.length === 0) return;

		if (!fs.existsSync(eslintBin)) {
			if (ctx.hasUI) {
				ctx.ui.notify("Skipped auto-lint (node_modules not installed here)", "info");
			}
			return;
		}

		const lint = await pi.exec(eslintBin, eslintFiles);

		if (lint.code === 0) {
			if (ctx.hasUI) {
				ctx.ui.notify(`Prettier + ESLint passed (${eslintFiles.length} file${eslintFiles.length > 1 ? "s" : ""})`, "info");
			}
			return;
		}

		// Step C: Loop guard — never infinite-loop on an unfixable error
		if (lintFixAttempts >= MAX_LINT_RETRIES) {
			if (ctx.hasUI) {
				ctx.ui.notify(`ESLint still failing after ${MAX_LINT_RETRIES} auto-fix attempts`, "warning");
			}
			return;
		}

		lintFixAttempts++;
		const output = [lint.stdout, lint.stderr].filter(Boolean).join("\n").trim();

		if (ctx.hasUI) {
			ctx.ui.notify(`ESLint found issues — auto-fixing (${lintFixAttempts}/${MAX_LINT_RETRIES})`, "warning");
		}

		return {
			entries: [
				...event.entries,
				{
					type: "custom_message",
					customType: "auto-lint",
					content: `ESLint reported errors in the files you just edited. Fix them with minimal changes:\n\n\`\`\`\n${output}\n\`\`\``,
					display: false,
				},
			],
			continue: true,
		};
	});
}
