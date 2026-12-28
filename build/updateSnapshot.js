// `npm run snapshot`: refreshes the committed fallback snapshot.
import { writeFileSync } from 'node:fs';
import { FALLBACK_PATH, getSnapshot, readFallback } from './substack.js';

const fallback = readFallback();
const snapshot = await getSnapshot({ fallback });

if (snapshot === fallback) {
  process.exitCode = 1;
} else {
  writeFileSync(FALLBACK_PATH, `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log(`Saved ${snapshot.items.length} posts.`);
}
