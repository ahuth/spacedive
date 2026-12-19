import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';

// A self-contained build keeps the game playable over file://, including the WebGL maps.
const result = await build({
  entryPoints: ['src/main.js'], bundle: true, minify: true, write: false,
  loader: { '.gz': 'binary', '.jpg': 'dataurl', '.woff2': 'dataurl', '.css': 'text', '.glsl': 'text' },
  target: 'es2022', legalComments: 'inline'
});
const notices = await Promise.all([
  'assets/CREDITS.txt',
  'node_modules/three/LICENSE',
  'node_modules/@fontsource/space-mono/LICENSE',
  'node_modules/@fontsource/orbitron/LICENSE',
  'node_modules/@fontsource-variable/space-grotesk/LICENSE'
].map(path => readFile(path, 'utf8')));
const html = await readFile('src/page.html', 'utf8');
const credits = '<script type="text/plain" id="credits">\n' + notices.join('\n') + '</script>';
await writeFile('index.html', html.replace('<!-- game -->', () => credits + '\n<script>' + result.outputFiles[0].text + '</script>'));
