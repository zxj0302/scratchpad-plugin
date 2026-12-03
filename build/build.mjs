import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(__dirname, '..');

const templatePath = path.join(PLUGIN_ROOT, 'src', 'ui', 'index.html');
const cssPath = path.join(PLUGIN_ROOT, 'src', 'ui', 'style.css');
const uiEntryPath = path.join(PLUGIN_ROOT, 'src', 'ui', 'main.ts');
const serverEntryPath = path.join(PLUGIN_ROOT, 'src', 'server', 'index.mjs');

const distDir = path.join(PLUGIN_ROOT, 'dist');
const uiOutPath = path.join(distDir, 'app.html');
const scriptsDir = path.join(PLUGIN_ROOT, 'scripts');
const serverOutPath = path.join(scriptsDir, 'server.mjs');

const rawCss = await fs.promises.readFile(cssPath, 'utf8');
const [uiBundleResult, cssResult, templateHtml] = await Promise.all([
  esbuild.build({
    entryPoints: [uiEntryPath],
    bundle: true,
    format: 'esm',
    target: 'es2022',
    minify: true,
    write: false,
  }),
  esbuild.transform(rawCss, {
    loader: 'css',
    minify: true,
  }),
  fs.promises.readFile(templatePath, 'utf8'),
]);

const jsCode = uiBundleResult.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const cssCode = cssResult.code.trim();

const finalHtml = templateHtml
  .replace('<!-- INLINE_STYLE -->', () => `<style>${cssCode}</style>`)
  .replace('<!-- INLINE_SCRIPT -->', () => `<script type="module">${jsCode}</script>`);

await fs.promises.mkdir(distDir, { recursive: true });
await fs.promises.writeFile(uiOutPath, finalHtml, 'utf8');

await fs.promises.mkdir(scriptsDir, { recursive: true });
await esbuild.build({
  entryPoints: [serverEntryPath],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  minify: true,
  banner: {
    js: "#!/usr/bin/env node\nimport { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
  },
  outfile: serverOutPath,
});
await fs.promises.chmod(serverOutPath, 0o755);

const [uiStat, serverStat] = await Promise.all([
  fs.promises.stat(uiOutPath),
  fs.promises.stat(serverOutPath),
]);
console.log(`Built ${uiOutPath} (${uiStat.size} bytes)`);
console.log(`Built ${serverOutPath} (${serverStat.size} bytes)`);
