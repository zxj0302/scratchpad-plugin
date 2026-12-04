import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolvePluginRoot() {
  const envRoot = (process.env.PLUGIN_ROOT || '').trim();
  if (envRoot && envRoot !== '${PLUGIN_ROOT}') {
    return path.resolve(envRoot);
  }
  const oneUp = path.resolve(__dirname, '..');
  if (fs.existsSync(path.join(oneUp, 'dist', 'app.html'))) {
    return oneUp;
  }
  const twoUp = path.resolve(__dirname, '..', '..');
  if (fs.existsSync(path.join(twoUp, 'dist', 'app.html'))) {
    return twoUp;
  }
  return oneUp;
}

const PLUGIN_ROOT = resolvePluginRoot();

const APP_URI = 'ui://scratchpad/app.html';
const APP_MIME_TYPE = 'text/html;profile=mcp-app';
const STRUCTURED_INLINE_BYTE_LIMIT = 512 * 1024;
const MAX_CLIPS = 500;
const RETRYABLE_RENAME_CODES = new Set(['EPERM', 'EACCES', 'EBUSY']);

function resolveDataDir(argv) {
  let cliDir = '';
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--data-dir' && i + 1 < argv.length) {
      cliDir = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--data-dir=')) {
      cliDir = arg.slice('--data-dir='.length);
    }
  }
  const cleanCli = (cliDir || '').trim();
  if (cleanCli && cleanCli !== '${PLUGIN_DATA}') {
    return path.resolve(cleanCli);
  }
  const envData = (process.env.PLUGIN_DATA || '').trim();
  if (envData && envData !== '${PLUGIN_DATA}') {
    return path.resolve(envData);
  }
  return path.join(os.homedir(), '.antigravity-scratchpad');
}

const dataDir = resolveDataDir(process.argv.slice(2));
fs.mkdirSync(dataDir, { recursive: true });

const NOTE_PATH = path.join(dataDir, 'scratchpad.md');
const CLIPS_PATH = path.join(dataDir, 'clips.json');

let noteQueue = Promise.resolve();
let clipsQueue = Promise.resolve();
let lastCorruptRaw = null;
let noteCache = null; // { ino, mtimeMs, size, state }
let clipsCache = null; // { ino, mtimeMs, size, state }

function enqueueNoteOp(fn) {
  const run = noteQueue.then(fn, fn);
  noteQueue = run.catch(() => {});
  return run;
}

function enqueueClipsOp(fn) {
  const run = clipsQueue.then(fn, fn);
  clipsQueue = run.catch(() => {});
  return run;
}

function resolveAppHtmlPath() {
  const override = (process.env.SCRATCHPAD_APP_HTML || '').trim();
  if (override) {
    return path.resolve(override);
  }
  return path.join(PLUGIN_ROOT, 'dist', 'app.html');
}

function computeStats(text) {
  const chars = text.length;
  const lines = text.length === 0 ? 0 : text.split(/\r\n|\r|\n/).length;
  return { chars, lines };
}

function computeRevision(text) {
  return crypto.createHash('sha256').update(String(text ?? ''), 'utf8').digest('hex').slice(0, 16);
}

function firstNonEmptyLine(text, maxLen = 40) {
  const lines = String(text ?? '').split(/\r?\n/);
  const found = lines.find((line) => line.trim().length > 0);
  return (found ? found.trim() : '').slice(0, maxLen);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function atomicWriteFile(targetPath, text) {
  const dir = path.dirname(targetPath);
  const base = path.basename(targetPath);
  await fs.promises.mkdir(dir, { recursive: true });
  const tempPath = path.join(
    dir,
    `.${base}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}`,
  );
  try {
    await fs.promises.writeFile(tempPath, text, 'utf8');
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        await fs.promises.rename(tempPath, targetPath);
        return await fs.promises.stat(targetPath);
      } catch (err) {
        if (err && RETRYABLE_RENAME_CODES.has(err.code) && attempt < 2) {
          await delay(30 * (attempt + 1));
          continue;
        }
        throw err;
      }
    }
  } catch (err) {
    await fs.promises.unlink(tempPath).catch(() => {});
    throw err;
  }
}

async function readNoteState() {
  try {
    const stat = await fs.promises.stat(NOTE_PATH);
    if (
      noteCache &&
      noteCache.ino === stat.ino &&
      noteCache.mtimeMs === stat.mtimeMs &&
      noteCache.size === stat.size
    ) {
      return { ...noteCache.state };
    }

    const fh = await fs.promises.open(NOTE_PATH, 'r');
    try {
      const [fhStat, content] = await Promise.all([
        fh.stat(),
        fh.readFile('utf8'),
      ]);
      const state = {
        content,
        noteRevision: computeRevision(content),
        updatedAt: fhStat.mtime.toISOString(),
        filePath: NOTE_PATH,
        ...computeStats(content),
      };
      noteCache = {
        ino: fhStat.ino,
        mtimeMs: fhStat.mtimeMs,
        size: fhStat.size,
        state,
      };
      return { ...state };
    } finally {
      await fh.close();
    }
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      noteCache = null;
      return {
        content: '',
        noteRevision: computeRevision(''),
        updatedAt: null,
        filePath: NOTE_PATH,
        chars: 0,
        lines: 0,
      };
    }
    throw err;
  }
}

async function atomicWriteNote(content) {
  const stat = await atomicWriteFile(NOTE_PATH, content);
  const saved = {
    noteRevision: computeRevision(content),
    updatedAt: stat.mtime.toISOString(),
    filePath: NOTE_PATH,
    ...computeStats(content),
  };
  noteCache = {
    ino: stat.ino,
    mtimeMs: stat.mtimeMs,
    size: stat.size,
    state: { content, ...saved },
  };
  return saved;
}

function normalizeClipItems(rawItems) {
  if (!Array.isArray(rawItems)) {
    return [];
  }
  const now = new Date().toISOString();
  const normalized = [];
  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') {
      continue;
    }
    const content = typeof entry.content === 'string' ? entry.content : '';
    if (!content.trim()) {
      continue;
    }
    const id =
      typeof entry.id === 'string' && entry.id.trim()
        ? entry.id.trim()
        : crypto.randomUUID();
    const title = typeof entry.title === 'string' ? entry.title.trim() : '';
    const pinned = Boolean(entry.pinned);
    const createdAt =
      typeof entry.createdAt === 'string' && entry.createdAt.trim()
        ? entry.createdAt.trim()
        : now;
    const updatedAt =
      typeof entry.updatedAt === 'string' && entry.updatedAt.trim()
        ? entry.updatedAt.trim()
        : createdAt;

    normalized.push({
      id,
      title,
      content,
      pinned,
      createdAt,
      updatedAt,
    });
    if (normalized.length >= MAX_CLIPS) {
      break;
    }
  }
  return normalized;
}

async function backupCorruptClips(raw) {
  if (raw === lastCorruptRaw) {
    return;
  }
  lastCorruptRaw = raw;
  const backupPath = path.join(dataDir, `clips.json.corrupt.${Date.now()}.bak`);
  try {
    await fs.promises.copyFile(CLIPS_PATH, backupPath);
  } catch {
    // Best-effort backup; never block recovery.
  }
}

function cloneClipsState(state) {
  return {
    ...state,
    clips: state.clips.map((c) => ({ ...c })),
  };
}

async function readClipsState() {
  try {
    const stat = await fs.promises.stat(CLIPS_PATH);
    if (
      clipsCache &&
      clipsCache.ino === stat.ino &&
      clipsCache.mtimeMs === stat.mtimeMs &&
      clipsCache.size === stat.size
    ) {
      return cloneClipsState(clipsCache.state);
    }

    const fh = await fs.promises.open(CLIPS_PATH, 'r');
    let fhStat;
    let raw;
    try {
      [fhStat, raw] = await Promise.all([fh.stat(), fh.readFile('utf8')]);
    } finally {
      await fh.close();
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
      lastCorruptRaw = null;
    } catch {
      await backupCorruptClips(raw);
      const corruptState = {
        clips: [],
        clipsRevision: computeRevision('[]'),
        clipsUpdatedAt: fhStat.mtime.toISOString(),
        clipsFilePath: CLIPS_PATH,
      };
      clipsCache = {
        ino: fhStat.ino,
        mtimeMs: fhStat.mtimeMs,
        size: fhStat.size,
        state: corruptState,
      };
      return cloneClipsState(corruptState);
    }

    const items = Array.isArray(parsed) ? parsed : parsed?.items;
    const clips = normalizeClipItems(items);
    const state = {
      clips,
      clipsRevision: computeRevision(JSON.stringify(clips)),
      clipsUpdatedAt: fhStat.mtime.toISOString(),
      clipsFilePath: CLIPS_PATH,
    };
    clipsCache = {
      ino: fhStat.ino,
      mtimeMs: fhStat.mtimeMs,
      size: fhStat.size,
      state,
    };
    return cloneClipsState(state);
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      clipsCache = null;
      return {
        clips: [],
        clipsRevision: computeRevision('[]'),
        clipsUpdatedAt: null,
        clipsFilePath: CLIPS_PATH,
      };
    }
    throw err;
  }
}

async function atomicWriteClips(rawItems) {
  const clips = normalizeClipItems(rawItems);
  const payload = JSON.stringify({ version: 1, items: clips }, null, 2);
  const stat = await atomicWriteFile(CLIPS_PATH, `${payload}\n`);
  lastCorruptRaw = null;
  const state = {
    clips,
    clipsRevision: computeRevision(JSON.stringify(clips)),
    clipsUpdatedAt: stat.mtime.toISOString(),
    clipsFilePath: CLIPS_PATH,
  };
  clipsCache = {
    ino: stat.ino,
    mtimeMs: stat.mtimeMs,
    size: stat.size,
    state,
  };
  return cloneClipsState(state);
}

const TOOLS = [
  {
    name: 'open_scratchpad',
    title: 'Scratchpad',
    description:
      'Open the minimalist side-pane scratchpad and reusable prompt clipboard.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    _meta: {
      ui: { resourceUri: APP_URI },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: 'Scratchpad' },
          { type: 'global', title: 'Scratchpad' },
        ],
      },
    },
  },
  {
    name: 'read_scratchpad',
    title: 'Read Scratchpad',
    description: "Read the current text from the user's side-pane scratchpad.",
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'append_scratchpad',
    title: 'Write Scratchpad',
    description: "Append text to (or replace) the user's side-pane scratchpad.",
    inputSchema: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description: 'Text to write to the scratchpad.',
        },
        mode: {
          type: 'string',
          enum: ['append', 'replace'],
          default: 'append',
          description: 'Whether to append to existing content or replace it.',
        },
      },
      required: ['text'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_clips',
    title: 'List Clipboard Snippets',
    description:
      "List saved snippets and frequently used prompts from the user's clipboard panel.",
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'save_clip',
    title: 'Save Clipboard Snippet',
    description:
      "Save a frequently used text snippet or prompt into the user's clipboard panel.",
    inputSchema: {
      type: 'object',
      properties: {
        content: {
          type: 'string',
          description: 'Snippet or prompt content.',
        },
        title: {
          type: 'string',
          description: 'Optional short title.',
        },
        pinned: {
          type: 'boolean',
          default: false,
          description: 'Whether to pin this clip at the top.',
        },
      },
      required: ['content'],
      additionalProperties: false,
    },
  },
  {
    name: 'app_load_note',
    title: 'Load scratchpad note and clips',
    description: 'Internal app-only tool to load the current scratchpad note and clips.',
    inputSchema: {
      type: 'object',
      properties: {
        knownNoteRevision: {
          type: 'string',
          description: 'Optional last known note revision hash to skip unchanged content.',
        },
        knownClipsRevision: {
          type: 'string',
          description: 'Optional last known clips revision hash to skip unchanged items.',
        },
      },
      additionalProperties: false,
    },
    _meta: {
      ui: { visibility: ['app'] },
    },
  },
  {
    name: 'app_save_note',
    title: 'Save scratchpad note',
    description: 'Internal app-only tool to save the scratchpad note atomically.',
    inputSchema: {
      type: 'object',
      properties: {
        content: {
          type: 'string',
          description: 'Full scratchpad note content.',
        },
        expectedRevision: {
          type: 'string',
          description: 'Optional expected note revision hash for optimistic concurrency control.',
        },
      },
      required: ['content'],
      additionalProperties: false,
    },
    _meta: {
      ui: { visibility: ['app'] },
    },
  },
  {
    name: 'app_save_clips',
    title: 'Save clipboard items',
    description: 'Internal app-only tool to save clipboard snippets atomically.',
    inputSchema: {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              title: { type: 'string' },
              content: { type: 'string' },
              pinned: { type: 'boolean' },
              createdAt: { type: 'string' },
              updatedAt: { type: 'string' },
            },
            required: ['content'],
          },
        },
      },
      required: ['items'],
      additionalProperties: false,
    },
    _meta: {
      ui: { visibility: ['app'] },
    },
  },
  {
    name: 'app_mutate_clip',
    title: 'Mutate single clipboard item',
    description:
      'Internal app-only tool to atomically add, update, toggle pin, or delete one clipboard item.',
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['add', 'update', 'toggle_pin', 'delete'],
          description: 'Atomic mutation operation.',
        },
        id: { type: 'string' },
        title: { type: 'string' },
        content: { type: 'string' },
        pinned: { type: 'boolean' },
      },
      required: ['action'],
      additionalProperties: false,
    },
    _meta: {
      ui: { visibility: ['app'] },
    },
  },
];

const server = new Server(
  {
    name: 'scratchpad',
    version: '1.0.1',
  },
  {
    capabilities: {
      tools: {},
      resources: {},
    },
  },
);

let cachedHtmlPath = '';
let cachedHtmlMtimeMs = -1;
let cachedHtmlText = '';

async function readAppHtmlCached() {
  const htmlPath = resolveAppHtmlPath();
  const stat = await fs.promises.stat(htmlPath);
  if (
    htmlPath === cachedHtmlPath &&
    stat.mtimeMs === cachedHtmlMtimeMs &&
    cachedHtmlText.length > 0
  ) {
    return cachedHtmlText;
  }
  const html = await fs.promises.readFile(htmlPath, 'utf8');
  cachedHtmlPath = htmlPath;
  cachedHtmlMtimeMs = stat.mtimeMs;
  cachedHtmlText = html;
  return html;
}

server.setRequestHandler(ListResourcesRequestSchema, async () => ({
  resources: [
    {
      uri: APP_URI,
      name: 'Scratchpad UI',
      description: 'Minimalist single-page scratchpad and clipboard web app',
      mimeType: APP_MIME_TYPE,
      _meta: {
        ui: { prefersBorder: false },
      },
    },
  ],
}));

server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  if (request.params.uri !== APP_URI) {
    throw new Error(`Unknown resource URI: ${request.params.uri}`);
  }
  const html = await readAppHtmlCached();
  return {
    contents: [
      {
        uri: APP_URI,
        mimeType: APP_MIME_TYPE,
        text: html,
        _meta: {
          ui: { prefersBorder: false },
        },
      },
    ],
  };
});

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: TOOLS,
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const name = request.params.name;
  const args = request.params.arguments ?? {};

  if (name === 'open_scratchpad') {
    const [noteState, clipsState] = await Promise.all([readNoteState(), readClipsState()]);
    const fullPayload = {
      ...noteState,
      clips: clipsState.clips,
      clipsRevision: clipsState.clipsRevision,
      clipsUpdatedAt: clipsState.clipsUpdatedAt,
      clipsFilePath: clipsState.clipsFilePath,
      truncated: false,
    };
    const byteLength = Buffer.byteLength(JSON.stringify(fullPayload), 'utf8');
    const structuredContent =
      byteLength <= STRUCTURED_INLINE_BYTE_LIMIT
        ? fullPayload
        : {
            content: '',
            truncated: true,
            noteRevision: noteState.noteRevision,
            updatedAt: noteState.updatedAt,
            filePath: noteState.filePath,
            chars: noteState.chars,
            lines: noteState.lines,
            clips: [],
            clipsRevision: clipsState.clipsRevision,
            clipsUpdatedAt: clipsState.clipsUpdatedAt,
            clipsFilePath: clipsState.clipsFilePath,
          };

    return {
      content: [
        {
          type: 'text',
          text: `Opened scratchpad (${noteState.chars} chars, ${clipsState.clips.length} clipboard items).`,
        },
      ],
      structuredContent,
    };
  }

  if (name === 'read_scratchpad') {
    const state = await readNoteState();
    return {
      content: [
        {
          type: 'text',
          text: state.content.length > 0 ? state.content : 'Scratchpad is currently empty.',
        },
      ],
      structuredContent: state,
    };
  }

  if (name === 'append_scratchpad') {
    if (typeof args.text !== 'string') {
      throw new Error('Argument "text" must be a string.');
    }
    const mode = args.mode === 'replace' ? 'replace' : 'append';
    const saved = await enqueueNoteOp(async () => {
      let nextContent;
      if (mode === 'replace') {
        nextContent = args.text;
      } else {
        const current = await readNoteState();
        if (current.content.length === 0) {
          nextContent = args.text;
        } else if (current.content.endsWith('\n\n')) {
          nextContent = `${current.content}${args.text}`;
        } else if (current.content.endsWith('\n')) {
          nextContent = `${current.content}\n${args.text}`;
        } else {
          nextContent = `${current.content}\n\n${args.text}`;
        }
      }
      return atomicWriteNote(nextContent);
    });

    return {
      content: [
        {
          type: 'text',
          text:
            mode === 'replace'
              ? `Replaced scratchpad content (${saved.chars} chars, file: ${saved.filePath}).`
              : `Appended to scratchpad (${saved.chars} chars total, file: ${saved.filePath}).`,
        },
      ],
      structuredContent: {
        ok: true,
        mode,
        ...saved,
      },
    };
  }

  if (name === 'list_clips') {
    const clipsState = await readClipsState();
    const lines = clipsState.clips.map((item, idx) => {
      const label = item.title || firstNonEmptyLine(item.content, 40);
      const pin = item.pinned ? '[Pinned] ' : '';
      return `${idx + 1}. ${pin}${label}\n   ${item.content}`;
    });
    return {
      content: [
        {
          type: 'text',
          text: lines.length > 0 ? lines.join('\n\n') : 'Clipboard is currently empty.',
        },
      ],
      structuredContent: clipsState,
    };
  }

  if (name === 'save_clip') {
    if (typeof args.content !== 'string' || !args.content.trim()) {
      throw new Error('Argument "content" must be a non-empty string.');
    }
    const saved = await enqueueClipsOp(async () => {
      const existing = await readClipsState();
      const now = new Date().toISOString();
      const newItem = {
        id: crypto.randomUUID(),
        title: typeof args.title === 'string' ? args.title.trim() : '',
        content: args.content,
        pinned: Boolean(args.pinned),
        createdAt: now,
        updatedAt: now,
      };
      return atomicWriteClips([newItem, ...existing.clips]);
    });

    const newItem = saved.clips[0];
    const displayLabel = newItem.title || firstNonEmptyLine(newItem.content, 32);
    return {
      content: [
        {
          type: 'text',
          text: `Saved clipboard item "${displayLabel}" (${saved.clips.length} total).`,
        },
      ],
      structuredContent: {
        ok: true,
        item: newItem,
        ...saved,
      },
    };
  }

  if (name === 'app_load_note') {
    const [noteState, clipsState] = await Promise.all([readNoteState(), readClipsState()]);
    const knownNoteRevision =
      typeof args.knownNoteRevision === 'string' && args.knownNoteRevision.trim()
        ? args.knownNoteRevision.trim()
        : null;
    const knownClipsRevision =
      typeof args.knownClipsRevision === 'string' && args.knownClipsRevision.trim()
        ? args.knownClipsRevision.trim()
        : null;
    const noteUnchanged = Boolean(
      knownNoteRevision && knownNoteRevision === noteState.noteRevision,
    );
    const clipsUnchanged = Boolean(
      knownClipsRevision && knownClipsRevision === clipsState.clipsRevision,
    );

    const structuredContent = {
      noteRevision: noteState.noteRevision,
      updatedAt: noteState.updatedAt,
      filePath: noteState.filePath,
      chars: noteState.chars,
      lines: noteState.lines,
      noteUnchanged,
      clipsRevision: clipsState.clipsRevision,
      clipsUpdatedAt: clipsState.clipsUpdatedAt,
      clipsFilePath: clipsState.clipsFilePath,
      clipsUnchanged,
      ...(noteUnchanged ? {} : { content: noteState.content }),
      ...(clipsUnchanged ? {} : { clips: clipsState.clips }),
    };

    return {
      content: [
        {
          type: 'text',
          text: `Loaded ${noteState.chars} characters and ${clipsState.clips.length} clips.`,
        },
      ],
      structuredContent,
    };
  }

  if (name === 'app_save_note') {
    if (typeof args.content !== 'string') {
      throw new Error('Argument "content" must be a string.');
    }
    const expectedRevision =
      typeof args.expectedRevision === 'string' && args.expectedRevision.trim()
        ? args.expectedRevision.trim()
        : null;
    const saved = await enqueueNoteOp(async () => {
      if (expectedRevision) {
        const current = await readNoteState();
        if (current.noteRevision !== expectedRevision && current.content !== args.content) {
          return {
            ok: false,
            conflict: true,
            ...current,
          };
        }
      }
      const next = await atomicWriteNote(args.content);
      return {
        ok: true,
        conflict: false,
        ...next,
      };
    });
    return {
      content: [
        {
          type: 'text',
          text: saved.conflict
            ? `Conflict detected saving scratchpad note (expected ${expectedRevision}, current ${saved.noteRevision}).`
            : `Saved ${saved.chars} characters to ${saved.filePath}.`,
        },
      ],
      structuredContent: saved,
    };
  }

  if (name === 'app_save_clips') {
    if (!Array.isArray(args.items)) {
      throw new Error('Argument "items" must be an array.');
    }
    const saved = await enqueueClipsOp(() => atomicWriteClips(args.items));
    return {
      content: [
        {
          type: 'text',
          text: `Saved ${saved.clips.length} clips to ${saved.clipsFilePath}.`,
        },
      ],
      structuredContent: {
        ok: true,
        ...saved,
      },
    };
  }

  if (name === 'app_mutate_clip') {
    const action = args.action;
    if (!['add', 'update', 'toggle_pin', 'delete'].includes(action)) {
      throw new Error(`Invalid action: ${action}`);
    }

    const result = await enqueueClipsOp(async () => {
      const existing = await readClipsState();
      const now = new Date().toISOString();

      if (action === 'add') {
        if (typeof args.content !== 'string' || !args.content.trim()) {
          throw new Error('Argument "content" must be a non-empty string.');
        }
        const newItem = {
          id:
            typeof args.id === 'string' && args.id.trim()
              ? args.id.trim()
              : crypto.randomUUID(),
          title: typeof args.title === 'string' ? args.title.trim() : '',
          content: args.content,
          pinned: Boolean(args.pinned),
          createdAt: now,
          updatedAt: now,
        };
        const saved = await atomicWriteClips([newItem, ...existing.clips]);
        return { ok: true, ...saved };
      }

      if (typeof args.id !== 'string' || !args.id.trim()) {
        throw new Error('Argument "id" must be a non-empty string.');
      }
      const targetId = args.id.trim();
      const index = existing.clips.findIndex((item) => item.id === targetId);

      if (action === 'update') {
        if (typeof args.content !== 'string' || !args.content.trim()) {
          throw new Error('Argument "content" must be a non-empty string.');
        }
        if (index === -1) {
          return { ok: false, notFound: true, ...existing };
        }
        const nextClips = existing.clips.map((item) =>
          item.id === targetId
            ? {
                ...item,
                title: typeof args.title === 'string' ? args.title.trim() : item.title,
                content: args.content,
                pinned: typeof args.pinned === 'boolean' ? args.pinned : item.pinned,
                updatedAt: now,
              }
            : item,
        );
        const saved = await atomicWriteClips(nextClips);
        return { ok: true, ...saved };
      }

      if (action === 'toggle_pin') {
        if (index === -1) {
          return { ok: false, notFound: true, ...existing };
        }
        const nextClips = existing.clips.map((item) =>
          item.id === targetId
            ? { ...item, pinned: !item.pinned, updatedAt: now }
            : item,
        );
        const saved = await atomicWriteClips(nextClips);
        return { ok: true, ...saved };
      }

      // action === 'delete'
      if (index === -1) {
        return { ok: true, ...existing };
      }
      const nextClips = existing.clips.filter((item) => item.id !== targetId);
      const saved = await atomicWriteClips(nextClips);
      return { ok: true, ...saved };
    });

    return {
      content: [
        {
          type: 'text',
          text: result.ok
            ? `Mutated clips (${action}), total ${result.clips.length}.`
            : `Clip not found for ${action}.`,
        },
      ],
      structuredContent: result,
    };
  }

  throw new Error(`Unknown tool: ${name}`);
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('Scratchpad MCP server error:', err);
  process.exit(1);
});
