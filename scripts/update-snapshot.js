// Refreshes the committed fallback snapshot: `npm run snapshot:update`.
import { writeFile } from 'node:fs/promises';
import { loadSnapshot, SNAPSHOT_FILE } from '../plugins/substackSnapshot.js';

const startedAt = Date.now();
const snapshot = await loadSnapshot();

if (snapshot.fetchedAt < startedAt) {
  console.error('Fetch failed; snapshot left unchanged.');
  process.exit(1);
}
await writeFile(SNAPSHOT_FILE, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(`Saved ${snapshot.posts.length} posts.`);
