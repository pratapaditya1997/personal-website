// Build-time counterpart of src/utils/articleLoader.js, which relies on Vite's
// import.meta.glob and therefore cannot run in Node.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import frontMatter from 'front-matter';

export const readLocalArticles = (dir) =>
  readdirSync(dir)
    .filter((file) => file.endsWith('.md'))
    .map((file) => {
      const { attributes } = frontMatter(readFileSync(join(dir, file), 'utf8'));
      return {
        slug: file.replace(/\.md$/, ''),
        title: attributes.title,
        description: attributes.description,
        pubDate: attributes.pubDate,
      };
    });
