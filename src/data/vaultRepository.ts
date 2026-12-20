import {
  DEFAULT_DAILY_FOLDER_NAME,
  DAILY_NOTE_LABEL,
  dayKey,
  todayCalendarDay,
} from '../daily/dailyNotesEngine';
import {
  extractReminderIsoDates,
} from '../markdown/markdownDateEngine';
import {
  stripMarkdownForPreview,
} from '../markdown/markdownFormatEngine';
import {
  parseNoteDocument,
  serializeNoteDocument,
  syncReminderLabel,
} from '../markdown/noteLabelParser';
import {
  DEFAULT_TEMPLATE_FOLDER_NAME,
  STARTER_DAILY_JOURNAL_TITLE,
  addTemplateLabelIfMissing,
  buildStarterDailyJournalContent,
  isTemplateFolderName,
} from '../markdown/templateNotesEngine';
import {
  countBacklinkMentions,
  extractBacklinkContexts,
  findWikiLinks,
  normalizeWikiTitle,
  rewriteWikiLinksForRename,
} from '../markdown/wikiLinkEngine';
import { buildMindMapFromBodies, type MindMapGraph } from '../mindmap/mindMapEngine';
import { buildTableRows } from '../table/tableEngine';
import {
  type BacklinkMention,
  type BreadcrumbItem,
  type FolderContents,
  type FolderRef,
  type MoveFolderTarget,
  type NoteRef,
  type NoteTableRow,
  type OutgoingLinkItem,
  type ResolvedDailyFolder,
  type ResolvedTemplateFolder,
  type VaultSource,
} from './vaultModels';
import {
  getDailyNotesFolderForVault,
  loadActiveVaultId,
  recordRecentExternalVault,
  saveActiveVaultId,
  saveDailyNotesFolderForVault,
  vaultPreferenceKey,
} from './vaultPreferences';

export const LOCAL_ROOT_ID = 'root';

interface LocalFolderRecord {
  id: string; // e.g., "root" or "Daily Notes" or "Projects/Alpha"
  name: string;
  parentId: string;
  lastModified: number;
}

interface LocalNoteRecord {
  id: string; // e.g., "Welcome.md" or "Templates/Daily Journal.md"
  parentFolderId: string;
  fileName: string;
  content: string;
  lastModified: number;
  sizeBytes: number;
}

interface DirHandleRecord {
  id: string;
  displayName: string;
  providerLabel: string;
  handle: FileSystemDirectoryHandle;
}

interface VaultBackupPayload {
  format: 'folio-vault-backup-v1';
  exportedAt: string;
  vaultName: string;
  folders: Array<{ path: string; lastModified: number }>;
  notes: Array<{ path: string; content: string; lastModified: number }>;
}

const DB_NAME = 'folio_vault_db_v1';
const DB_VERSION = 1;
const STORE_FOLDERS = 'local_folders';
const STORE_NOTES = 'local_notes';
const STORE_HANDLES = 'dir_handles';

function byteLength(str: string): number {
  return new TextEncoder().encode(str).length;
}

function sanitizeFileSegment(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\.+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || 'Untitled';
}

function stripMdExtension(fileName: string): string {
  return fileName.replace(/\.(md|markdown)$/i, '');
}

function isMarkdownFileName(name: string): boolean {
  return /\.(md|markdown)$/i.test(name);
}

function joinRelPath(parentId: string, name: string): string {
  return parentId === LOCAL_ROOT_ID ? name : `${parentId}/${name}`;
}

function parentIdOfPath(relPath: string): string {
  if (relPath === LOCAL_ROOT_ID) return LOCAL_ROOT_ID;
  const idx = relPath.lastIndexOf('/');
  return idx === -1 ? LOCAL_ROOT_ID : relPath.slice(0, idx);
}

function baseNameOfPath(relPath: string): string {
  if (relPath === LOCAL_ROOT_ID) return 'Device Vault';
  const idx = relPath.lastIndexOf('/');
  return idx === -1 ? relPath : relPath.slice(idx + 1);
}

// Type guard for File System Access API
export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && typeof (window as unknown as Record<string, unknown>).showDirectoryPicker === 'function';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_FOLDERS)) {
        db.createObjectStore(STORE_FOLDERS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_NOTES)) {
        db.createObjectStore(STORE_NOTES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_HANDLES)) {
        db.createObjectStore(STORE_HANDLES, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAll<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(db: IDBDatabase, storeName: string, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut<T>(db: IDBDatabase, storeName: string, value: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(db: IDBDatabase, storeName: string, key: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

interface DirectoryPermissionHandle extends FileSystemDirectoryHandle {
  queryPermission?: (desc: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (desc: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
}

async function ensureDirectoryPermission(handle: DirectoryPermissionHandle): Promise<boolean> {
  try {
    if (handle.queryPermission) {
      const state = await handle.queryPermission({ mode: 'readwrite' });
      if (state === 'granted') return true;
    }
    if (handle.requestPermission) {
      const state = await handle.requestPermission({ mode: 'readwrite' });
      return state === 'granted';
    }
    return true;
  } catch {
    return false;
  }
}

async function listDirEntries(handle: FileSystemDirectoryHandle): Promise<Array<[string, FileSystemHandle]>> {
  const out: Array<[string, FileSystemHandle]> = [];
  const dh = handle as DirectoryPermissionHandle;
  if (dh.entries) {
    for await (const entry of dh.entries()) {
      out.push(entry);
    }
  }
  return out;
}

async function getSubDirHandle(
  root: FileSystemDirectoryHandle,
  relPath: string,
  create = false
): Promise<FileSystemDirectoryHandle> {
  if (!relPath || relPath === LOCAL_ROOT_ID) return root;
  const parts = relPath.split('/').filter(Boolean);
  let cur = root;
  for (const part of parts) {
    cur = await cur.getDirectoryHandle(part, { create });
  }
  return cur;
}

export class VaultRepository {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private activeSource: VaultSource = { kind: 'local', displayName: 'Device Vault' };
  private activeDirHandle: FileSystemDirectoryHandle | null = null;
  private memoryFolders = new Map<string, LocalFolderRecord>();
  private memoryNotes = new Map<string, LocalNoteRecord>();
  private usingMemoryFallback = false;

  private async getDb(): Promise<IDBDatabase | null> {
    if (this.usingMemoryFallback) return null;
    try {
      if (!this.dbPromise) this.dbPromise = openDb();
      return await this.dbPromise;
    } catch {
      this.usingMemoryFallback = true;
      return null;
    }
  }

  getActiveSource(): VaultSource {
    return this.activeSource;
  }

  getVaultKey(): string {
    return vaultPreferenceKey(this.activeSource);
  }

  async initializeVault(): Promise<VaultSource> {
    const db = await this.getDb();
    const lastVaultId = loadActiveVaultId();

    if (db && lastVaultId && lastVaultId !== LOCAL_ROOT_ID) {
      const rec = await idbGet<DirHandleRecord>(db, STORE_HANDLES, lastVaultId);
      if (rec) {
        try {
          const perm = (rec.handle as DirectoryPermissionHandle).queryPermission
            ? await (rec.handle as DirectoryPermissionHandle).queryPermission!({ mode: 'readwrite' })
            : 'granted';
          if (perm === 'granted') {
            this.activeDirHandle = rec.handle;
            this.activeSource = {
              kind: 'directory',
              id: rec.id,
              displayName: rec.displayName,
              providerLabel: rec.providerLabel,
            };
            return this.activeSource;
          }
        } catch {
          // Fall back to Device Vault without breaking boot
        }
      }
    }

    this.activeDirHandle = null;
    this.activeSource = { kind: 'local', displayName: 'Device Vault' };
    saveActiveVaultId(null);
    return this.activeSource;
  }

  async switchToLocalVault(): Promise<VaultSource> {
    this.activeDirHandle = null;
    this.activeSource = { kind: 'local', displayName: 'Device Vault' };
    saveActiveVaultId(null);
    return this.activeSource;
  }

  async connectDirectoryVault(): Promise<VaultSource> {
    if (!supportsDirectoryPicker()) {
      throw new Error('Folder linking is supported in Chromium browsers (Chrome, Edge, Brave). Use Import/Export on other browsers.');
    }
    const picker = (window as unknown as {
      showDirectoryPicker: (opts: { mode: 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
    }).showDirectoryPicker;
    const handle = await picker({ mode: 'readwrite' });
    const id = `dir-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const displayName = handle.name || 'Linked Folder';
    const providerLabel = 'Local / Synced Folder';

    const db = await this.getDb();
    if (db) {
      await idbPut<DirHandleRecord>(db, STORE_HANDLES, { id, displayName, providerLabel, handle });
    }
    recordRecentExternalVault({ id, displayName, providerLabel, lastUsedMillis: Date.now() });
    saveActiveVaultId(id);

    this.activeDirHandle = handle;
    this.activeSource = { kind: 'directory', id, displayName, providerLabel };
    return this.activeSource;
  }

  async openRecentDirectoryVault(id: string): Promise<VaultSource> {
    const db = await this.getDb();
    if (!db) throw new Error('Stored folder handles are unavailable in this browser.');
    const rec = await idbGet<DirHandleRecord>(db, STORE_HANDLES, id);
    if (!rec) throw new Error('That folder link is no longer available. Please link it again.');
    const granted = await ensureDirectoryPermission(rec.handle as DirectoryPermissionHandle);
    if (!granted) throw new Error('Permission to access that folder was declined.');

    recordRecentExternalVault({
      id: rec.id,
      displayName: rec.displayName,
      providerLabel: rec.providerLabel,
      lastUsedMillis: Date.now(),
    });
    saveActiveVaultId(rec.id);
    this.activeDirHandle = rec.handle;
    this.activeSource = {
      kind: 'directory',
      id: rec.id,
      displayName: rec.displayName,
      providerLabel: rec.providerLabel,
    };
    return this.activeSource;
  }

  getRootBreadcrumb(): BreadcrumbItem {
    return { folderId: LOCAL_ROOT_ID, name: this.activeSource.displayName };
  }

  private async getAllLocalFolders(): Promise<LocalFolderRecord[]> {
    const db = await this.getDb();
    if (!db) return Array.from(this.memoryFolders.values());
    return idbGetAll<LocalFolderRecord>(db, STORE_FOLDERS);
  }

  private async getAllLocalNotes(): Promise<LocalNoteRecord[]> {
    const db = await this.getDb();
    if (!db) return Array.from(this.memoryNotes.values());
    return idbGetAll<LocalNoteRecord>(db, STORE_NOTES);
  }

  private async putLocalFolder(rec: LocalFolderRecord): Promise<void> {
    const db = await this.getDb();
    if (!db) {
      this.memoryFolders.set(rec.id, rec);
      return;
    }
    await idbPut(db, STORE_FOLDERS, rec);
  }

  private async deleteLocalFolderRecord(id: string): Promise<void> {
    const db = await this.getDb();
    if (!db) {
      this.memoryFolders.delete(id);
      return;
    }
    await idbDelete(db, STORE_FOLDERS, id);
  }

  private async putLocalNote(rec: LocalNoteRecord): Promise<void> {
    const db = await this.getDb();
    if (!db) {
      this.memoryNotes.set(rec.id, rec);
      return;
    }
    await idbPut(db, STORE_NOTES, rec);
  }

  private async getLocalNote(id: string): Promise<LocalNoteRecord | undefined> {
    const db = await this.getDb();
    if (!db) return this.memoryNotes.get(id);
    return idbGet<LocalNoteRecord>(db, STORE_NOTES, id);
  }

  private async deleteLocalNoteRecord(id: string): Promise<void> {
    const db = await this.getDb();
    if (!db) {
      this.memoryNotes.delete(id);
      return;
    }
    await idbDelete(db, STORE_NOTES, id);
  }

  private noteRecordToRef(
    id: string,
    fileName: string,
    parentFolderId: string,
    content: string,
    lastModified: number,
    sizeBytes: number,
    preparsed?: ReturnType<typeof parseNoteDocument>
  ): NoteRef {
    const parsed = preparsed ?? parseNoteDocument(content);
    const folderDisplayName =
      parentFolderId === LOCAL_ROOT_ID ? this.activeSource.displayName : baseNameOfPath(parentFolderId);
    return {
      id,
      title: stripMdExtension(fileName),
      fileName,
      parentFolderId,
      folderDisplayName,
      previewSnippet: stripMarkdownForPreview(parsed.body),
      lastModified,
      sizeBytes,
      labels: parsed.labels,
      createdDate: parsed.createdDate,
      reminderDates: extractReminderIsoDates(parsed.body),
    };
  }

  buildBreadcrumbs(folderId: string): BreadcrumbItem[] {
    const root = this.getRootBreadcrumb();
    if (!folderId || folderId === LOCAL_ROOT_ID) return [root];
    const parts = folderId.split('/').filter(Boolean);
    const crumbs: BreadcrumbItem[] = [root];
    let acc = '';
    for (const part of parts) {
      acc = acc ? `${acc}/${part}` : part;
      crumbs.push({ folderId: acc, name: part });
    }
    return crumbs;
  }

  async resolveValidFolderId(preferredFolderId: string | null | undefined): Promise<string> {
    const clean = (preferredFolderId ?? '').trim();
    if (!clean || clean === LOCAL_ROOT_ID) return LOCAL_ROOT_ID;

    if (this.activeSource.kind === 'directory' && this.activeDirHandle) {
      try {
        await getSubDirHandle(this.activeDirHandle, clean, false);
        return clean;
      } catch {
        return LOCAL_ROOT_ID;
      }
    }

    const folders = await this.getAllLocalFolders();
    return folders.some((f) => f.id === clean) ? clean : LOCAL_ROOT_ID;
  }

  async loadFolderContents(folderId: string): Promise<FolderContents> {
    const validId = await this.resolveValidFolderId(folderId);
    const breadcrumbs = this.buildBreadcrumbs(validId);
    const currentFolder = breadcrumbs[breadcrumbs.length - 1];

    if (this.activeSource.kind === 'directory' && this.activeDirHandle) {
      const dir = await getSubDirHandle(this.activeDirHandle, validId, false);
      const entries = await listDirEntries(dir);
      const folders: FolderRef[] = [];
      const notes: NoteRef[] = [];

      for (const [name, handle] of entries) {
        if (name.startsWith('.')) continue;
        if (handle.kind === 'directory') {
          const id = joinRelPath(validId, name);
          let itemCount = 0;
          try {
            const subEntries = await listDirEntries(handle as FileSystemDirectoryHandle);
            itemCount = subEntries.filter(([n, h]) => !n.startsWith('.') && (h.kind === 'directory' || isMarkdownFileName(n))).length;
          } catch {
            itemCount = 0;
          }
          folders.push({
            id,
            name,
            parentId: validId,
            relativePath: id,
            itemCount,
            lastModified: Date.now(),
          });
        } else if (handle.kind === 'file' && isMarkdownFileName(name)) {
          const file = await (handle as FileSystemFileHandle).getFile();
          const content = await file.text();
          notes.push(
            this.noteRecordToRef(
              joinRelPath(validId, name),
              name,
              validId,
              content,
              file.lastModified,
              file.size
            )
          );
        }
      }

      folders.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
      notes.sort((a, b) => b.lastModified - a.lastModified);
      return { currentFolder, breadcrumbs, folders, notes };
    }

    const allFolders = await this.getAllLocalFolders();
    const allNotes = await this.getAllLocalNotes();

    const childFolders: FolderRef[] = allFolders
      .filter((f) => f.parentId === validId)
      .map((f) => {
        const subCount =
          allFolders.filter((sf) => sf.parentId === f.id).length +
          allNotes.filter((sn) => sn.parentFolderId === f.id).length;
        return {
          id: f.id,
          name: f.name,
          parentId: f.parentId,
          relativePath: f.id,
          itemCount: subCount,
          lastModified: f.lastModified,
        };
      })
      .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));

    const childNotes: NoteRef[] = allNotes
      .filter((n) => n.parentFolderId === validId)
      .map((n) => this.noteRecordToRef(n.id, n.fileName, n.parentFolderId, n.content, n.lastModified, n.sizeBytes))
      .sort((a, b) => b.lastModified - a.lastModified);

    return { currentFolder, breadcrumbs, folders: childFolders, notes: childNotes };
  }

  private async collectAllDirectoryNotesAndFolders(): Promise<{
    folders: FolderRef[];
    notes: NoteRef[];
    bodies: Map<string, string>;
  }> {
    const folders: FolderRef[] = [];
    const notes: NoteRef[] = [];
    const bodies = new Map<string, string>();

    if (this.activeSource.kind === 'directory' && this.activeDirHandle) {
      const walk = async (dir: FileSystemDirectoryHandle, relParent: string) => {
        const entries = await listDirEntries(dir);
        for (const [name, handle] of entries) {
          if (name.startsWith('.')) continue;
          const relPath = joinRelPath(relParent, name);
          if (handle.kind === 'directory') {
            folders.push({
              id: relPath,
              name,
              parentId: relParent,
              relativePath: relPath,
              itemCount: null,
              lastModified: Date.now(),
            });
            await walk(handle as FileSystemDirectoryHandle, relPath);
          } else if (handle.kind === 'file' && isMarkdownFileName(name)) {
            const file = await (handle as FileSystemFileHandle).getFile();
            const content = await file.text();
            const parsed = parseNoteDocument(content);
            bodies.set(relPath, parsed.body);
            notes.push(this.noteRecordToRef(relPath, name, relParent, content, file.lastModified, file.size, parsed));
          }
        }
      };
      await walk(this.activeDirHandle, LOCAL_ROOT_ID);
      return { folders, notes, bodies };
    }

    const [allFolders, allNotes] = await Promise.all([
      this.getAllLocalFolders(),
      this.getAllLocalNotes(),
    ]);
    for (const f of allFolders) {
      folders.push({
        id: f.id,
        name: f.name,
        parentId: f.parentId,
        relativePath: f.id,
        itemCount: null,
        lastModified: f.lastModified,
      });
    }
    for (const n of allNotes) {
      const parsed = parseNoteDocument(n.content);
      bodies.set(n.id, parsed.body);
      notes.push(this.noteRecordToRef(n.id, n.fileName, n.parentFolderId, n.content, n.lastModified, n.sizeBytes, parsed));
    }
    return { folders, notes, bodies };
  }

  private buildMoveTargets(folders: FolderRef[]): MoveFolderTarget[] {
    const byParent = new Map<string, FolderRef[]>();
    for (const f of folders) {
      const list = byParent.get(f.parentId);
      if (list) list.push(f);
      else byParent.set(f.parentId, [f]);
    }
    for (const [, list] of byParent) {
      list.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
    }

    const out: MoveFolderTarget[] = [{ folderId: LOCAL_ROOT_ID, displayName: this.activeSource.displayName, depth: 0 }];
    const dfs = (parentId: string, depth: number) => {
      const children = byParent.get(parentId) ?? [];
      for (const child of children) {
        out.push({ folderId: child.id, displayName: child.name, depth });
        dfs(child.id, depth + 1);
      }
    };
    dfs(LOCAL_ROOT_ID, 1);
    return out;
  }

  private computeBacklinkCounts(notes: NoteRef[], bodies: Map<string, string>): Map<string, number> {
    const byNorm = new Map<string, string[]>();
    for (const n of notes) {
      const norm = normalizeWikiTitle(n.title);
      if (!norm) continue;
      const list = byNorm.get(norm);
      if (list) list.push(n.id);
      else byNorm.set(norm, [n.id]);
    }
    const counts = new Map<string, number>();
    for (const src of notes) {
      const body = bodies.get(src.id) ?? '';
      if (!body.includes('[[')) continue;
      const seenTargets = new Set<string>();
      for (const link of findWikiLinks(body)) {
        const targets = byNorm.get(normalizeWikiTitle(link.targetTitle)) ?? [];
        for (const tid of targets) {
          if (tid === src.id || seenTargets.has(tid)) continue;
          seenTargets.add(tid);
          counts.set(tid, (counts.get(tid) ?? 0) + 1);
        }
      }
    }
    return counts;
  }

  async loadVaultSummary(): Promise<{
    allNotes: NoteRef[];
    backlinkCounts: Map<string, number>;
    moveTargets: MoveFolderTarget[];
  }> {
    const { folders, notes, bodies } = await this.collectAllDirectoryNotesAndFolders();
    const sortedNotes = [...notes].sort((a, b) => b.lastModified - a.lastModified);
    return {
      allNotes: sortedNotes,
      backlinkCounts: this.computeBacklinkCounts(sortedNotes, bodies),
      moveTargets: this.buildMoveTargets(folders),
    };
  }

  async listAllVaultNotes(): Promise<NoteRef[]> {
    const { notes } = await this.collectAllDirectoryNotesAndFolders();
    return notes.sort((a, b) => b.lastModified - a.lastModified);
  }

  async loadAllMoveTargets(): Promise<MoveFolderTarget[]> {
    const { folders } = await this.collectAllDirectoryNotesAndFolders();
    return this.buildMoveTargets(folders);
  }

  async createFolder(parentFolderId: string, rawName: string): Promise<FolderRef> {
    const name = sanitizeFileSegment(rawName);
    const validParent = await this.resolveValidFolderId(parentFolderId);
    const id = joinRelPath(validParent, name);
    const now = Date.now();

    if (this.activeSource.kind === 'directory' && this.activeDirHandle) {
      const parentDir = await getSubDirHandle(this.activeDirHandle, validParent, false);
      await parentDir.getDirectoryHandle(name, { create: true });
      return { id, name, parentId: validParent, relativePath: id, itemCount: 0, lastModified: now };
    }

    const existing = (await this.getAllLocalFolders()).find((f) => f.id.toLowerCase() === id.toLowerCase());
    if (existing) {
      return { id: existing.id, name: existing.name, parentId: existing.parentId, relativePath: existing.id, itemCount: 0, lastModified: existing.lastModified };
    }

    await this.putLocalFolder({ id, name, parentId: validParent, lastModified: now });
    return { id, name, parentId: validParent, relativePath: id, itemCount: 0, lastModified: now };
  }

  async ensureDailyNotesFolder(): Promise<ResolvedDailyFolder> {
    const vaultKey = this.getVaultKey();
    const pref = getDailyNotesFolderForVault(vaultKey);
    if (pref?.folderId) {
      const valid = await this.resolveValidFolderId(pref.folderId);
      if (valid === pref.folderId) {
        return { folderId: valid, displayName: pref.displayName || baseNameOfPath(valid), wasCreated: false };
      }
    }

    const rootContents = await this.loadFolderContents(LOCAL_ROOT_ID);
    const existing = rootContents.folders.find(
      (f) => f.name.toLowerCase() === DEFAULT_DAILY_FOLDER_NAME.toLowerCase()
    );
    if (existing) {
      saveDailyNotesFolderForVault(vaultKey, existing.id, existing.name);
      return { folderId: existing.id, displayName: existing.name, wasCreated: false };
    }

    const created = await this.createFolder(LOCAL_ROOT_ID, DEFAULT_DAILY_FOLDER_NAME);
    saveDailyNotesFolderForVault(vaultKey, created.id, created.name);
    return { folderId: created.id, displayName: created.name, wasCreated: true };
  }

  async ensureTemplatesFolder(): Promise<ResolvedTemplateFolder> {
    const rootContents = await this.loadFolderContents(LOCAL_ROOT_ID);
    let templateFolder = rootContents.folders.find((f) => isTemplateFolderName(f.name));
    let wasCreated = false;
    let seededStarterNote = false;

    if (!templateFolder) {
      templateFolder = await this.createFolder(LOCAL_ROOT_ID, DEFAULT_TEMPLATE_FOLDER_NAME);
      wasCreated = true;
    }

    const contents = await this.loadFolderContents(templateFolder.id);
    let autoTaggedCount = 0;
    for (const note of contents.notes) {
      const raw = await this.readNoteContent(note.id);
      const { content, modified } = addTemplateLabelIfMissing(raw);
      if (modified) {
        await this.writeNoteContent(note.id, content);
        autoTaggedCount++;
      }
    }

    if (wasCreated && contents.notes.length === 0) {
      const starter = buildStarterDailyJournalContent(dayKey(todayCalendarDay()));
      await this.createNote(templateFolder.id, STARTER_DAILY_JOURNAL_TITLE, starter);
      seededStarterNote = true;
    }

    return {
      folderId: templateFolder.id,
      displayName: templateFolder.name,
      wasCreated,
      seededStarterNote,
      autoTaggedCount,
    };
  }

  async createNote(parentFolderId: string, rawTitle: string, initialContent = ''): Promise<NoteRef> {
    const validParent = await this.resolveValidFolderId(parentFolderId);
    const baseTitle = sanitizeFileSegment(stripMdExtension(rawTitle || 'Untitled Note'));
    const contents = await this.loadFolderContents(validParent);
    const taken = new Set(contents.notes.map((n) => n.fileName.toLowerCase()));

    let fileName = `${baseTitle}.md`;
    let suffix = 2;
    while (taken.has(fileName.toLowerCase())) {
      fileName = `${baseTitle} (${suffix++}).md`;
    }

    const id = joinRelPath(validParent, fileName);
    const now = Date.now();
    const size = byteLength(initialContent);

    if (this.activeSource.kind === 'directory' && this.activeDirHandle) {
      const dir = await getSubDirHandle(this.activeDirHandle, validParent, false);
      const fileHandle = await dir.getFileHandle(fileName, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(initialContent);
      await writable.close();
      return this.noteRecordToRef(id, fileName, validParent, initialContent, now, size);
    }

    await this.putLocalNote({
      id,
      parentFolderId: validParent,
      fileName,
      content: initialContent,
      lastModified: now,
      sizeBytes: size,
    });
    return this.noteRecordToRef(id, fileName, validParent, initialContent, now, size);
  }

  async readNoteContent(noteId: string): Promise<string> {
    if (this.activeSource.kind === 'directory' && this.activeDirHandle) {
      const parentId = parentIdOfPath(noteId);
      const fileName = baseNameOfPath(noteId);
      const dir = await getSubDirHandle(this.activeDirHandle, parentId, false);
      const fileHandle = await dir.getFileHandle(fileName, { create: false });
      const file = await fileHandle.getFile();
      return file.text();
    }
    const rec = await this.getLocalNote(noteId);
    return rec?.content ?? '';
  }

  async writeNoteContent(noteId: string, content: string): Promise<NoteRef> {
    const parentId = parentIdOfPath(noteId);
    const fileName = baseNameOfPath(noteId);
    const now = Date.now();
    const size = byteLength(content);

    if (this.activeSource.kind === 'directory' && this.activeDirHandle) {
      const dir = await getSubDirHandle(this.activeDirHandle, parentId, false);
      const fileHandle = await dir.getFileHandle(fileName, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(content);
      await writable.close();
      return this.noteRecordToRef(noteId, fileName, parentId, content, now, size);
    }

    await this.putLocalNote({
      id: noteId,
      parentFolderId: parentId,
      fileName,
      content,
      lastModified: now,
      sizeBytes: size,
    });
    return this.noteRecordToRef(noteId, fileName, parentId, content, now, size);
  }

  async renameNote(note: NoteRef, newRawTitle: string): Promise<{ note: NoteRef; updatedLinksCount: number }> {
    const cleanTitle = sanitizeFileSegment(stripMdExtension(newRawTitle));
    if (cleanTitle === note.title) {
      return { note, updatedLinksCount: 0 };
    }
    const isCaseOnlyRename = cleanTitle.toLowerCase() === note.title.toLowerCase();
    const contents = await this.loadFolderContents(note.parentFolderId);
    const taken = new Set(
      contents.notes
        .filter((n) => n.id !== note.id)
        .map((n) => n.fileName.toLowerCase())
    );
    let finalTitle = cleanTitle;
    let newFileName = `${finalTitle}.md`;
    if (!isCaseOnlyRename && taken.has(newFileName.toLowerCase())) {
      let suffix = 2;
      while (taken.has(`${cleanTitle} (${suffix}).md`.toLowerCase())) {
        suffix++;
      }
      finalTitle = `${cleanTitle} (${suffix})`;
      newFileName = `${finalTitle}.md`;
    }

    const newId = joinRelPath(note.parentFolderId, newFileName);
    const content = await this.readNoteContent(note.id);
    const now = Date.now();
    const size = byteLength(content);

    if (this.activeSource.kind === 'directory' && this.activeDirHandle) {
      const dir = await getSubDirHandle(this.activeDirHandle, note.parentFolderId, false);
      const fh = await dir.getFileHandle(newFileName, { create: true });
      const w = await fh.createWritable();
      await w.write(content);
      await w.close();
      if (note.fileName !== newFileName) {
        try {
          await dir.removeEntry(note.fileName);
        } catch {
          // Case-insensitive filesystem already replaced entry
        }
      }
    } else {
      await this.putLocalNote({
        id: newId,
        parentFolderId: note.parentFolderId,
        fileName: newFileName,
        content,
        lastModified: now,
        sizeBytes: size,
      });
      if (note.id !== newId) {
        await this.deleteLocalNoteRecord(note.id);
      }
    }

    // Rewrite wiki-links across the vault
    let updatedLinksCount = 0;
    if (!isCaseOnlyRename) {
      const { notes, bodies } = await this.collectAllDirectoryNotesAndFolders();
      for (const other of notes) {
        if (other.id === newId || other.id === note.id) continue;
        const body = bodies.get(other.id) ?? '';
        if (!body.includes('[[')) continue;
        const raw = await this.readNoteContent(other.id);
        const parsed = parseNoteDocument(raw);
        const rewritten = rewriteWikiLinksForRename(parsed.body, note.title, finalTitle);
        if (rewritten !== parsed.body) {
          const nextRaw = serializeNoteDocument(
            rewritten,
            syncReminderLabel(parsed.labels, rewritten),
            parsed.otherFrontmatterLines,
            parsed.createdDate
          );
          await this.writeNoteContent(other.id, nextRaw);
          updatedLinksCount++;
        }
      }
    }

    return {
      note: this.noteRecordToRef(newId, newFileName, note.parentFolderId, content, now, size),
      updatedLinksCount,
    };
  }

  async moveNote(note: NoteRef, targetFolderId: string): Promise<NoteRef> {
    const validTarget = await this.resolveValidFolderId(targetFolderId);
    if (validTarget === note.parentFolderId) return note;
    const content = await this.readNoteContent(note.id);
    const created = await this.createNote(validTarget, note.title, content);
    await this.deleteNote(note.id);
    return created;
  }

  async deleteNote(noteId: string): Promise<void> {
    if (this.activeSource.kind === 'directory' && this.activeDirHandle) {
      const dir = await getSubDirHandle(this.activeDirHandle, parentIdOfPath(noteId), false);
      await dir.removeEntry(baseNameOfPath(noteId));
      return;
    }
    await this.deleteLocalNoteRecord(noteId);
  }

  async renameFolder(folder: FolderRef, newRawName: string): Promise<FolderRef> {
    const name = sanitizeFileSegment(newRawName);
    if (name === folder.name) return folder;
    const newId = joinRelPath(folder.parentId, name);
    const now = Date.now();
    const isCaseOnlyRename = name.toLowerCase() === folder.name.toLowerCase();

    if (this.activeSource.kind === 'directory' && this.activeDirHandle) {
      const parentDir = await getSubDirHandle(this.activeDirHandle, folder.parentId, false);
      if (!isCaseOnlyRename) {
        try {
          await parentDir.getDirectoryHandle(name, { create: false });
          throw new Error(`A folder named "${name}" already exists here.`);
        } catch (err) {
          if (err instanceof Error && err.message.includes('already exists')) throw err;
        }
      }
      // Copy recursively preserving binary bytes, then delete old folder
      const copyDir = async (src: FileSystemDirectoryHandle, dst: FileSystemDirectoryHandle) => {
        for (const [entryName, handle] of await listDirEntries(src)) {
          if (handle.kind === 'directory') {
            const subDst = await dst.getDirectoryHandle(entryName, { create: true });
            await copyDir(handle as FileSystemDirectoryHandle, subDst);
          } else {
            const file = await (handle as FileSystemFileHandle).getFile();
            const dstFile = await dst.getFileHandle(entryName, { create: true });
            const w = await dstFile.createWritable();
            await w.write(await file.arrayBuffer());
            await w.close();
          }
        }
      };
      const oldDir = await parentDir.getDirectoryHandle(folder.name, { create: false });
      const newDir = await parentDir.getDirectoryHandle(name, { create: true });
      await copyDir(oldDir, newDir);
      if (!isCaseOnlyRename) {
        await parentDir.removeEntry(folder.name, { recursive: true });
      }
      const vaultKey = this.getVaultKey();
      const dailyPref = getDailyNotesFolderForVault(vaultKey);
      const dailyId = dailyPref?.folderId;
      if (dailyId && (dailyId === folder.id || dailyId.startsWith(`${folder.id}/`))) {
        const nextDailyId =
          dailyId === folder.id ? newId : `${newId}/${dailyId.slice(folder.id.length + 1)}`;
        saveDailyNotesFolderForVault(vaultKey, nextDailyId, baseNameOfPath(nextDailyId));
      }
      return { ...folder, id: newId, name, relativePath: newId, lastModified: now };
    }

    const [allFolders, allNotes] = await Promise.all([
      this.getAllLocalFolders(),
      this.getAllLocalNotes(),
    ]);
    if (
      !isCaseOnlyRename &&
      allFolders.some((f) => f.id !== folder.id && f.id.toLowerCase() === newId.toLowerCase())
    ) {
      throw new Error(`A folder named "${name}" already exists here.`);
    }
    const prefix = `${folder.id}/`;

    for (const f of allFolders) {
      if (f.id === folder.id || f.id.startsWith(prefix)) {
        const nextId = f.id === folder.id ? newId : `${newId}/${f.id.slice(prefix.length)}`;
        const nextParent = f.id === folder.id ? folder.parentId : parentIdOfPath(nextId);
        await this.putLocalFolder({
          id: nextId,
          name: f.id === folder.id ? name : f.name,
          parentId: nextParent,
          lastModified: now,
        });
        if (f.id !== nextId) await this.deleteLocalFolderRecord(f.id);
      }
    }
    for (const n of allNotes) {
      if (n.parentFolderId === folder.id || n.parentFolderId.startsWith(prefix)) {
        const nextParent = n.parentFolderId === folder.id ? newId : `${newId}/${n.parentFolderId.slice(prefix.length)}`;
        const nextId = joinRelPath(nextParent, n.fileName);
        await this.putLocalNote({ ...n, id: nextId, parentFolderId: nextParent, lastModified: now });
        if (n.id !== nextId) await this.deleteLocalNoteRecord(n.id);
      }
    }

    const vaultKey = this.getVaultKey();
    const dailyPref = getDailyNotesFolderForVault(vaultKey);
    const dailyId = dailyPref?.folderId;
    if (dailyId && (dailyId === folder.id || dailyId.startsWith(prefix))) {
      const nextDailyId =
        dailyId === folder.id ? newId : `${newId}/${dailyId.slice(prefix.length)}`;
      saveDailyNotesFolderForVault(vaultKey, nextDailyId, baseNameOfPath(nextDailyId));
    }

    return { ...folder, id: newId, name, relativePath: newId, lastModified: now };
  }

  async deleteFolder(folder: FolderRef): Promise<void> {
    if (this.activeSource.kind === 'directory' && this.activeDirHandle) {
      const parentDir = await getSubDirHandle(this.activeDirHandle, folder.parentId, false);
      await parentDir.removeEntry(folder.name, { recursive: true });
      return;
    }

    const prefix = `${folder.id}/`;
    const allFolders = await this.getAllLocalFolders();
    const allNotes = await this.getAllLocalNotes();
    for (const f of allFolders) {
      if (f.id === folder.id || f.id.startsWith(prefix)) await this.deleteLocalFolderRecord(f.id);
    }
    for (const n of allNotes) {
      if (n.parentFolderId === folder.id || n.parentFolderId.startsWith(prefix)) await this.deleteLocalNoteRecord(n.id);
    }
  }

  async getBacklinksForNote(targetNote: NoteRef): Promise<BacklinkMention[]> {
    const { notes, bodies } = await this.collectAllDirectoryNotesAndFolders();
    const mentions: BacklinkMention[] = [];
    for (const note of notes) {
      if (note.id === targetNote.id) continue;
      const body = bodies.get(note.id) ?? '';
      const count = countBacklinkMentions(body, targetNote.title);
      if (count > 0) {
        mentions.push({
          sourceNote: note,
          contextSnippets: extractBacklinkContexts(body, targetNote.title),
          mentionCount: count,
        });
      }
    }
    return mentions.sort((a, b) => b.mentionCount - a.mentionCount);
  }

  async getOutgoingLinksForBody(body: string, allNotes: NoteRef[]): Promise<OutgoingLinkItem[]> {
    const byNorm = new Map<string, NoteRef>();
    for (const n of allNotes) {
      const norm = normalizeWikiTitle(n.title);
      if (norm && !byNorm.has(norm)) byNorm.set(norm, n);
    }
    const seen = new Set<string>();
    const items: OutgoingLinkItem[] = [];
    for (const span of findWikiLinks(body)) {
      const norm = normalizeWikiTitle(span.targetTitle);
      if (!norm || seen.has(norm)) continue;
      seen.add(norm);
      items.push({
        targetTitle: span.targetTitle,
        displayLabel: span.displayLabel,
        resolvedNote: byNorm.get(norm) ?? null,
      });
    }
    return items;
  }

  async loadAllBacklinkCounts(): Promise<Map<string, number>> {
    const { notes, bodies } = await this.collectAllDirectoryNotesAndFolders();
    return this.computeBacklinkCounts(notes, bodies);
  }

  async loadTableRows(): Promise<NoteTableRow[]> {
    const { notes, bodies } = await this.collectAllDirectoryNotesAndFolders();
    return buildTableRows(notes, bodies);
  }

  async loadMindMapGraph(): Promise<MindMapGraph> {
    const { notes, bodies } = await this.collectAllDirectoryNotesAndFolders();
    return buildMindMapFromBodies(notes, bodies);
  }

  async searchVault(query: string, requiredLabels: Set<string>): Promise<{ folders: FolderRef[]; notes: NoteRef[] }> {
    const { folders, notes, bodies } = await this.collectAllDirectoryNotesAndFolders();
    const q = query.trim().toLowerCase();
    const labelTokens = Array.from(q.matchAll(/#([a-zA-Z0-9_-]+)/g)).map((m) => m[1].toLowerCase());
    const textQuery = q.replace(/#[a-zA-Z0-9_-]+/g, '').trim();

    const matchedFolders =
      requiredLabels.size > 0 || labelTokens.length > 0
        ? []
        : folders.filter((f) => !textQuery || f.name.toLowerCase().includes(textQuery));

    const matchedNotes = notes.filter((n) => {
      const lowerLabels = new Set(n.labels.map((l) => l.toLowerCase()));
      for (const req of requiredLabels) {
        if (!lowerLabels.has(req.toLowerCase())) return false;
      }
      for (const tok of labelTokens) {
        if (!Array.from(lowerLabels).some((l) => l.includes(tok))) return false;
      }
      if (!textQuery) return true;
      const body = bodies.get(n.id) ?? '';
      return (
        n.title.toLowerCase().includes(textQuery) ||
        n.folderDisplayName.toLowerCase().includes(textQuery) ||
        body.toLowerCase().includes(textQuery) ||
        n.labels.some((l) => l.toLowerCase().includes(textQuery))
      );
    });

    return {
      folders: matchedFolders.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase())),
      notes: matchedNotes.sort((a, b) => b.lastModified - a.lastModified),
    };
  }

  async exportVaultBackupJson(): Promise<string> {
    const { folders, notes } = await this.collectAllDirectoryNotesAndFolders();
    const exportedNotes: Array<{ path: string; content: string; lastModified: number }> = [];
    for (const n of notes) {
      const content = await this.readNoteContent(n.id);
      exportedNotes.push({ path: n.id, content, lastModified: n.lastModified });
    }
    const payload: VaultBackupPayload = {
      format: 'folio-vault-backup-v1',
      exportedAt: new Date().toISOString(),
      vaultName: this.activeSource.displayName,
      folders: folders.map((f) => ({ path: f.id, lastModified: f.lastModified })),
      notes: exportedNotes,
    };
    return JSON.stringify(payload, null, 2);
  }

  async importMarkdownFiles(files: FileList, targetFolderId: string): Promise<number> {
    const validTarget = await this.resolveValidFolderId(targetFolderId);
    let count = 0;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.name.endsWith('.json')) {
        try {
          const parsed = JSON.parse(await file.text()) as VaultBackupPayload;
          if (parsed && parsed.format === 'folio-vault-backup-v1' && Array.isArray(parsed.notes)) {
            for (const f of parsed.folders ?? []) {
              const parts = f.path.split('/').filter(Boolean);
              let parent = LOCAL_ROOT_ID;
              for (const part of parts) {
                const created = await this.createFolder(parent, part);
                parent = created.id;
              }
            }
            for (const n of parsed.notes) {
              const parts = n.path.split('/').filter(Boolean);
              const fileName = parts.pop() || 'Imported Note.md';
              let parent = LOCAL_ROOT_ID;
              for (const part of parts) {
                const created = await this.createFolder(parent, part);
                parent = created.id;
              }
              await this.createNote(parent, stripMdExtension(fileName), n.content);
              count++;
            }
            continue;
          }
        } catch {
          // Fall through if not a valid Folio backup
        }
      }
      if (!isMarkdownFileName(file.name) && !file.name.endsWith('.txt')) continue;
      const content = await file.text();
      await this.createNote(validTarget, stripMdExtension(file.name), content);
      count++;
    }
    return count;
  }

  buildDailyNoteContent(dayIso: string, bodyTemplate?: string): string {
    const baseBody = bodyTemplate?.trim()
      ? bodyTemplate
      : `## Focus\n- [ ] \n\n## Notes\n\n`;
    return serializeNoteDocument(baseBody, [DAILY_NOTE_LABEL], [], dayIso);
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatShortDate(epochMillis: number): string {
  if (!epochMillis) return '—';
  return new Date(epochMillis).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
