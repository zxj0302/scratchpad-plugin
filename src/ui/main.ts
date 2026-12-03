import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps/app-with-deps';

interface ClipItem {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

interface NoteAndClipsPayload {
  ok?: boolean;
  notFound?: boolean;
  content?: string;
  truncated?: boolean;
  updatedAt?: string | null;
  chars?: number;
  clips?: ClipItem[];
  clipsUpdatedAt?: string | null;
}

interface CardDomRef {
  headerRow: HTMLDivElement;
  sendBtn?: HTMLButtonElement;
  delBtn: HTMLButtonElement;
}

type Locale = 'zh' | 'en';

const STRINGS = {
  zh: {
    docTitle: '草稿纸 & 粘贴板',
    padPane: '草稿纸',
    padLabel: '草稿纸内容',
    padPlaceholder: '随手记点什么… 自动保存到本地',
    clipsPane: '粘贴板',
    splitterAria: '调整草稿纸与粘贴板高度比例',
    toggleClipsTitle: '展开或收起粘贴板',
    addClip: '+ 新增',
    addClipTitle: '保存当前选中文本或新建常用文本/Prompt',
    searchPlaceholder: '筛选常用文本或 Prompt…',
    searchLabel: '筛选常用文本或 Prompt',
    titlePlaceholder: '标题（可选，默认取首行）',
    titleLabel: '标题（可选）',
    contentPlaceholder: '输入常用文本或 Prompt…（Cmd/Ctrl+Enter 保存）',
    contentLabel: '常用文本或 Prompt 内容',
    cancel: '取消',
    save: '保存',
    undo: '撤销',
    attach: '附给对话',
    attachTitle: '将选中内容或全文附加为下条消息上下文',
    copy: '复制',
    copyTitle: '复制选中内容或全文',
    clear: '清空',
    clearTitle: '清空草稿纸',
    confirmClear: '确认清空',
    insert: '插入',
    send: '发送',
    sending: '发送中…',
    sendTitle: '直接作为用户消息发送到当前对话',
    pin: '置顶',
    unpin: '取消置顶',
    pinnedTag: '置顶',
    edit: '编辑',
    del: '删除',
    confirmDel: '确认删除',
    copiedBadge: '已复制',
    cardCopyTitle: '点击复制全文',
    loading: '读取中…',
    saved: '已保存',
    unsaved: '未保存',
    saving: '保存中…',
    saveFailed: '保存失败',
    loadFailed: '读取失败',
    connectFailed: '连接宿主失败',
    attached: '已附加',
    attachFailed: '附加失败',
    sent: '已发送',
    sendFailed: '发送失败',
    copied: '已复制',
    copyFailed: '复制失败',
    inserted: '已插入',
    cleared: '已清空',
    padEmpty: '草稿纸为空',
    noContent: '无内容',
    alreadyEmpty: '已为空',
    notFound: '条目不存在',
    contentRequired: '内容不能为空',
    emptyClips:
      '暂无常用文本或 Prompt。点右上角「+ 新增」，或先在上方草稿纸选中一段文字再点「+ 新增」。',
    noMatches: '没有匹配的条目。',
    noteContextPrefix: '【来自侧边草稿纸的笔记】\n',
    formatChars: (n: number) => `${n} 字`,
  },
  en: {
    docTitle: 'Scratchpad & Clipboard',
    padPane: 'Scratchpad',
    padLabel: 'Scratchpad content',
    padPlaceholder: 'Jot anything down… Auto-saved locally',
    clipsPane: 'Clipboard',
    splitterAria: 'Resize scratchpad and clipboard',
    toggleClipsTitle: 'Expand or collapse clipboard',
    addClip: '+ New',
    addClipTitle: 'Save selected text or add a reusable snippet/prompt',
    searchPlaceholder: 'Filter snippets or prompts…',
    searchLabel: 'Filter snippets or prompts',
    titlePlaceholder: 'Title (optional, defaults to first line)',
    titleLabel: 'Title (optional)',
    contentPlaceholder: 'Enter snippet or prompt… (Cmd/Ctrl+Enter to save)',
    contentLabel: 'Snippet or prompt content',
    cancel: 'Cancel',
    save: 'Save',
    undo: 'Undo',
    attach: 'Attach',
    attachTitle: 'Attach selected text or full note as next-message context',
    copy: 'Copy',
    copyTitle: 'Copy selected text or full note',
    clear: 'Clear',
    clearTitle: 'Clear scratchpad',
    confirmClear: 'Confirm',
    insert: 'Insert',
    send: 'Send',
    sending: 'Sending…',
    sendTitle: 'Send directly as a user message to the current conversation',
    pin: 'Pin',
    unpin: 'Unpin',
    pinnedTag: 'Pinned',
    edit: 'Edit',
    del: 'Delete',
    confirmDel: 'Confirm',
    copiedBadge: 'Copied',
    cardCopyTitle: 'Click to copy full text',
    loading: 'Loading…',
    saved: 'Saved',
    unsaved: 'Unsaved',
    saving: 'Saving…',
    saveFailed: 'Save failed',
    loadFailed: 'Load failed',
    connectFailed: 'Host connection failed',
    attached: 'Attached',
    attachFailed: 'Attach failed',
    sent: 'Sent',
    sendFailed: 'Send failed',
    copied: 'Copied',
    copyFailed: 'Copy failed',
    inserted: 'Inserted',
    cleared: 'Cleared',
    padEmpty: 'Scratchpad is empty',
    noContent: 'Nothing to copy',
    alreadyEmpty: 'Already empty',
    notFound: 'Item not found',
    contentRequired: 'Content cannot be empty',
    emptyClips:
      'No saved snippets or prompts yet. Click "+ New" above, or select text in the scratchpad first.',
    noMatches: 'No matching items.',
    noteContextPrefix: '[From Scratchpad]\n',
    formatChars: (n: number) => `${n} chars`,
  },
} as const;

type StatusKey =
  | 'loading'
  | 'saved'
  | 'unsaved'
  | 'saving'
  | 'saveFailed'
  | 'loadFailed'
  | 'connectFailed'
  | 'attached'
  | 'attachFailed'
  | 'sent'
  | 'sendFailed'
  | 'copied'
  | 'copyFailed'
  | 'inserted'
  | 'cleared'
  | 'padEmpty'
  | 'noContent'
  | 'alreadyEmpty'
  | 'notFound';

function detectLocale(raw?: string): Locale {
  const candidate = (raw || navigator.language || 'en').toLowerCase();
  return candidate.startsWith('zh') ? 'zh' : 'en';
}

let locale: Locale = detectLocale();

function t() {
  return STRINGS[locale];
}

const shell = document.getElementById('shell') as HTMLElement;
const topPane = document.getElementById('top-pane') as HTMLElement;
const bottomPane = document.getElementById('bottom-pane') as HTMLElement;
const padPaneTitle = document.getElementById('pad-pane-title') as HTMLSpanElement;
const padLabel = document.getElementById('pad-label') as HTMLLabelElement;
const pad = document.getElementById('pad') as HTMLTextAreaElement;
const statusPill = document.getElementById('status-pill') as HTMLSpanElement;
const statusText = document.getElementById('status-text') as HTMLSpanElement;
const charCount = document.getElementById('char-count') as HTMLSpanElement;
const undoBtn = document.getElementById('undo-btn') as HTMLButtonElement;
const attachBtn = document.getElementById('attach-btn') as HTMLButtonElement;
const copyBtn = document.getElementById('copy-btn') as HTMLButtonElement;
const clearBtn = document.getElementById('clear-btn') as HTMLButtonElement;

const splitter = document.getElementById('splitter') as HTMLDivElement;
const toggleClipsBtn = document.getElementById('toggle-clips-btn') as HTMLButtonElement;
const clipsPaneTitle = document.getElementById('clips-pane-title') as HTMLSpanElement;
const clipsCount = document.getElementById('clips-count') as HTMLSpanElement;
const addClipBtn = document.getElementById('add-clip-btn') as HTMLButtonElement;
const clipsBody = document.getElementById('clips-body') as HTMLDivElement;
const clipSearchWrap = document.getElementById('clip-search-wrap') as HTMLDivElement;
const clipSearchLabel = document.getElementById('clip-search-label') as HTMLLabelElement;
const clipSearchInput = document.getElementById('clip-search') as HTMLInputElement;
const clipEditor = document.getElementById('clip-editor') as HTMLFormElement;
const clipTitleLabel = document.getElementById('clip-title-label') as HTMLLabelElement;
const clipTitleInput = document.getElementById('clip-title-input') as HTMLInputElement;
const clipContentLabel = document.getElementById('clip-content-label') as HTMLLabelElement;
const clipContentInput = document.getElementById('clip-content-input') as HTMLTextAreaElement;
const clipEditorHint = document.getElementById('clip-editor-hint') as HTMLSpanElement;
const cancelClipBtn = document.getElementById('cancel-clip-btn') as HTMLButtonElement;
const saveClipBtn = document.getElementById('save-clip-btn') as HTMLButtonElement;
const clipsList = document.getElementById('clips-list') as HTMLDivElement;

const app = new App({ name: 'Scratchpad', version: '1.0.0' }, {});

let isComposing = false;
let dirty = false;
let saving = false;
let userEditedNote = false;
let hasUserSavedNote = false;
let activeNoteSave: Promise<boolean> | null = null;
let lastSavedContent = '';
let lastUpdatedAt: string | null = null;
let undoSnapshot: string | null = null;
let saveTimer: number | null = null;
let clearConfirmTimer: number | null = null;
let transientStatusTimer: number | null = null;
let currentStatusKey: StatusKey = 'loading';
let initialHydrated = false;

let canAttachContext = false;
let canSendMessage = false;
let sendingClipId: string | null = null;
let clips: ClipItem[] = [];
let lastClipsUpdatedAt: string | null = null;
let clipOpsInFlight = 0;
let clipOpChain: Promise<void> = Promise.resolve();
let editingClipId: string | null = null;
let searchQuery = '';
let clipsCollapsed = false;
let topRatio = 54;
let copiedClipId: string | null = null;
let copiedClipTimer: number | null = null;
let pendingDeleteId: string | null = null;
let pendingDeleteTimer: number | null = null;
const cardRefs = new Map<string, CardDomRef>();

function applyLocaleStrings() {
  const s = t();
  document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
  document.title = s.docTitle;
  topPane.setAttribute('aria-label', s.padPane);
  bottomPane.setAttribute('aria-label', s.clipsPane);
  padPaneTitle.textContent = s.padPane;
  padLabel.textContent = s.padLabel;
  pad.placeholder = s.padPlaceholder;
  undoBtn.textContent = s.undo;
  attachBtn.textContent = s.attach;
  attachBtn.title = s.attachTitle;
  copyBtn.textContent = s.copy;
  copyBtn.title = s.copyTitle;
  clearBtn.textContent = clearBtn.dataset.confirming === 'true' ? s.confirmClear : s.clear;
  clearBtn.title = s.clearTitle;
  splitter.setAttribute('aria-label', s.splitterAria);
  toggleClipsBtn.title = s.toggleClipsTitle;
  clipsPaneTitle.textContent = s.clipsPane;
  addClipBtn.textContent = s.addClip;
  addClipBtn.title = s.addClipTitle;
  clipSearchLabel.textContent = s.searchLabel;
  clipSearchInput.placeholder = s.searchPlaceholder;
  clipTitleLabel.textContent = s.titleLabel;
  clipTitleInput.placeholder = s.titlePlaceholder;
  clipContentLabel.textContent = s.contentLabel;
  clipContentInput.placeholder = s.contentPlaceholder;
  cancelClipBtn.textContent = s.cancel;
  saveClipBtn.textContent = s.save;
  if (clipEditorHint.textContent) {
    clipEditorHint.textContent = s.contentRequired;
  }
  statusText.textContent = s[currentStatusKey];
  updateCharCount();
}

function setStatus(
  state: 'idle' | 'saved' | 'dirty' | 'saving' | 'attached' | 'error',
  key: StatusKey,
  autoRevertMs?: number,
) {
  if (transientStatusTimer !== null) {
    window.clearTimeout(transientStatusTimer);
    transientStatusTimer = null;
  }
  currentStatusKey = key;
  statusPill.dataset.state = state;
  statusText.textContent = t()[key];
  if (autoRevertMs) {
    transientStatusTimer = window.setTimeout(() => {
      transientStatusTimer = null;
      if (dirty) {
        setStatus('dirty', 'unsaved');
      } else if (saving || clipOpsInFlight > 0) {
        setStatus('saving', 'saving');
      } else {
        setStatus('saved', 'saved');
      }
    }, autoRevertMs);
  }
}

function updateCharCount() {
  charCount.textContent = t().formatChars(pad.value.length);
}

function clearUndoSnapshot() {
  undoSnapshot = null;
  undoBtn.hidden = true;
}

function resetClearConfirm() {
  if (clearConfirmTimer !== null) {
    window.clearTimeout(clearConfirmTimer);
    clearConfirmTimer = null;
  }
  clearBtn.dataset.confirming = 'false';
  clearBtn.textContent = t().clear;
}

async function copyText(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const prevActive = document.activeElement as HTMLElement | null;
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('aria-hidden', 'true');
    helper.style.position = 'fixed';
    helper.style.top = '0';
    helper.style.left = '0';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } finally {
      document.body.removeChild(helper);
      prevActive?.focus({ preventScroll: true });
    }
    return ok;
  }
}

function getSelectedPadText(): string {
  const start = pad.selectionStart ?? 0;
  const end = pad.selectionEnd ?? 0;
  if (end > start) {
    return pad.value.slice(start, end);
  }
  return '';
}

function getSelectedOrAllPadText(): string {
  const selected = getSelectedPadText();
  return selected || pad.value;
}

function canHydrateFromToolResult(data: NoteAndClipsPayload): boolean {
  if (dirty || saving || isComposing || userEditedNote) {
    return false;
  }
  if (!hasUserSavedNote) {
    return true;
  }
  return (
    data.updatedAt != null &&
    (lastUpdatedAt == null || data.updatedAt > lastUpdatedAt)
  );
}

function applyNoteState(data: NoteAndClipsPayload | undefined) {
  if (!data || typeof data.content !== 'string') {
    return;
  }
  if (pad.value !== data.content) {
    pad.value = data.content;
  }
  lastSavedContent = data.content;
  lastUpdatedAt = data.updatedAt ?? null;
  dirty = false;
  userEditedNote = false;
  updateCharCount();
  if (clipOpsInFlight === 0) {
    setStatus('saved', 'saved');
  }
}

function applyClipsState(data: NoteAndClipsPayload | undefined) {
  if (!data || !Array.isArray(data.clips)) {
    return;
  }
  clips = data.clips;
  lastClipsUpdatedAt = data.clipsUpdatedAt ?? null;
  renderClips();
}

async function loadFromServer(forceUpdate = false) {
  if (!forceUpdate && (dirty || saving || clipOpsInFlight > 0 || isComposing)) {
    return;
  }
  try {
    const result = await app.callServerTool({
      name: 'app_load_note',
      arguments: {},
    });
    const data = result.structuredContent as NoteAndClipsPayload | undefined;
    if (!data) {
      return;
    }
    if (
      typeof data.content === 'string' &&
      !dirty &&
      !saving &&
      !isComposing &&
      (!forceUpdate
        ? data.updatedAt !== lastUpdatedAt || data.content !== lastSavedContent
        : !userEditedNote && (!hasUserSavedNote || data.updatedAt !== lastUpdatedAt))
    ) {
      applyNoteState(data);
    }
    if (
      Array.isArray(data.clips) &&
      clipOpsInFlight === 0 &&
      (forceUpdate || data.clipsUpdatedAt !== lastClipsUpdatedAt)
    ) {
      applyClipsState(data);
    }
    initialHydrated = true;
  } catch {
    if (!initialHydrated) {
      setStatus('error', 'loadFailed');
    }
  }
}

async function runNoteSaveLoop(): Promise<boolean> {
  saving = true;
  try {
    while (true) {
      const contentToSave = pad.value;
      if (!dirty && contentToSave === lastSavedContent) {
        if (clipOpsInFlight === 0) {
          setStatus('saved', 'saved');
        }
        return true;
      }

      setStatus('saving', 'saving');
      try {
        const result = await app.callServerTool({
          name: 'app_save_note',
          arguments: { content: contentToSave },
        });
        const data = result.structuredContent as NoteAndClipsPayload | undefined;
        lastSavedContent = contentToSave;
        lastUpdatedAt = data?.updatedAt ?? lastUpdatedAt;
        if (pad.value === contentToSave) {
          dirty = false;
          userEditedNote = false;
          hasUserSavedNote = true;
          initialHydrated = true;
          if (clipOpsInFlight === 0) {
            setStatus('saved', 'saved');
          }
          return true;
        }
        // User typed more while save was in-flight; loop once to persist latest content.
        dirty = true;
      } catch {
        dirty = true;
        setStatus('error', 'saveFailed');
        return false;
      }
    }
  } finally {
    saving = false;
    activeNoteSave = null;
  }
}

function flushSaveNote(): Promise<boolean> {
  if (saveTimer !== null) {
    window.clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (activeNoteSave) {
    return activeNoteSave;
  }
  const contentToSave = pad.value;
  if (!dirty && contentToSave === lastSavedContent) {
    if (clipOpsInFlight === 0) {
      setStatus('saved', 'saved');
    }
    return Promise.resolve(true);
  }
  activeNoteSave = runNoteSaveLoop();
  return activeNoteSave;
}

function runClipMutation(
  args: Record<string, unknown>,
  successKey?: StatusKey,
): Promise<boolean> {
  clipOpsInFlight += 1;
  setStatus('saving', 'saving');

  const task = clipOpChain.then(async () => {
    try {
      const result = await app.callServerTool({
        name: 'app_mutate_clip',
        arguments: args,
      });
      const data = result.structuredContent as NoteAndClipsPayload | undefined;
      if (data && Array.isArray(data.clips)) {
        applyClipsState(data);
      }
      if (data?.notFound) {
        setStatus('error', 'notFound', 1800);
        return false;
      }
      if (successKey) {
        setStatus('saved', successKey, 1500);
      } else if (clipOpsInFlight <= 1 && !dirty && !saving) {
        setStatus('saved', 'saved');
      }
      return true;
    } catch {
      setStatus('error', 'saveFailed');
      return false;
    } finally {
      clipOpsInFlight = Math.max(0, clipOpsInFlight - 1);
    }
  });

  clipOpChain = task.then(
    () => undefined,
    () => undefined,
  );
  return task;
}

function scheduleSave() {
  if (saveTimer !== null) {
    window.clearTimeout(saveTimer);
  }
  saveTimer = window.setTimeout(() => {
    saveTimer = null;
    if (!isComposing) {
      void flushSaveNote();
    }
  }, 350);
}

function insertIntoPad(snippet: string) {
  clearUndoSnapshot();
  const start = pad.selectionStart ?? pad.value.length;
  const end = pad.selectionEnd ?? pad.value.length;
  const isPadFocused = document.activeElement === pad;

  let nextCursor = 0;
  if (start !== end) {
    const before = pad.value.slice(0, start);
    const after = pad.value.slice(end);
    pad.value = `${before}${snippet}${after}`;
    nextCursor = before.length + snippet.length;
  } else if (pad.value.length === 0) {
    pad.value = snippet;
    nextCursor = snippet.length;
  } else if (start === 0 && !isPadFocused) {
    const sep = pad.value.endsWith('\n\n') ? '' : pad.value.endsWith('\n') ? '\n' : '\n\n';
    pad.value = `${pad.value}${sep}${snippet}`;
    nextCursor = pad.value.length;
  } else if (start === pad.value.length) {
    const needsNewline = !/[\n \t]$/.test(pad.value);
    const prefix = needsNewline ? '\n' : '';
    pad.value = `${pad.value}${prefix}${snippet}`;
    nextCursor = pad.value.length;
  } else {
    const before = pad.value.slice(0, start);
    const after = pad.value.slice(end);
    pad.value = `${before}${snippet}${after}`;
    nextCursor = before.length + snippet.length;
  }

  pad.focus();
  pad.setSelectionRange(nextCursor, nextCursor);
  dirty = true;
  userEditedNote = true;
  updateCharCount();
  setStatus('saving', 'saving');
  void flushSaveNote().then((ok) => {
    if (ok) {
      setStatus('saved', 'inserted', 1500);
    }
  });
}

function openClipEditor(clip?: ClipItem, prefillContent?: string) {
  if (clipsCollapsed) {
    setClipsCollapsed(false);
  }
  clipEditorHint.textContent = '';
  if (clip) {
    editingClipId = clip.id;
    clipTitleInput.value = clip.title;
    clipContentInput.value = clip.content;
  } else {
    editingClipId = null;
    clipTitleInput.value = '';
    clipContentInput.value = prefillContent ?? '';
  }
  clipEditor.hidden = false;
  if (!clip && prefillContent) {
    clipTitleInput.focus();
  } else {
    clipContentInput.focus();
  }
}

function closeClipEditor() {
  editingClipId = null;
  clipTitleInput.value = '';
  clipContentInput.value = '';
  clipEditorHint.textContent = '';
  clipEditor.hidden = true;
}

function saveClipFromEditor() {
  const content = clipContentInput.value;
  if (!content.trim()) {
    clipEditorHint.textContent = t().contentRequired;
    clipContentInput.focus();
    return;
  }
  const title = clipTitleInput.value.trim();
  const targetId = editingClipId;
  closeClipEditor();

  if (targetId) {
    void runClipMutation(
      { action: 'update', id: targetId, title, content },
      'saved',
    );
  } else {
    void runClipMutation(
      { action: 'add', title, content, pinned: false },
      'saved',
    );
  }
}

function setClipsCollapsed(collapsed: boolean) {
  clipsCollapsed = collapsed;
  shell.dataset.clipsCollapsed = collapsed ? 'true' : 'false';
  toggleClipsBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  clipsBody.hidden = collapsed;
  splitter.hidden = collapsed;
}

function setTopRatio(percent: number) {
  const clamped = Math.max(20, Math.min(82, Math.round(percent)));
  topRatio = clamped;
  document.documentElement.style.setProperty('--top-ratio', `${clamped}%`);
  splitter.setAttribute('aria-valuenow', String(clamped));
}

function getSortedFilteredClips(): ClipItem[] {
  const q = searchQuery.trim().toLowerCase();
  const indexed = clips.map((item, idx) => ({ item, idx }));
  indexed.sort((a, b) => {
    if (a.item.pinned !== b.item.pinned) {
      return a.item.pinned ? -1 : 1;
    }
    return a.idx - b.idx;
  });

  return indexed
    .map((entry) => entry.item)
    .filter((item) => {
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q)
      );
    });
}

function splitDisplayTitleAndPreview(item: ClipItem): { title: string; preview: string } {
  const lines = item.content.split(/\r?\n/);
  const firstNonEmpty = lines.find((line) => line.trim().length > 0)?.trim() ?? item.content.trim();
  if (item.title.trim()) {
    return {
      title: item.title.trim(),
      preview: item.content,
    };
  }
  const firstIdx = lines.findIndex((line) => line.trim().length > 0);
  const rest = lines
    .slice(firstIdx + 1)
    .join('\n')
    .trim();
  return {
    title: firstNonEmpty,
    preview: rest,
  };
}

function syncCopiedFlagInPlace(nextCopiedId: string | null) {
  if (copiedClipId && copiedClipId !== nextCopiedId) {
    const prevRef = cardRefs.get(copiedClipId);
    prevRef?.headerRow.querySelector('.clip-copied-flag')?.remove();
  }
  copiedClipId = nextCopiedId;
  if (nextCopiedId) {
    const ref = cardRefs.get(nextCopiedId);
    if (ref && !ref.headerRow.querySelector('.clip-copied-flag')) {
      const copiedEl = document.createElement('span');
      copiedEl.className = 'clip-copied-flag';
      copiedEl.textContent = t().copiedBadge;
      ref.headerRow.appendChild(copiedEl);
    }
  }
}

function syncPendingDeleteInPlace(nextDeleteId: string | null) {
  if (pendingDeleteId && pendingDeleteId !== nextDeleteId) {
    const prevRef = cardRefs.get(pendingDeleteId);
    if (prevRef) {
      prevRef.delBtn.dataset.confirming = 'false';
      prevRef.delBtn.textContent = t().del;
    }
  }
  pendingDeleteId = nextDeleteId;
  if (nextDeleteId) {
    const ref = cardRefs.get(nextDeleteId);
    if (ref) {
      ref.delBtn.dataset.confirming = 'true';
      ref.delBtn.textContent = t().confirmDel;
    }
  }
}

function syncSendButtonsInPlace() {
  const s = t();
  for (const [id, ref] of cardRefs.entries()) {
    if (!ref.sendBtn) continue;
    ref.sendBtn.disabled = sendingClipId !== null;
    ref.sendBtn.textContent = sendingClipId === id ? s.sending : s.send;
  }
}

async function handleCopyClip(item: ClipItem) {
  const ok = await copyText(item.content);
  if (ok) {
    syncCopiedFlagInPlace(item.id);
    if (copiedClipTimer !== null) {
      window.clearTimeout(copiedClipTimer);
    }
    copiedClipTimer = window.setTimeout(() => {
      copiedClipTimer = null;
      syncCopiedFlagInPlace(null);
    }, 1400);
    setStatus('saved', 'copied', 1400);
  } else {
    setStatus('error', 'copyFailed', 1500);
  }
}

function renderClips() {
  const s = t();
  clipsCount.textContent = String(clips.length);
  clipSearchWrap.hidden = clips.length < 4;
  if (clips.length < 4 && searchQuery) {
    searchQuery = '';
    clipSearchInput.value = '';
  }

  const visible = getSortedFilteredClips();
  const fragment = document.createDocumentFragment();
  cardRefs.clear();

  if (visible.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'clips-empty';
    empty.textContent = clips.length === 0 ? s.emptyClips : s.noMatches;
    fragment.appendChild(empty);
    clipsList.replaceChildren(fragment);
    return;
  }

  for (const item of visible) {
    const card = document.createElement('article');
    card.className = 'clip-card';
    card.setAttribute('role', 'listitem');
    card.dataset.pinned = item.pinned ? 'true' : 'false';

    const mainBtn = document.createElement('button');
    mainBtn.type = 'button';
    mainBtn.className = 'clip-main';
    mainBtn.title = s.cardCopyTitle;
    mainBtn.addEventListener('click', () => {
      void handleCopyClip(item);
    });

    const headerRow = document.createElement('div');
    headerRow.className = 'clip-header-row';

    if (item.pinned) {
      const pinTag = document.createElement('span');
      pinTag.className = 'clip-pin-tag';
      pinTag.textContent = s.pinnedTag;
      headerRow.appendChild(pinTag);
    }

    const { title, preview } = splitDisplayTitleAndPreview(item);
    const titleEl = document.createElement('span');
    titleEl.className = 'clip-title';
    titleEl.textContent = title;
    headerRow.appendChild(titleEl);

    if (copiedClipId === item.id) {
      const copiedEl = document.createElement('span');
      copiedEl.className = 'clip-copied-flag';
      copiedEl.textContent = s.copiedBadge;
      headerRow.appendChild(copiedEl);
    }

    mainBtn.appendChild(headerRow);

    if (preview) {
      const previewEl = document.createElement('div');
      previewEl.className = 'clip-preview';
      previewEl.textContent = preview;
      mainBtn.appendChild(previewEl);
    }

    card.appendChild(mainBtn);

    const actions = document.createElement('div');
    actions.className = 'clip-actions';

    const makeBtn = (label: string, extraClass: string, onClick: () => void) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `clip-btn ${extraClass}`.trim();
      btn.textContent = label;
      btn.addEventListener('click', onClick);
      return btn;
    };

    actions.appendChild(
      makeBtn(s.copy, '', () => {
        void handleCopyClip(item);
      }),
    );

    actions.appendChild(
      makeBtn(s.insert, '', () => {
        insertIntoPad(item.content);
      }),
    );

    let sendBtn: HTMLButtonElement | undefined;
    if (canSendMessage) {
      const isSendingThis = sendingClipId === item.id;
      sendBtn = makeBtn(isSendingThis ? s.sending : s.send, 'clip-btn-send', async () => {
        if (sendingClipId !== null) {
          return;
        }
        sendingClipId = item.id;
        syncSendButtonsInPlace();
        try {
          const res = await app.sendMessage({
            role: 'user',
            content: [{ type: 'text', text: item.content }],
          });
          if (res?.isError) {
            setStatus('error', 'sendFailed', 1800);
          } else {
            setStatus('attached', 'sent', 1800);
          }
        } catch {
          setStatus('error', 'sendFailed', 1800);
        } finally {
          sendingClipId = null;
          syncSendButtonsInPlace();
        }
      });
      sendBtn.disabled = sendingClipId !== null;
      sendBtn.title = s.sendTitle;
      actions.appendChild(sendBtn);
    }

    if (canAttachContext) {
      actions.appendChild(
        makeBtn(s.attach, '', async () => {
          try {
            await app.updateModelContext({
              content: [{ type: 'text', text: item.content }],
            });
            setStatus('attached', 'attached', 1800);
          } catch {
            setStatus('error', 'attachFailed', 1800);
          }
        }),
      );
    }

    const pinBtn = makeBtn(item.pinned ? s.unpin : s.pin, 'clip-btn-pin', () => {
      void runClipMutation({ action: 'toggle_pin', id: item.id });
    });
    pinBtn.dataset.pinned = item.pinned ? 'true' : 'false';
    actions.appendChild(pinBtn);

    actions.appendChild(
      makeBtn(s.edit, '', () => {
        openClipEditor(item);
      }),
    );

    const isConfirmingDel = pendingDeleteId === item.id;
    const delBtn = makeBtn(isConfirmingDel ? s.confirmDel : s.del, 'clip-btn-del', () => {
      if (pendingDeleteId !== item.id) {
        if (pendingDeleteTimer !== null) {
          window.clearTimeout(pendingDeleteTimer);
        }
        syncPendingDeleteInPlace(item.id);
        pendingDeleteTimer = window.setTimeout(() => {
          pendingDeleteTimer = null;
          syncPendingDeleteInPlace(null);
        }, 3000);
        return;
      }

      if (pendingDeleteTimer !== null) {
        window.clearTimeout(pendingDeleteTimer);
        pendingDeleteTimer = null;
      }
      pendingDeleteId = null;
      if (editingClipId === item.id) {
        closeClipEditor();
      }
      void runClipMutation({ action: 'delete', id: item.id });
    });
    delBtn.dataset.confirming = isConfirmingDel ? 'true' : 'false';
    actions.appendChild(delBtn);

    cardRefs.set(item.id, { headerRow, sendBtn, delBtn });
    card.appendChild(actions);
    fragment.appendChild(card);
  }

  clipsList.replaceChildren(fragment);
}

function applyHostContext(ctx: ReturnType<typeof app.getHostContext>) {
  if (!ctx) return;
  if (ctx.theme) {
    applyDocumentTheme(ctx.theme);
  }
  if (ctx.styles?.variables) {
    applyHostStyleVariables(ctx.styles.variables);
  }
  const nextLocale = detectLocale(ctx.locale);
  if (nextLocale !== locale) {
    locale = nextLocale;
    applyLocaleStrings();
    renderClips();
  }
}

// Register SDK handlers before connect() so no notification is missed.
app.ontoolinput = () => {
  if (!initialHydrated) {
    setStatus('idle', 'loading');
  }
};

app.ontoolresult = (result) => {
  const data = result.structuredContent as NoteAndClipsPayload | undefined;
  if (data?.truncated) {
    void loadFromServer(true);
    return;
  }
  if (data) {
    if (typeof data.content === 'string') {
      if (canHydrateFromToolResult(data)) {
        applyNoteState(data);
      }
      initialHydrated = true;
    }
    if (Array.isArray(data.clips)) {
      if (clipOpsInFlight === 0) {
        applyClipsState(data);
      }
      initialHydrated = true;
    }
  }
};

app.onhostcontextchanged = (ctx) => {
  applyHostContext(ctx);
};

pad.addEventListener('compositionstart', () => {
  isComposing = true;
});

pad.addEventListener('compositionend', () => {
  isComposing = false;
  dirty = true;
  userEditedNote = true;
  updateCharCount();
  setStatus('dirty', 'unsaved');
  scheduleSave();
});

pad.addEventListener('input', () => {
  clearUndoSnapshot();
  resetClearConfirm();
  dirty = true;
  userEditedNote = true;
  updateCharCount();
  setStatus('dirty', 'unsaved');
  if (!isComposing) {
    scheduleSave();
  }
});

pad.addEventListener('keydown', (event) => {
  if (event.isComposing || event.keyCode === 229) {
    return;
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    void flushSaveNote();
  }
});

pad.addEventListener('blur', () => {
  if (dirty && !isComposing) {
    void flushSaveNote();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (dirty && !isComposing) {
      void flushSaveNote();
    }
  } else {
    void loadFromServer(false);
  }
});

window.addEventListener('focus', () => {
  void loadFromServer(false);
});

window.addEventListener('pagehide', () => {
  if (dirty) {
    void flushSaveNote();
  }
});

attachBtn.addEventListener('click', async () => {
  const text = getSelectedOrAllPadText().trim();
  if (!text) {
    setStatus('idle', 'padEmpty', 1500);
    return;
  }
  try {
    await app.updateModelContext({
      content: [
        {
          type: 'text',
          text: `${t().noteContextPrefix}${text}`,
        },
      ],
    });
    setStatus('attached', 'attached', 2000);
  } catch {
    setStatus('error', 'attachFailed', 2000);
  }
});

copyBtn.addEventListener('click', async () => {
  const text = getSelectedOrAllPadText();
  if (!text) {
    setStatus('idle', 'noContent', 1500);
    return;
  }
  const ok = await copyText(text);
  setStatus(ok ? 'saved' : 'error', ok ? 'copied' : 'copyFailed', 1500);
});

clearBtn.addEventListener('click', () => {
  if (pad.value.length === 0) {
    setStatus('idle', 'alreadyEmpty', 1500);
    return;
  }
  if (clearBtn.dataset.confirming !== 'true') {
    clearBtn.dataset.confirming = 'true';
    clearBtn.textContent = t().confirmClear;
    clearConfirmTimer = window.setTimeout(() => {
      resetClearConfirm();
    }, 3000);
    return;
  }

  resetClearConfirm();
  undoSnapshot = pad.value;
  undoBtn.hidden = false;
  pad.value = '';
  dirty = true;
  userEditedNote = true;
  updateCharCount();
  void flushSaveNote().then((ok) => {
    if (ok && pad.value === '') {
      setStatus('saved', 'cleared', 2500);
    }
  });
});

undoBtn.addEventListener('click', () => {
  if (undoSnapshot === null) {
    return;
  }
  pad.value = undoSnapshot;
  clearUndoSnapshot();
  dirty = true;
  userEditedNote = true;
  updateCharCount();
  void flushSaveNote();
});

toggleClipsBtn.addEventListener('click', () => {
  setClipsCollapsed(!clipsCollapsed);
});

addClipBtn.addEventListener('click', () => {
  const selectedFromPad = getSelectedPadText().trim();
  openClipEditor(undefined, selectedFromPad || undefined);
});

cancelClipBtn.addEventListener('click', () => {
  closeClipEditor();
});

clipEditor.addEventListener('submit', (event) => {
  event.preventDefault();
  saveClipFromEditor();
});

clipContentInput.addEventListener('keydown', (event) => {
  if (event.isComposing || event.keyCode === 229) {
    return;
  }
  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
    event.preventDefault();
    saveClipFromEditor();
  } else if (event.key === 'Escape') {
    event.preventDefault();
    closeClipEditor();
  }
});

clipTitleInput.addEventListener('keydown', (event) => {
  if (event.isComposing || event.keyCode === 229) {
    return;
  }
  if (event.key === 'Escape') {
    event.preventDefault();
    closeClipEditor();
  }
});

clipSearchInput.addEventListener('input', () => {
  searchQuery = clipSearchInput.value;
  renderClips();
});

let draggingSplitter = false;

splitter.addEventListener('pointerdown', (event) => {
  if (clipsCollapsed) return;
  draggingSplitter = true;
  splitter.classList.add('dragging');
  splitter.setPointerCapture(event.pointerId);
});

splitter.addEventListener('pointermove', (event) => {
  if (!draggingSplitter) return;
  const rect = shell.getBoundingClientRect();
  if (rect.height <= 0) return;
  const ratio = ((event.clientY - rect.top) / rect.height) * 100;
  setTopRatio(ratio);
});

const stopSplitterDrag = (event: PointerEvent) => {
  if (!draggingSplitter) return;
  draggingSplitter = false;
  splitter.classList.remove('dragging');
  if (splitter.hasPointerCapture(event.pointerId)) {
    splitter.releasePointerCapture(event.pointerId);
  }
};

splitter.addEventListener('pointerup', stopSplitterDrag);
splitter.addEventListener('pointercancel', stopSplitterDrag);

splitter.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowUp') {
    event.preventDefault();
    setTopRatio(topRatio - 5);
  } else if (event.key === 'ArrowDown') {
    event.preventDefault();
    setTopRatio(topRatio + 5);
  }
});

async function init() {
  applyLocaleStrings();
  renderClips();
  try {
    await app.connect();
    applyHostContext(app.getHostContext());
    const caps = app.getHostCapabilities();
    canAttachContext = Boolean(caps?.updateModelContext);
    canSendMessage = Boolean(caps?.message);
    attachBtn.hidden = !canAttachContext;
    renderClips();

    window.setTimeout(() => {
      if (!initialHydrated) {
        void loadFromServer(true);
      }
    }, 30);
  } catch {
    setStatus('error', 'connectFailed');
  }
}

void init();
