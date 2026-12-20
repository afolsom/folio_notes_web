import {
  ALL_TABLE_COLUMNS,
  DEFAULT_VISIBLE_TABLE_COLUMNS,
  NotesBrowserLayout,
  TableColumn,
  type RecentExternalVault,
  type VaultSource,
} from './vaultModels';
import { addCustomLabelForVault, removeCustomLabelForVault } from '../markdown/vaultLabelRegistry';

export const LOCAL_VAULT_KEY = 'app_local';
export const MAX_RECENT_EXTERNAL_VAULTS = 5;

export type ThemePreference = 'system' | 'light' | 'dark';

export interface DailyNotesFolderPreference {
  folderId: string | null;
  displayName: string | null;
}

const KEYS = {
  activeVaultId: 'folio.active_vault_id',
  recentExternal: 'folio.recent_external_vaults',
  savedLabelsByVault: 'folio.saved_labels_by_vault',
  dailyFoldersByVault: 'folio.daily_notes_folders_by_vault',
  browserLayout: 'folio.notes_browser_layout',
  tableColumns: 'folio.table_visible_columns',
  theme: 'folio.theme_preference',
} as const;

export function vaultPreferenceKey(source: VaultSource): string {
  return source.kind === 'local' ? LOCAL_VAULT_KEY : `dir:${source.id}`;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota/storage errors in restricted iframe environments
  }
}

export function loadActiveVaultId(): string | null {
  try {
    return localStorage.getItem(KEYS.activeVaultId) || null;
  } catch {
    return null;
  }
}

export function saveActiveVaultId(id: string | null): void {
  try {
    if (!id) localStorage.removeItem(KEYS.activeVaultId);
    else localStorage.setItem(KEYS.activeVaultId, id);
  } catch {
    // Ignore
  }
}

export function loadRecentExternalVaults(): RecentExternalVault[] {
  const list = readJson<RecentExternalVault[]>(KEYS.recentExternal, []);
  return Array.isArray(list) ? list.slice(0, MAX_RECENT_EXTERNAL_VAULTS) : [];
}

export function recordRecentExternalVault(entry: RecentExternalVault): RecentExternalVault[] {
  const existing = loadRecentExternalVaults().filter((item) => item.id !== entry.id);
  const next = [entry, ...existing].slice(0, MAX_RECENT_EXTERNAL_VAULTS);
  writeJson(KEYS.recentExternal, next);
  return next;
}

export function removeRecentExternalVault(id: string): RecentExternalVault[] {
  const next = loadRecentExternalVaults().filter((item) => item.id !== id);
  writeJson(KEYS.recentExternal, next);
  return next;
}

export function loadSavedLabelsByVault(): Record<string, string[]> {
  const map = readJson<Record<string, string[]>>(KEYS.savedLabelsByVault, {});
  return map && typeof map === 'object' ? map : {};
}

export function addSavedLabel(vaultKey: string, rawLabel: string): Record<string, string[]> {
  const current = loadSavedLabelsByVault();
  const { map } = addCustomLabelForVault(current, vaultKey, rawLabel);
  writeJson(KEYS.savedLabelsByVault, map);
  return map;
}

export function removeSavedLabel(vaultKey: string, rawLabel: string): Record<string, string[]> {
  const current = loadSavedLabelsByVault();
  const next = removeCustomLabelForVault(current, vaultKey, rawLabel);
  writeJson(KEYS.savedLabelsByVault, next);
  return next;
}

export function loadDailyFoldersByVault(): Record<string, DailyNotesFolderPreference> {
  const map = readJson<Record<string, DailyNotesFolderPreference>>(KEYS.dailyFoldersByVault, {});
  return map && typeof map === 'object' ? map : {};
}

export function getDailyNotesFolderForVault(vaultKey: string): DailyNotesFolderPreference | null {
  const map = loadDailyFoldersByVault();
  const entry = map[vaultKey];
  return entry && entry.folderId ? entry : null;
}

export function saveDailyNotesFolderForVault(
  vaultKey: string,
  folderId: string | null,
  displayName: string | null
): Record<string, DailyNotesFolderPreference> {
  const next = { ...loadDailyFoldersByVault() };
  if (!folderId) delete next[vaultKey];
  else next[vaultKey] = { folderId, displayName };
  writeJson(KEYS.dailyFoldersByVault, next);
  return next;
}

export function loadNotesBrowserLayout(): NotesBrowserLayout {
  try {
    return localStorage.getItem(KEYS.browserLayout) === NotesBrowserLayout.LIST
      ? NotesBrowserLayout.LIST
      : NotesBrowserLayout.CARDS;
  } catch {
    return NotesBrowserLayout.CARDS;
  }
}

export function saveNotesBrowserLayout(layout: NotesBrowserLayout): void {
  try {
    localStorage.setItem(KEYS.browserLayout, layout);
  } catch {
    // Ignore
  }
}

export function loadVisibleTableColumns(): TableColumn[] {
  const raw = readJson<string[]>(KEYS.tableColumns, []);
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_VISIBLE_TABLE_COLUMNS;
  const valid = new Set<string>(ALL_TABLE_COLUMNS);
  const parsed = raw.filter((c): c is TableColumn => valid.has(c));
  return parsed.length > 0 ? Array.from(new Set(parsed)) : DEFAULT_VISIBLE_TABLE_COLUMNS;
}

export function saveVisibleTableColumns(columns: TableColumn[]): void {
  const clean = columns.length > 0 ? Array.from(new Set(columns)) : DEFAULT_VISIBLE_TABLE_COLUMNS;
  writeJson(KEYS.tableColumns, clean);
}

export function loadThemePreference(): ThemePreference {
  try {
    const v = localStorage.getItem(KEYS.theme);
    if (v === 'light' || v === 'dark' || v === 'system') return v;
  } catch {
    // Ignore
  }
  return 'system';
}

export function saveThemePreference(theme: ThemePreference): void {
  try {
    localStorage.setItem(KEYS.theme, theme);
  } catch {
    // Ignore
  }
}
