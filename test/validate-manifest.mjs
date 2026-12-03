import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const ALLOWED_MANIFEST_KEYS = new Set([
  '$schema',
  'name',
  'displayName',
  'description',
  'version',
  'disabled',
  'logo',
  'suggestedPrompts',
  'skills',
  'author',
  'homepage',
  'repository',
  'license',
  'keywords',
  'extensions',
]);

const manifestPath = path.join(REPO_ROOT, 'plugin.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

for (const key of Object.keys(manifest)) {
  assert.ok(ALLOWED_MANIFEST_KEYS.has(key), `Unexpected top-level key in plugin.json: ${key}`);
}

assert.match(manifest.name, /^[a-z0-9]+(-[a-z0-9]+)*$/, 'name must be lowercase kebab-case');
assert.ok(manifest.displayName && manifest.displayName.trim().length > 0, 'displayName required');
assert.ok(
  !/^(Antigravity|Gemini|Claude|Cursor)\b/i.test(manifest.displayName),
  'displayName must not start with Antigravity/Gemini/Claude/Cursor',
);
assert.match(manifest.version, /^\d+\.\d+\.\d+/, 'version must be semver');
assert.ok(manifest.description && manifest.description.trim().length > 0, 'description required');
assert.ok(manifest.author, 'author required for Marketplace');
assert.ok(manifest.logo && !manifest.logo.startsWith('/') && !/^https?:/i.test(manifest.logo), 'logo must be relative');
assert.ok(fs.existsSync(path.join(REPO_ROOT, manifest.logo)), `Missing logo file: ${manifest.logo}`);
assert.ok(Array.isArray(manifest.suggestedPrompts) && manifest.suggestedPrompts.length <= 3);
for (const p of manifest.suggestedPrompts) {
  assert.ok(typeof p === 'string' && /\S/.test(p));
}

const readmePath = path.join(REPO_ROOT, 'README.md');
assert.ok(fs.existsSync(readmePath), 'README.md is required');

const mcpConfig = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'mcp_config.json'), 'utf8'));
assert.ok(mcpConfig.mcpServers?.scratchpad, 'mcpServers.scratchpad missing');
assert.equal(mcpConfig.mcpServers.scratchpad.command, 'node', 'Must use built-in compatible command: "node"');
assert.deepEqual(mcpConfig.mcpServers.scratchpad.args, [
  '${PLUGIN_ROOT}/scripts/server.mjs',
  '--data-dir',
  '${PLUGIN_DATA}',
]);

const serverBundlePath = path.join(REPO_ROOT, 'scripts', 'server.mjs');
assert.ok(fs.existsSync(serverBundlePath), 'Missing scripts/server.mjs');
const serverStat = fs.statSync(serverBundlePath);
assert.ok((serverStat.mode & 0o111) !== 0, 'scripts/server.mjs must be executable');

const uiHtmlPath = path.join(REPO_ROOT, 'dist', 'app.html');
assert.ok(fs.existsSync(uiHtmlPath), 'Missing dist/app.html');
const uiHtml = fs.readFileSync(uiHtmlPath, 'utf8');
assert.ok(uiHtml.length > 1000 && uiHtml.length < 1024 * 1024, 'dist/app.html size out of bounds');
assert.ok(!/<script[^>]+src=|<link[^>]+rel="stylesheet"/i.test(uiHtml), 'dist/app.html must be self-contained');

console.log('MANIFEST AND BUNDLE VALIDATION PASSED');
