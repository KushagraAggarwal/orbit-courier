import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const output = resolve(process.argv[2] ?? 'dist');
const html = await readFile(new URL('../web/index.html', import.meta.url), 'utf8');
const css = await readFile(new URL('../web/styles.css', import.meta.url), 'utf8');
const script = await build({
  entryPoints: [fileURLToPath(new URL('../web/src/game.js', import.meta.url))],
  bundle: true,
  format: 'iife',
  target: 'chrome105',
  minify: true,
  write: false,
});
const styleTag = '<link rel="stylesheet" href="./styles.css">';
const scriptTag = '<script type="module" src="./src/game.js"></script>';
if (!html.includes(styleTag) || !html.includes(scriptTag)) throw new Error('Missing site asset tags');
const page = html
  .replace(styleTag, () => '<style>\n' + css + '\n</style>')
  .replace(scriptTag, () => '<script>\n' + script.outputFiles[0].text.replace(/<\/script/gi, '<\\/script') + '\n</script>');
await mkdir(output, { recursive: true });
await writeFile(resolve(output, 'index.html'), page);
