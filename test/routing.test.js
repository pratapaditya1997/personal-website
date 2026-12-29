import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const tomlPath = fileURLToPath(new URL('../netlify.toml', import.meta.url));
const toml = readFileSync(tomlPath, 'utf8');

test('netlify.toml defines an SPA fallback rewrite to index.html', () => {
  const block = toml.match(/\[\[redirects\]\][\s\S]*?(?=\n\[|\s*$)/)?.[0];
  assert.ok(block, 'expected a [[redirects]] block');
  assert.match(block, /^\s*from\s*=\s*"\/\*"/m);
  assert.match(block, /^\s*to\s*=\s*"\/index\.html"/m);
  assert.match(block, /^\s*status\s*=\s*200\b/m);
});

test('SPA fallback does not force-rewrite existing static assets', () => {
  assert.doesNotMatch(toml, /^\s*force\s*=\s*true\b/m);
});
