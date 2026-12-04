import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { mergeConflictingTexts } from '../src/shared/merge.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

// Copy ONLY runtime artifacts into a fresh temp folder with NO node_modules
// to prove zero runtime dependencies.
const tmpPluginDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scratchpad-plugin-standalone-'));
const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scratchpad-data-'));
const tmpEnvDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scratchpad-envdata-'));

fs.mkdirSync(path.join(tmpPluginDir, 'scripts'), { recursive: true });
fs.mkdirSync(path.join(tmpPluginDir, 'dist'), { recursive: true });
fs.copyFileSync(
  path.join(REPO_ROOT, 'scripts', 'server.mjs'),
  path.join(tmpPluginDir, 'scripts', 'server.mjs'),
);
fs.copyFileSync(
  path.join(REPO_ROOT, 'dist', 'app.html'),
  path.join(tmpPluginDir, 'dist', 'app.html'),
);

async function runTests() {
  // Test 1: Full integration against standalone bundle with --data-dir
  const transport = new StdioClientTransport({
    command: 'node',
    args: [path.join(tmpPluginDir, 'scripts', 'server.mjs'), '--data-dir', tmpDataDir],
  });
  const client = new Client({ name: 'standalone-test', version: '1.0.0' }, {});

  try {
    await client.connect(transport);

    const { tools } = await client.listTools();
    const toolMap = Object.fromEntries(tools.map((t) => [t.name, t]));
    assert.deepEqual(
      Object.keys(toolMap).sort(),
      [
        'app_load_note',
        'app_mutate_clip',
        'app_save_clips',
        'app_save_note',
        'append_scratchpad',
        'list_clips',
        'open_scratchpad',
        'read_scratchpad',
        'save_clip',
      ],
    );
    assert.equal(toolMap.open_scratchpad._meta.ui.resourceUri, 'ui://scratchpad/app.html');
    assert.deepEqual(toolMap.open_scratchpad._meta['com.google.antigravity/ui'].entrypoints, [
      { type: 'aux_pane', title: 'Scratchpad' },
      { type: 'global', title: 'Scratchpad' },
    ]);
    for (const appOnly of ['app_load_note', 'app_save_note', 'app_save_clips', 'app_mutate_clip']) {
      assert.deepEqual(toolMap[appOnly]._meta.ui.visibility, ['app']);
    }

    const res1 = await client.readResource({ uri: 'ui://scratchpad/app.html' });
    const res2 = await client.readResource({ uri: 'ui://scratchpad/app.html' });
    assert.equal(res1.contents[0].mimeType, 'text/html;profile=mcp-app');
    assert.equal(res1.contents[0].text, res2.contents[0].text);
    assert.ok(res1.contents[0].text.includes('clips-list'));
    assert.ok(res1.contents[0].text.includes('refresh-btn'));
    assert.ok(res1.contents[0].text.includes('conflict-banner'));
    assert.ok(res1.contents[0].text.includes('conflict-load-btn'));
    assert.ok(res1.contents[0].text.includes('conflict-merge-btn'));
    assert.ok(res1.contents[0].text.includes('conflict-overwrite-btn'));
    assert.match(res1.contents[0].text, /<textarea\b[^>]*\bid=["']?pad\b[^>]*\breadonly\b/i);
    assert.ok(res1.contents[0].text.includes('knownNoteRevision'));

    // Unit tests for lossless hunk merge helper
    assert.equal(mergeConflictingTexts('same\nline', 'same\nline'), 'same\nline');
    assert.equal(mergeConflictingTexts('   ', 'remote text'), 'remote text');
    assert.equal(mergeConflictingTexts('local text', ''), 'local text');
    assert.equal(
      mergeConflictingTexts(
        'line 1\nline 2 local\nline 3',
        'line 1\nline 2 remote\nline 3',
        { local: 'This view', remote: 'Other view' },
      ),
      [
        'line 1',
        '<<<<<<< This view',
        'line 2 local',
        '=======',
        'line 2 remote',
        '>>>>>>> Other view',
        'line 3',
      ].join('\n'),
    );

    // Revision-based conditional loading & optimistic concurrency control
    const initialLoad = await client.callTool({ name: 'app_load_note', arguments: {} });
    const revNote0 = initialLoad.structuredContent.noteRevision;
    const revClips0 = initialLoad.structuredContent.clipsRevision;
    assert.ok(typeof revNote0 === 'string' && revNote0.length > 0);
    assert.ok(typeof revClips0 === 'string' && revClips0.length > 0);

    const unchangedLoad = await client.callTool({
      name: 'app_load_note',
      arguments: { knownNoteRevision: revNote0, knownClipsRevision: revClips0 },
    });
    assert.equal(unchangedLoad.structuredContent.noteUnchanged, true);
    assert.equal(unchangedLoad.structuredContent.clipsUnchanged, true);
    assert.equal(unchangedLoad.structuredContent.content, undefined);
    assert.equal(unchangedLoad.structuredContent.clips, undefined);

    // Save note with matching expectedRevision succeeds
    const saveOk = await client.callTool({
      name: 'app_save_note',
      arguments: { content: 'From conv A', expectedRevision: revNote0 },
    });
    assert.equal(saveOk.structuredContent.ok, true);
    assert.equal(saveOk.structuredContent.conflict, false);
    const revNote1 = saveOk.structuredContent.noteRevision;
    assert.notEqual(revNote1, revNote0);

    // Polling with stale knownNoteRevision returns noteUnchanged: false and fresh content
    const staleNotePoll = await client.callTool({
      name: 'app_load_note',
      arguments: { knownNoteRevision: revNote0, knownClipsRevision: revClips0 },
    });
    assert.equal(staleNotePoll.structuredContent.noteUnchanged, false);
    assert.equal(staleNotePoll.structuredContent.clipsUnchanged, true);
    assert.equal(staleNotePoll.structuredContent.content, 'From conv A');
    assert.equal(staleNotePoll.structuredContent.noteRevision, revNote1);

    // Save note with stale expectedRevision & different content detects conflict without clobbering disk
    const saveConflict = await client.callTool({
      name: 'app_save_note',
      arguments: { content: 'Stale conv B', expectedRevision: revNote0 },
    });
    assert.equal(saveConflict.structuredContent.ok, false);
    assert.equal(saveConflict.structuredContent.conflict, true);
    assert.equal(saveConflict.structuredContent.content, 'From conv A');

    // Force overwrite (without expectedRevision) succeeds
    const saveForced = await client.callTool({
      name: 'app_save_note',
      arguments: { content: '' },
    });
    assert.equal(saveForced.structuredContent.ok, true);
    assert.equal(saveForced.structuredContent.conflict, false);

    // Concurrent note writes
    await Promise.all([
      client.callTool({ name: 'append_scratchpad', arguments: { text: 'LINE_1' } }),
      client.callTool({ name: 'append_scratchpad', arguments: { text: 'LINE_2' } }),
      client.callTool({ name: 'append_scratchpad', arguments: { text: 'LINE_3' } }),
      client.callTool({ name: 'append_scratchpad', arguments: { text: 'LINE_4' } }),
      client.callTool({ name: 'append_scratchpad', arguments: { text: 'LINE_5' } }),
    ]);
    const readRes = await client.callTool({ name: 'read_scratchpad', arguments: {} });
    for (const item of ['LINE_1', 'LINE_2', 'LINE_3', 'LINE_4', 'LINE_5']) {
      assert.ok(readRes.content[0].text.includes(item), `Missing ${item}`);
    }

    // Agent save_clip + UI app_mutate_clip non-clobber
    const agentClip = await client.callTool({
      name: 'save_clip',
      arguments: { content: '\n\n  First Non-Empty Line\nBody' },
    });
    assert.ok(agentClip.content[0].text.includes('First Non-Empty Line'));
    const agentId = agentClip.structuredContent.item.id;

    const uiAdded = await client.callTool({
      name: 'app_mutate_clip',
      arguments: { action: 'add', title: 'UI Prompt', content: 'Hello', pinned: false },
    });
    assert.equal(uiAdded.structuredContent.ok, true);
    assert.equal(uiAdded.structuredContent.clips.length, 2);
    const uiId = uiAdded.structuredContent.clips[0].id;

    const uiPinned = await client.callTool({
      name: 'app_mutate_clip',
      arguments: { action: 'toggle_pin', id: uiId },
    });
    assert.equal(uiPinned.structuredContent.clips.find((c) => c.id === uiId).pinned, true);

    const uiUpdated = await client.callTool({
      name: 'app_mutate_clip',
      arguments: { action: 'update', id: uiId, title: 'Updated', content: 'Hello v2' },
    });
    assert.equal(uiUpdated.structuredContent.clips.find((c) => c.id === uiId).title, 'Updated');

    const missingUpdate = await client.callTool({
      name: 'app_mutate_clip',
      arguments: { action: 'update', id: 'missing-id', content: 'x' },
    });
    assert.equal(missingUpdate.structuredContent.ok, false);
    assert.equal(missingUpdate.structuredContent.notFound, true);

    const uiDeleted = await client.callTool({
      name: 'app_mutate_clip',
      arguments: { action: 'delete', id: uiId },
    });
    assert.equal(uiDeleted.structuredContent.clips.length, 1);
    assert.equal(uiDeleted.structuredContent.clips[0].id, agentId);

    // Stale knownClipsRevision detects clip changes
    const staleClipsPoll = await client.callTool({
      name: 'app_load_note',
      arguments: { knownClipsRevision: revClips0 },
    });
    assert.equal(staleClipsPoll.structuredContent.clipsUnchanged, false);
    assert.equal(staleClipsPoll.structuredContent.clips.length, 1);
    const matchedClipsPoll = await client.callTool({
      name: 'app_load_note',
      arguments: { knownClipsRevision: staleClipsPoll.structuredContent.clipsRevision },
    });
    assert.equal(matchedClipsPoll.structuredContent.clipsUnchanged, true);
    assert.equal(matchedClipsPoll.structuredContent.clips, undefined);

    // External disk write to scratchpad.md invalidates stat cache and updates noteRevision
    const preExtLoad = await client.callTool({ name: 'app_load_note', arguments: {} });
    const preExtRev = preExtLoad.structuredContent.noteRevision;
    fs.writeFileSync(path.join(tmpDataDir, 'scratchpad.md'), 'External disk edit\n', 'utf8');
    const postExtLoad = await client.callTool({
      name: 'app_load_note',
      arguments: { knownNoteRevision: preExtRev },
    });
    assert.equal(postExtLoad.structuredContent.noteUnchanged, false);
    assert.equal(postExtLoad.structuredContent.content, 'External disk edit\n');
    assert.notEqual(postExtLoad.structuredContent.noteRevision, preExtRev);

    // Hand-edited clips.json missing id/createdAt keeps a stable clipsRevision across polls
    fs.writeFileSync(
      path.join(tmpDataDir, 'clips.json'),
      JSON.stringify([{ title: 'Manual', content: 'Hand-edited clip' }]),
      'utf8',
    );
    const manualPoll1 = await client.callTool({ name: 'app_load_note', arguments: {} });
    const manualRev1 = manualPoll1.structuredContent.clipsRevision;
    assert.equal(manualPoll1.structuredContent.clips.length, 1);
    assert.equal(manualPoll1.structuredContent.clips[0].title, 'Manual');
    const manualPoll2 = await client.callTool({
      name: 'app_load_note',
      arguments: { knownClipsRevision: manualRev1 },
    });
    assert.equal(manualPoll2.structuredContent.clipsUnchanged, true);
    assert.equal(manualPoll2.structuredContent.clipsRevision, manualRev1);
    assert.equal(manualPoll2.structuredContent.clips, undefined);

    // Corrupted JSON backup & recovery
    fs.writeFileSync(path.join(tmpDataDir, 'clips.json'), '{broken', 'utf8');
    const emptyRecovery = await client.callTool({ name: 'list_clips', arguments: {} });
    assert.deepEqual(emptyRecovery.structuredContent.clips, []);
    await client.callTool({ name: 'save_clip', arguments: { title: 'After', content: 'OK' } });
    const bak = fs
      .readdirSync(tmpDataDir)
      .find((f) => f.startsWith('clips.json.corrupt.') && f.endsWith('.bak'));
    assert.ok(bak, 'Corrupt backup file was not created');
    assert.equal(fs.readFileSync(path.join(tmpDataDir, bak), 'utf8'), '{broken');
  } finally {
    await client.close();
  }

  // Test 2: Unexpanded "${PLUGIN_DATA}" falls back to env.PLUGIN_DATA, never PLUGIN_ROOT
  const envTransport = new StdioClientTransport({
    command: 'node',
    args: [path.join(tmpPluginDir, 'scripts', 'server.mjs'), '--data-dir', '${PLUGIN_DATA}'],
    env: { ...process.env, PLUGIN_DATA: tmpEnvDataDir },
  });
  const envClient = new Client({ name: 'env-test', version: '1.0.0' }, {});
  try {
    await envClient.connect(envTransport);
    const opened = await envClient.callTool({ name: 'open_scratchpad', arguments: {} });
    assert.equal(opened.structuredContent.filePath, path.join(tmpEnvDataDir, 'scratchpad.md'));
  } finally {
    await envClient.close();
  }

  console.log('ALL STANDALONE ZERO-DEP TESTS PASSED');
}

try {
  await runTests();
} finally {
  fs.rmSync(tmpPluginDir, { recursive: true, force: true });
  fs.rmSync(tmpDataDir, { recursive: true, force: true });
  fs.rmSync(tmpEnvDataDir, { recursive: true, force: true });
}
