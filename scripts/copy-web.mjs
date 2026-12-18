import { mkdir, copyFile } from 'node:fs/promises';

const files = ['index.html', 'styles.css', 'app.js'];
await mkdir('www', { recursive: true });
for (const file of files) await copyFile(file, `www/${file}`);
console.log(`Copied ${files.join(', ')} to www/`);
