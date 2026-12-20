import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DAILY_NOTE_LABEL,
  dayKey,
  dayToMonth,
  groupDailyNotesByDay,
  groupReminderNotesByDay,
  isSameDay,
  todayCalendarDay,
  type CalendarDay,
  type CalendarMonth,
} from '../daily/dailyNotesEngine';
import {
  FolioTab,
  NotesBrowserLayout,
  TableColumn,
  createEmptyTableFilter,
  type BacklinkMention,
  type BreadcrumbItem,
  type FolderRef,
  type MoveFolderTarget,
  type NoteRef,
  type NoteTableRow,
  type OutgoingLinkItem,
  type RecentExternalVault,
  type TableFilterState,
  type TableSortState,
  type VaultSource,
} from '../data/vaultModels';
import {
  addSavedLabel,
  getDailyNotesFolderForVault,
  loadDailyFoldersByVault,
  loadNotesBrowserLayout,
  loadRecentExternalVaults,
  loadSavedLabelsByVault,
  loadThemePreference,
  loadVisibleTableColumns,
  removeRecentExternalVault,
  removeSavedLabel,
  saveDailyNotesFolderForVault,
  saveNotesBrowserLayout,
  saveThemePreference,
  saveVisibleTableColumns,
  vaultPreferenceKey,
  type DailyNotesFolderPreference,
  type ThemePreference,
} from '../data/vaultPreferences';
import { LOCAL_ROOT_ID, VaultRepository } from '../data/vaultRepository';
import {
  isTemplateNote,
  parseNoteDocument,
  sanitizeLabel,
  serializeNoteDocument,
  syncReminderLabel,
} from '../markdown/noteLabelParser';
import {
  isInsideTemplateBreadcrumbs,
  isBuiltInLabel,
  isReservedAutoLabel,
} from '../markdown/templateNotesEngine';
import { labelsForVault, mergeAvailableLabels } from '../markdown/vaultLabelRegistry';
import { normalizeWikiTitle } from '../markdown/wikiLinkEngine';
import {
  createEmptyMindMapGraph,
  filterMindMapGraph,
  type MindMapGraph,
} from '../mindmap/mindMapEngine';
import { applyTableFiltersAndSort, extractAvailableTableFolders } from '../table/tableEngine';

export type SaveStatus = 'saved' | 'saving' | 'unsaved';

interface HistorySnapshot {
  text: string;
  ts: number;
}

const MAX_UNDO_HISTORY = 60;
const UNDO_GROUP_MS = 800;
const BODY_AUTOSAVE_MS = 450;
const TITLE_AUTOSAVE_MS = 1000;
const MAX_NOTE_HISTORY = 25;

export function useFolioStore() {
  const repoRef = useRef<VaultRepository | null>(null);
  if (!repoRef.current) repoRef.current = new VaultRepository();
  const repo = repoRef.current;

  // Theme
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>(() => loadThemePreference());
  const [isDark, setIsDark] = useState<boolean>(() => {
    const pref = loadThemePreference();
    if (pref === 'dark') return true;
    if (pref === 'light') return false;
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    const apply = () => {
      const dark =
        themePreference === 'dark' ||
        (themePreference === 'system' &&
          typeof window !== 'undefined' &&
          window.matchMedia?.('(prefers-color-scheme: dark)').matches);
      setIsDark(dark);
      document.documentElement.classList.toggle('dark', dark);
    };
    apply();
    if (themePreference !== 'system' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => apply();
    mql.addEventListener?.('change', handler);
    return () => mql.removeEventListener?.('change', handler);
  }, [themePreference]);

  const setThemePreference = useCallback((next: ThemePreference) => {
    setThemePreferenceState(next);
    saveThemePreference(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemePreference(isDark ? 'light' : 'dark');
  }, [isDark, setThemePreference]);

  // Core Vault State
  const [isBooting, setIsBooting] = useState(true);
  const [isLoadingFolder, setIsLoadingFolder] = useState(false);
  const [activeSource, setActiveSource] = useState<VaultSource>({ kind: 'local', displayName: 'Device Vault' });
  const [recentExternalVaults, setRecentExternalVaults] = useState<RecentExternalVault[]>(() =>
    loadRecentExternalVaults()
  );
  const [currentFolderId, setCurrentFolderId] = useState<string>(LOCAL_ROOT_ID);
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([
    { folderId: LOCAL_ROOT_ID, name: 'Device Vault' },
  ]);
  const [folders, setFolders] = useState<FolderRef[]>([]);
  const [notes, setNotes] = useState<NoteRef[]>([]);
  const [allVaultNotes, setAllVaultNotes] = useState<NoteRef[]>([]);
  const [templateFolderId, setTemplateFolderId] = useState<string | null>(null);
  const [dailyFoldersByVault, setDailyFoldersByVault] = useState<Record<string, DailyNotesFolderPreference>>(() =>
    loadDailyFoldersByVault()
  );
  const [savedLabelsByVault, setSavedLabelsByVault] = useState<Record<string, string[]>>(() =>
    loadSavedLabelsByVault()
  );
  const [moveTargets, setMoveTargets] = useState<MoveFolderTarget[]>([]);

  // Navigation & Browser
  const [activeTab, setActiveTab] = useState<FolioTab>(FolioTab.NOTES);
  const [browserLayout, setBrowserLayoutState] = useState<NotesBrowserLayout>(() => loadNotesBrowserLayout());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLabelFilters, setSelectedLabelFilters] = useState<Set<string>>(new Set());
  const [searchResults, setSearchResults] = useState<{ folders: FolderRef[]; notes: NoteRef[] } | null>(null);
  const [backlinkCounts, setBacklinkCounts] = useState<Map<string, number>>(new Map());

  // Editor State
  const [activeNote, setActiveNote] = useState<NoteRef | null>(null);
  const [noteHistory, setNoteHistory] = useState<NoteRef[]>([]);
  const [editorTitle, setEditorTitle] = useState('');
  const [editorBody, setEditorBody] = useState('');
  const [editorLabels, setEditorLabels] = useState<string[]>([]);
  const [editorCreatedDate, setEditorCreatedDate] = useState<string | null>(null);
  const [editorOtherFrontmatter, setEditorOtherFrontmatter] = useState<string[]>([]);
  const [isSourceMode, setIsSourceMode] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [activeBacklinks, setActiveBacklinks] = useState<BacklinkMention[]>([]);
  const [activeOutgoingLinks, setActiveOutgoingLinks] = useState<OutgoingLinkItem[]>([]);

  // Undo/Redo
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);
  const lastUndoPushRef = useRef<number>(0);

  // Table State
  const [tableRows, setTableRows] = useState<NoteTableRow[]>([]);
  const [isLoadingTable, setIsLoadingTable] = useState(false);
  const [tableFilter, setTableFilter] = useState<TableFilterState>(() => createEmptyTableFilter());
  const [tableSort, setTableSort] = useState<TableSortState>({
    column: TableColumn.CREATED_DATE,
    ascending: false,
  });
  const [visibleTableColumns, setVisibleTableColumnsState] = useState<TableColumn[]>(() =>
    loadVisibleTableColumns()
  );

  // Calendar State
  const [calendarMonth, setCalendarMonth] = useState<CalendarMonth>(() => dayToMonth(todayCalendarDay()));
  const [selectedCalendarDay, setSelectedCalendarDay] = useState<CalendarDay>(() => todayCalendarDay());

  // MindMap State
  const [mindMapGraph, setMindMapGraph] = useState<MindMapGraph>(() => createEmptyMindMapGraph());
  const [isLoadingMindMap, setIsLoadingMindMap] = useState(false);
  const [mindMapLinkedOnly, setMindMapLinkedOnly] = useState(false);
  const [mindMapLabelFilters, setMindMapLabelFilters] = useState<Set<string>>(new Set());

  // Snackbar
  const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);
  const snackbarTimerRef = useRef<number | null>(null);

  const showMessage = useCallback((msg: string) => {
    setSnackbarMessage(msg);
    if (snackbarTimerRef.current) window.clearTimeout(snackbarTimerRef.current);
    snackbarTimerRef.current = window.setTimeout(() => setSnackbarMessage(null), 3200);
  }, []);

  // Refs for debounced auto-save
  const bodySaveTimerRef = useRef<number | null>(null);
  const titleSaveTimerRef = useRef<number | null>(null);
  const editorSnapshotRef = useRef<{
    note: NoteRef | null;
    title: string;
    body: string;
    labels: string[];
    createdDate: string | null;
    otherFrontmatter: string[];
  }>({
    note: null,
    title: '',
    body: '',
    labels: [],
    createdDate: null,
    otherFrontmatter: [],
  });

  useEffect(() => {
    editorSnapshotRef.current = {
      note: activeNote,
      title: editorTitle,
      body: editorBody,
      labels: editorLabels,
      createdDate: editorCreatedDate,
      otherFrontmatter: editorOtherFrontmatter,
    };
  }, [activeNote, editorTitle, editorBody, editorLabels, editorCreatedDate, editorOtherFrontmatter]);

  const activeVaultKey = useMemo(() => vaultPreferenceKey(activeSource), [activeSource]);
  const dailyNotesFolderPref = dailyFoldersByVault[activeVaultKey] ?? null;

  const isInsideTemplateFolder = useMemo(
    () => isInsideTemplateBreadcrumbs(breadcrumbs, templateFolderId),
    [breadcrumbs, templateFolderId]
  );

  const availableLabels = useMemo(() => {
    const custom = labelsForVault(savedLabelsByVault, activeVaultKey);
    const noteLabels: string[] = [];
    for (const n of allVaultNotes) noteLabels.push(...n.labels);
    return mergeAvailableLabels(noteLabels, custom, editorLabels);
  }, [savedLabelsByVault, activeVaultKey, allVaultNotes, editorLabels]);

  const templateNotes = useMemo(
    () =>
      allVaultNotes
        .filter((n) => isTemplateNote(n.labels))
        .sort((a, b) => a.title.toLowerCase().localeCompare(b.title.toLowerCase())),
    [allVaultNotes]
  );

  const dailyNotesByDay = useMemo(() => groupDailyNotesByDay(allVaultNotes), [allVaultNotes]);
  const reminderNotesByDay = useMemo(() => groupReminderNotesByDay(allVaultNotes), [allVaultNotes]);

  const filteredTableRows = useMemo(
    () => applyTableFiltersAndSort(tableRows, tableFilter, tableSort),
    [tableRows, tableFilter, tableSort]
  );

  const availableTableFolders = useMemo(() => extractAvailableTableFolders(tableRows), [tableRows]);

  const filteredMindMapGraph = useMemo(
    () => filterMindMapGraph(mindMapGraph, mindMapLabelFilters, mindMapLinkedOnly),
    [mindMapGraph, mindMapLabelFilters, mindMapLinkedOnly]
  );

  const refreshVaultDerived = useCallback(async () => {
    const [allNotes, counts, targets] = await Promise.all([
      repo.listAllVaultNotes(),
      repo.loadAllBacklinkCounts(),
      repo.loadAllMoveTargets(),
    ]);
    setAllVaultNotes(allNotes);
    setBacklinkCounts(counts);
    setMoveTargets(targets);
    return allNotes;
  }, [repo]);

  const loadFolder = useCallback(
    async (folderId: string) => {
      setIsLoadingFolder(true);
      try {
        const contents = await repo.loadFolderContents(folderId);
        setCurrentFolderId(contents.currentFolder.folderId);
        setBreadcrumbs(contents.breadcrumbs);
        setFolders(contents.folders);
        setNotes(contents.notes);
      } catch (err) {
        showMessage(err instanceof Error ? err.message : 'Failed to load folder.');
      } finally {
        setIsLoadingFolder(false);
      }
    },
    [repo, showMessage]
  );

  const refreshAll = useCallback(
    async (folderOverride?: string) => {
      const targetId = folderOverride ?? currentFolderId;
      await Promise.all([loadFolder(targetId), refreshVaultDerived()]);
      if (activeTab === FolioTab.TABLE) {
        setIsLoadingTable(true);
        try {
          setTableRows(await repo.loadTableRows());
        } finally {
          setIsLoadingTable(false);
        }
      }
      if (activeTab === FolioTab.MINDMAP) {
        setIsLoadingMindMap(true);
        try {
          setMindMapGraph(await repo.loadMindMapGraph());
        } finally {
          setIsLoadingMindMap(false);
        }
      }
    },
    [activeTab, currentFolderId, loadFolder, refreshVaultDerived, repo]
  );

  const initializeVaultFoldersAndState = useCallback(
    async (source: VaultSource) => {
      setActiveSource(source);
      setActiveNote(null);
      setNoteHistory([]);
      setSearchQuery('');
      setSelectedLabelFilters(new Set());
      setSearchResults(null);
      setTableFilter(createEmptyTableFilter());
      setMindMapLabelFilters(new Set());
      setMindMapLinkedOnly(false);

      const daily = await repo.ensureDailyNotesFolder();
      const tmpl = await repo.ensureTemplatesFolder();
      setTemplateFolderId(tmpl.folderId);
      setDailyFoldersByVault(loadDailyFoldersByVault());
      setSavedLabelsByVault(loadSavedLabelsByVault());
      setRecentExternalVaults(loadRecentExternalVaults());

      await loadFolder(LOCAL_ROOT_ID);
      await refreshVaultDerived();

      if (tmpl.wasCreated && tmpl.seededStarterNote) {
        showMessage(`Created "${daily.displayName}" & "${tmpl.displayName}" folders`);
      }
    },
    [loadFolder, refreshVaultDerived, repo, showMessage]
  );

  // Boot once
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const source = await repo.initializeVault();
        if (!mounted) return;
        await initializeVaultFoldersAndState(source);
      } finally {
        if (mounted) setIsBooting(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [initializeVaultFoldersAndState, repo]);

  // Search / label filter effect
  useEffect(() => {
    const active = searchQuery.trim().length > 0 || selectedLabelFilters.size > 0;
    if (!active) {
      setSearchResults(null);
      return;
    }
    let cancelled = false;
    const handle = window.setTimeout(async () => {
      const res = await repo.searchVault(searchQuery, selectedLabelFilters);
      if (!cancelled) setSearchResults(res);
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [searchQuery, selectedLabelFilters, allVaultNotes, repo]);

  // Lazy-load Table & MindMap data on tab switch
  useEffect(() => {
    if (isBooting) return;
    if (activeTab === FolioTab.TABLE) {
      setIsLoadingTable(true);
      repo.loadTableRows().then((rows) => {
        setTableRows(rows);
        setIsLoadingTable(false);
      });
    } else if (activeTab === FolioTab.MINDMAP) {
      setIsLoadingMindMap(true);
      repo.loadMindMapGraph().then((g) => {
        setMindMapGraph(g);
        setIsLoadingMindMap(false);
      });
    }
  }, [activeTab, isBooting, repo]);

  const refreshEditorConnections = useCallback(
    async (note: NoteRef, body: string, vaultNotesList?: NoteRef[]) => {
      const list = vaultNotesList ?? allVaultNotes;
      const [backlinks, outgoing] = await Promise.all([
        repo.getBacklinksForNote(note),
        repo.getOutgoingLinksForBody(body, list),
      ]);
      setActiveBacklinks(backlinks);
      setActiveOutgoingLinks(outgoing);
    },
    [allVaultNotes, repo]
  );

  const flushBodySave = useCallback(async (): Promise<NoteRef | null> => {
    if (bodySaveTimerRef.current) {
      window.clearTimeout(bodySaveTimerRef.current);
      bodySaveTimerRef.current = null;
    }
    const snap = editorSnapshotRef.current;
    if (!snap.note) return null;
    setSaveStatus('saving');
    const syncedLabels = syncReminderLabel(snap.labels, snap.body);
    const serialized = serializeNoteDocument(
      snap.body,
      syncedLabels,
      snap.otherFrontmatter,
      snap.createdDate
    );
    const updated = await repo.writeNoteContent(snap.note.id, serialized);
    setEditorLabels(updated.labels);
    setActiveNote((prev) => (prev && prev.id === snap.note!.id ? updated : prev));
    setSaveStatus('saved');
    await Promise.all([loadFolder(currentFolderId), refreshVaultDerived()]);
    return updated;
  }, [currentFolderId, loadFolder, refreshVaultDerived, repo]);

  const flushTitleRename = useCallback(async (): Promise<NoteRef | null> => {
    if (titleSaveTimerRef.current) {
      window.clearTimeout(titleSaveTimerRef.current);
      titleSaveTimerRef.current = null;
    }
    const snap = editorSnapshotRef.current;
    if (!snap.note) return null;
    const trimmed = snap.title.trim();
    if (!trimmed || trimmed === snap.note.title) return snap.note;

    setSaveStatus('saving');
    const { note: renamed, updatedLinksCount } = await repo.renameNote(snap.note, trimmed);
    setActiveNote((prev) => (prev && prev.id === snap.note!.id ? renamed : prev));
    setEditorTitle(renamed.title);
    setSaveStatus('saved');
    if (updatedLinksCount > 0) {
      showMessage(`Renamed & updated links in ${updatedLinksCount} note${updatedLinksCount === 1 ? '' : 's'}`);
    }
    const refreshed = await refreshVaultDerived();
    await loadFolder(currentFolderId);
    await refreshEditorConnections(renamed, snap.body, refreshed);
    return renamed;
  }, [currentFolderId, loadFolder, refreshEditorConnections, refreshVaultDerived, repo, showMessage]);

  const flushPendingSaves = useCallback(async () => {
    await flushBodySave();
    await flushTitleRename();
  }, [flushBodySave, flushTitleRename]);

  const openNote = useCallback(
    async (note: NoteRef, options?: { pushHistory?: boolean }) => {
      if (activeNote && activeNote.id !== note.id) {
        await flushPendingSaves();
        if (options?.pushHistory) {
          setNoteHistory((prev) => [activeNote, ...prev.filter((n) => n.id !== activeNote.id)].slice(0, MAX_NOTE_HISTORY));
        }
      }
      const raw = await repo.readNoteContent(note.id);
      const parsed = parseNoteDocument(raw);
      setActiveNote(note);
      setEditorTitle(note.title);
      setEditorBody(parsed.body);
      setEditorLabels(parsed.labels);
      setEditorCreatedDate(parsed.createdDate);
      setEditorOtherFrontmatter(parsed.otherFrontmatterLines);
      setSaveStatus('saved');
      setUndoStack([]);
      setRedoStack([]);
      lastUndoPushRef.current = 0;
      await refreshEditorConnections(note, parsed.body);
    },
    [activeNote, flushPendingSaves, refreshEditorConnections, repo]
  );

  const navigateBackNoteHistory = useCallback(async () => {
    if (noteHistory.length === 0) return;
    const [prev, ...rest] = noteHistory;
    setNoteHistory(rest);
    await openNote(prev, { pushHistory: false });
  }, [noteHistory, openNote]);

  const closeEditor = useCallback(async () => {
    await flushPendingSaves();
    setActiveNote(null);
    setNoteHistory([]);
    if (activeTab === FolioTab.TABLE) setTableRows(await repo.loadTableRows());
    if (activeTab === FolioTab.MINDMAP) setMindMapGraph(await repo.loadMindMapGraph());
  }, [activeTab, flushPendingSaves, repo]);

  const updateEditorBody = useCallback(
    (nextBody: string, options?: { skipUndo?: boolean }) => {
      if (!options?.skipUndo) {
        const now = Date.now();
        setUndoStack((prev) => {
          const shouldCoalesce = prev.length > 0 && now - lastUndoPushRef.current < UNDO_GROUP_MS;
          lastUndoPushRef.current = now;
          if (shouldCoalesce) return prev;
          const next = [...prev, { text: editorSnapshotRef.current.body, ts: now }];
          return next.length > MAX_UNDO_HISTORY ? next.slice(next.length - MAX_UNDO_HISTORY) : next;
        });
        setRedoStack([]);
      }
      setEditorBody(nextBody);
      const nextLabels = syncReminderLabel(editorSnapshotRef.current.labels, nextBody);
      setEditorLabels(nextLabels);
      setSaveStatus('unsaved');
      if (bodySaveTimerRef.current) window.clearTimeout(bodySaveTimerRef.current);
      bodySaveTimerRef.current = window.setTimeout(() => {
        void flushBodySave();
      }, BODY_AUTOSAVE_MS);
    },
    [flushBodySave]
  );

  const undoEditor = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r, { text: editorSnapshotRef.current.body, ts: Date.now() }].slice(-MAX_UNDO_HISTORY));
      updateEditorBody(last.text, { skipUndo: true });
      return prev.slice(0, -1);
    });
  }, [updateEditorBody]);

  const redoEditor = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setUndoStack((u) => [...u, { text: editorSnapshotRef.current.body, ts: Date.now() }].slice(-MAX_UNDO_HISTORY));
      updateEditorBody(last.text, { skipUndo: true });
      return prev.slice(0, -1);
    });
  }, [updateEditorBody]);

  const updateEditorTitle = useCallback(
    (nextTitle: string) => {
      setEditorTitle(nextTitle);
      setSaveStatus('unsaved');
      if (titleSaveTimerRef.current) window.clearTimeout(titleSaveTimerRef.current);
      titleSaveTimerRef.current = window.setTimeout(() => {
        void flushTitleRename();
      }, TITLE_AUTOSAVE_MS);
    },
    [flushTitleRename]
  );

  const createNewNote = useCallback(
    async (options?: { folderId?: string; title?: string; body?: string; labels?: string[]; createdDate?: string }) => {
      await flushPendingSaves();
      const targetFolder = options?.folderId ?? currentFolderId;
      const labels = options?.labels ?? (isInsideTemplateFolder && targetFolder === currentFolderId ? ['template'] : []);
      const createdIso = options?.createdDate ?? dayKey(todayCalendarDay());
      const content = serializeNoteDocument(options?.body ?? '', labels, [], createdIso);
      const created = await repo.createNote(targetFolder, options?.title ?? 'Untitled Note', content);
      await loadFolder(currentFolderId);
      await refreshVaultDerived();
      await openNote(created);
      return created;
    },
    [currentFolderId, flushPendingSaves, isInsideTemplateFolder, loadFolder, openNote, refreshVaultDerived, repo]
  );

  const openOrCreateDailyNote = useCallback(
    async (day: CalendarDay = todayCalendarDay()) => {
      await flushPendingSaves();
      const iso = dayKey(day);
      const dailyFolder = await repo.ensureDailyNotesFolder();
      const existing = allVaultNotes.find(
        (n) =>
          n.labels.some((l) => l.toLowerCase() === DAILY_NOTE_LABEL) &&
          (n.createdDate === iso || n.title === iso)
      );
      if (existing) {
        await openNote(existing, { pushHistory: Boolean(activeNote) });
        return;
      }

      // Check if user has a Daily Journal template
      const journalTmpl = templateNotes.find((t) => t.title.toLowerCase() === 'daily journal');
      let bodyTemplate = '';
      if (journalTmpl) {
        const rawTmpl = await repo.readNoteContent(journalTmpl.id);
        bodyTemplate = parseNoteDocument(rawTmpl).body;
      }
      const content = repo.buildDailyNoteContent(iso, bodyTemplate);
      const created = await repo.createNote(dailyFolder.folderId, iso, content);
      await refreshVaultDerived();
      await loadFolder(currentFolderId);
      await openNote(created, { pushHistory: Boolean(activeNote) });
      setCalendarMonth(dayToMonth(day));
      setSelectedCalendarDay(day);
    },
    [activeNote, allVaultNotes, currentFolderId, flushPendingSaves, loadFolder, openNote, refreshVaultDerived, repo, templateNotes]
  );

  const openOrCreateNoteByTitle = useCallback(
    async (rawTitle: string) => {
      const clean = rawTitle.trim();
      if (!clean) return;
      const norm = normalizeWikiTitle(clean);
      const existing = allVaultNotes.find((n) => normalizeWikiTitle(n.title) === norm);
      if (existing) {
        await openNote(existing, { pushHistory: true });
        return;
      }
      await flushPendingSaves();
      const content = serializeNoteDocument('', [], [], dayKey(todayCalendarDay()));
      const created = await repo.createNote(currentFolderId, clean, content);
      await refreshVaultDerived();
      await loadFolder(currentFolderId);
      await openNote(created, { pushHistory: true });
      showMessage(`Created note "${created.title}"`);
    },
    [allVaultNotes, currentFolderId, flushPendingSaves, loadFolder, openNote, refreshVaultDerived, repo, showMessage]
  );

  const createFolderAction = useCallback(
    async (name: string) => {
      const created = await repo.createFolder(currentFolderId, name);
      await loadFolder(currentFolderId);
      await refreshVaultDerived();
      showMessage(`Created folder "${created.name}"`);
    },
    [currentFolderId, loadFolder, refreshVaultDerived, repo, showMessage]
  );

  const renameFolderAction = useCallback(
    async (folder: FolderRef, newName: string) => {
      const renamed = await repo.renameFolder(folder, newName);
      await loadFolder(currentFolderId);
      await refreshVaultDerived();
      showMessage(`Renamed to "${renamed.name}"`);
    },
    [currentFolderId, loadFolder, refreshVaultDerived, repo, showMessage]
  );

  const deleteFolderAction = useCallback(
    async (folder: FolderRef) => {
      await repo.deleteFolder(folder);
      if (activeNote && (activeNote.parentFolderId === folder.id || activeNote.parentFolderId.startsWith(`${folder.id}/`))) {
        setActiveNote(null);
      }
      await loadFolder(currentFolderId);
      await refreshVaultDerived();
      showMessage(`Deleted folder "${folder.name}"`);
    },
    [activeNote, currentFolderId, loadFolder, refreshVaultDerived, repo, showMessage]
  );

  const renameNoteAction = useCallback(
    async (note: NoteRef, newTitle: string) => {
      const { note: renamed, updatedLinksCount } = await repo.renameNote(note, newTitle);
      if (activeNote?.id === note.id) {
        setActiveNote(renamed);
        setEditorTitle(renamed.title);
      }
      await loadFolder(currentFolderId);
      await refreshVaultDerived();
      if (activeTab === FolioTab.TABLE) setTableRows(await repo.loadTableRows());
      if (activeTab === FolioTab.MINDMAP) setMindMapGraph(await repo.loadMindMapGraph());
      showMessage(
        updatedLinksCount > 0
          ? `Renamed & updated ${updatedLinksCount} linked note${updatedLinksCount === 1 ? '' : 's'}`
          : `Renamed to "${renamed.title}"`
      );
    },
    [activeNote, activeTab, currentFolderId, loadFolder, refreshVaultDerived, repo, showMessage]
  );

  const moveNoteAction = useCallback(
    async (note: NoteRef, targetFolderId: string) => {
      const moved = await repo.moveNote(note, targetFolderId);
      if (activeNote?.id === note.id) setActiveNote(moved);
      await loadFolder(currentFolderId);
      await refreshVaultDerived();
      if (activeTab === FolioTab.TABLE) setTableRows(await repo.loadTableRows());
      showMessage(`Moved "${moved.title}" to ${moved.folderDisplayName}`);
    },
    [activeNote, activeTab, currentFolderId, loadFolder, refreshVaultDerived, repo, showMessage]
  );

  const deleteNoteAction = useCallback(
    async (note: NoteRef) => {
      await repo.deleteNote(note.id);
      if (activeNote?.id === note.id) {
        setActiveNote(null);
        setNoteHistory([]);
      }
      await loadFolder(currentFolderId);
      await refreshVaultDerived();
      if (activeTab === FolioTab.TABLE) setTableRows(await repo.loadTableRows());
      if (activeTab === FolioTab.MINDMAP) setMindMapGraph(await repo.loadMindMapGraph());
      showMessage(`Deleted "${note.title}"`);
    },
    [activeNote, activeTab, currentFolderId, loadFolder, refreshVaultDerived, repo, showMessage]
  );

  const updateNoteLabels = useCallback(
    async (note: NoteRef, nextLabels: string[]) => {
      const raw = await repo.readNoteContent(note.id);
      const parsed = parseNoteDocument(raw);
      const synced = syncReminderLabel(nextLabels, parsed.body);
      const serialized = serializeNoteDocument(parsed.body, synced, parsed.otherFrontmatterLines, parsed.createdDate);
      const updated = await repo.writeNoteContent(note.id, serialized);
      if (activeNote?.id === note.id) {
        setActiveNote(updated);
        setEditorLabels(updated.labels);
      }
      await loadFolder(currentFolderId);
      await refreshVaultDerived();
      if (activeTab === FolioTab.TABLE) setTableRows(await repo.loadTableRows());
    },
    [activeNote, activeTab, currentFolderId, loadFolder, refreshVaultDerived, repo]
  );

  const addCustomLabel = useCallback(
    (raw: string): string | null => {
      const clean = sanitizeLabel(raw);
      if (!clean || isBuiltInLabel(clean)) return clean || null;
      const updated = addSavedLabel(activeVaultKey, clean);
      setSavedLabelsByVault(updated);
      return clean;
    },
    [activeVaultKey]
  );

  const removeCustomLabel = useCallback(
    async (label: string) => {
      if (isBuiltInLabel(label) || isReservedAutoLabel(label)) return;
      const updated = removeSavedLabel(activeVaultKey, label);
      setSavedLabelsByVault(updated);
      setSelectedLabelFilters((prev) => {
        const next = new Set(prev);
        next.delete(label);
        return next;
      });
      showMessage(`Removed "${label}" from vault labels`);
    },
    [activeVaultKey, showMessage]
  );

  const applyTemplateToActiveNote = useCallback(
    async (template: NoteRef) => {
      if (!activeNote) return;
      const raw = await repo.readNoteContent(template.id);
      const parsed = parseNoteDocument(raw);
      const nextBody = editorBody.trim() ? `${editorBody.trimEnd()}\n\n${parsed.body}` : parsed.body;
      updateEditorBody(nextBody);
      showMessage(`Inserted template "${template.title}"`);
    },
    [activeNote, editorBody, repo, showMessage, updateEditorBody]
  );

  const createNoteFromTemplate = useCallback(
    async (template: NoteRef) => {
      const raw = await repo.readNoteContent(template.id);
      const parsed = parseNoteDocument(raw);
      await createNewNote({
        title: template.title,
        body: parsed.body,
        labels: parsed.labels.filter((l) => l.toLowerCase() !== 'template'),
      });
      showMessage(`Created note from "${template.title}"`);
    },
    [createNewNote, repo, showMessage]
  );

  const setDailyNotesFolder = useCallback(
    (folderId: string, displayName: string) => {
      const updated = saveDailyNotesFolderForVault(activeVaultKey, folderId, displayName);
      setDailyFoldersByVault(updated);
      showMessage(`Daily notes folder set to "${displayName}"`);
    },
    [activeVaultKey, showMessage]
  );

  const connectExternalFolder = useCallback(async () => {
    try {
      await flushPendingSaves();
      const source = await repo.connectDirectoryVault();
      await initializeVaultFoldersAndState(source);
      showMessage(`Linked folder "${source.displayName}"`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      showMessage(err instanceof Error ? err.message : 'Could not link folder.');
    }
  }, [flushPendingSaves, initializeVaultFoldersAndState, repo, showMessage]);

  const switchToLocalVault = useCallback(async () => {
    await flushPendingSaves();
    const source = await repo.switchToLocalVault();
    await initializeVaultFoldersAndState(source);
    showMessage('Switched to Device Vault');
  }, [flushPendingSaves, initializeVaultFoldersAndState, repo, showMessage]);

  const openRecentVault = useCallback(
    async (id: string) => {
      try {
        await flushPendingSaves();
        const source = await repo.openRecentDirectoryVault(id);
        await initializeVaultFoldersAndState(source);
        showMessage(`Opened "${source.displayName}"`);
      } catch (err) {
        showMessage(err instanceof Error ? err.message : 'Could not reopen folder.');
      }
    },
    [flushPendingSaves, initializeVaultFoldersAndState, repo, showMessage]
  );

  const forgetRecentVault = useCallback((id: string) => {
    setRecentExternalVaults(removeRecentExternalVault(id));
  }, []);

  const exportVaultBackup = useCallback(async () => {
    try {
      await flushPendingSaves();
      const json = await repo.exportVaultBackupJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `folio-backup-${dayKey(todayCalendarDay())}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showMessage('Exported vault backup JSON');
    } catch (err) {
      showMessage(err instanceof Error ? err.message : 'Export failed.');
    }
  }, [flushPendingSaves, repo, showMessage]);

  const exportNoteMarkdown = useCallback(
    async (note: NoteRef) => {
      const content = activeNote?.id === note.id
        ? serializeNoteDocument(editorBody, editorLabels, editorOtherFrontmatter, editorCreatedDate)
        : await repo.readNoteContent(note.id);
      const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = note.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showMessage(`Downloaded "${note.fileName}"`);
    },
    [activeNote, editorBody, editorCreatedDate, editorLabels, editorOtherFrontmatter, repo, showMessage]
  );

  const importFiles = useCallback(
    async (files: FileList) => {
      try {
        const count = await repo.importMarkdownFiles(files, currentFolderId);
        await refreshAll();
        showMessage(`Imported ${count} note${count === 1 ? '' : 's'}`);
      } catch (err) {
        showMessage(err instanceof Error ? err.message : 'Import failed.');
      }
    },
    [currentFolderId, refreshAll, repo, showMessage]
  );

  const setBrowserLayout = useCallback((layout: NotesBrowserLayout) => {
    setBrowserLayoutState(layout);
    saveNotesBrowserLayout(layout);
  }, []);

  const setVisibleTableColumns = useCallback((cols: TableColumn[]) => {
    setVisibleTableColumnsState(cols);
    saveVisibleTableColumns(cols);
  }, []);

  const toggleTableSort = useCallback((column: TableColumn) => {
    setTableSort((prev) =>
      prev.column === column ? { column, ascending: !prev.ascending } : { column, ascending: column === TableColumn.TITLE || column === TableColumn.FOLDER }
    );
  }, []);

  const toggleLabelFilter = useCallback((label: string) => {
    setSelectedLabelFilters((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  }, []);

  const clearLabelFilters = useCallback(() => {
    setSelectedLabelFilters(new Set());
  }, []);

  const dailyPrefDisplay = dailyNotesFolderPref?.displayName || 'Daily Notes';

  // Ensure helper for reading saved pref cleanly
  const refreshDailyPref = useCallback(() => {
    const p = getDailyNotesFolderForVault(activeVaultKey);
    if (p) setDailyFoldersByVault(loadDailyFoldersByVault());
  }, [activeVaultKey]);

  return {
    isBooting,
    isLoadingFolder,
    isDark,
    themePreference,
    setThemePreference,
    toggleTheme,
    activeSource,
    activeVaultKey,
    recentExternalVaults,
    currentFolderId,
    breadcrumbs,
    folders,
    notes,
    allVaultNotes,
    templateNotes,
    templateFolderId,
    isInsideTemplateFolder,
    dailyPrefDisplay,
    moveTargets,
    activeTab,
    setActiveTab,
    browserLayout,
    setBrowserLayout,
    searchQuery,
    setSearchQuery,
    selectedLabelFilters,
    toggleLabelFilter,
    clearLabelFilters,
    searchResults,
    backlinkCounts,
    availableLabels,
    savedCustomLabels: labelsForVault(savedLabelsByVault, activeVaultKey),
    // Editor
    activeNote,
    noteHistory,
    editorTitle,
    editorBody,
    editorLabels,
    editorCreatedDate,
    isSourceMode,
    setIsSourceMode,
    saveStatus,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    activeBacklinks,
    activeOutgoingLinks,
    openNote,
    navigateBackNoteHistory,
    closeEditor,
    updateEditorBody,
    updateEditorTitle,
    undoEditor,
    redoEditor,
    flushPendingSaves,
    createNewNote,
    openOrCreateDailyNote,
    openOrCreateNoteByTitle,
    // Folder & note actions
    loadFolder,
    refreshAll,
    createFolderAction,
    renameFolderAction,
    deleteFolderAction,
    renameNoteAction,
    moveNoteAction,
    deleteNoteAction,
    updateNoteLabels,
    addCustomLabel,
    removeCustomLabel,
    applyTemplateToActiveNote,
    createNoteFromTemplate,
    setDailyNotesFolder,
    refreshDailyPref,
    // Vault sync / import / export
    connectExternalFolder,
    switchToLocalVault,
    openRecentVault,
    forgetRecentVault,
    exportVaultBackup,
    exportNoteMarkdown,
    importFiles,
    // Table
    tableRows,
    filteredTableRows,
    availableTableFolders,
    isLoadingTable,
    tableFilter,
    setTableFilter,
    tableSort,
    toggleTableSort,
    visibleTableColumns,
    setVisibleTableColumns,
    // Calendar
    calendarMonth,
    setCalendarMonth,
    selectedCalendarDay,
    setSelectedCalendarDay,
    dailyNotesByDay,
    reminderNotesByDay,
    // MindMap
    mindMapGraph,
    filteredMindMapGraph,
    isLoadingMindMap,
    mindMapLinkedOnly,
    setMindMapLinkedOnly,
    mindMapLabelFilters,
    setMindMapLabelFilters,
    // Feedback
    snackbarMessage,
    showMessage,
    isSameDay,
  };
}

export type FolioStore = ReturnType<typeof useFolioStore>;
