import { useRef } from 'react';
import {
  Bell,
  Calendar,
  ChevronRight,
  FilePlus,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  LayoutGrid,
  Link2,
  List,
  Moon,
  MoreVertical,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  Tag,
  X,
} from 'lucide-react';
import {
  NotesBrowserLayout,
  type FolderRef,
  type NoteRef,
} from '../data/vaultModels';
import { formatShortDate, supportsDirectoryPicker } from '../data/vaultRepository';
import type { FolioStore } from '../hooks/useFolioStore';
import { EmptyVaultIllustration } from '../components/EmptyVaultIllustration';
import { LabelFilterPill, NoteLabelPill } from '../components/LabelComponents';
import { ClearFilterChip } from '../components/MarkdownToolbar';
import { PWAInstallButton } from '../components/PWAInstallButton';

export function FolderBrowserScreen({
  store,
  onOpenVaultSwitcher,
  onOpenCreateFolder,
  onOpenManageLabels,
  onOpenNoteActions,
  onOpenFolderActions,
  onOpenTemplateCreate,
}: {
  store: FolioStore;
  onOpenVaultSwitcher: () => void;
  onOpenCreateFolder: () => void;
  onOpenManageLabels: () => void;
  onOpenNoteActions: (note: NoteRef) => void;
  onOpenFolderActions: (folder: FolderRef) => void;
  onOpenTemplateCreate: () => void;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const isSearchActive = store.searchQuery.trim().length > 0 || store.selectedLabelFilters.size > 0;
  const displayedFolders = isSearchActive ? store.searchResults?.folders ?? [] : store.folders;
  const displayedNotes = isSearchActive ? store.searchResults?.notes ?? [] : store.notes;
  const isAtRoot = store.breadcrumbs.length <= 1;
  const canLinkFolder = supportsDirectoryPicker();
  const isEmptyVault = !isSearchActive && displayedFolders.length === 0 && displayedNotes.length === 0 && !store.isLoadingFolder;

  return (
    <div className="relative flex flex-col h-full bg-[var(--folio-paper)] text-[var(--folio-ink)]">
      {/* Header */}
      <header className="shrink-0 px-4 pt-3.5 pb-2.5 flex items-center justify-between gap-2 border-b border-[var(--folio-outline-variant)]/70">
        <h1 className="font-editorial text-[24px] leading-none font-semibold tracking-tight text-[var(--folio-ink)] shrink-0">
          FolioNotes
        </h1>
        <div className="flex items-center gap-1 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={store.toggleTheme}
            className="p-2 rounded-full text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-container)] hover:text-[var(--folio-ink)] transition-colors"
            title={store.isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label="Toggle theme"
          >
            {store.isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenCreateFolder}
            className="p-2 rounded-full text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-container)] hover:text-[var(--folio-ink)] transition-colors"
            title="New folder"
            aria-label="New folder"
          >
            <FolderPlus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => void store.refreshAll()}
            className="p-2 rounded-full text-[var(--folio-ink-muted)] hover:bg-[var(--folio-surface-container)] hover:text-[var(--folio-ink)] transition-colors"
            title="Refresh vault"
            aria-label="Refresh vault"
          >
            <RefreshCw className={`w-4 h-4 ${store.isLoadingFolder ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      {/* Search & Layout Toggle */}
      <div className="shrink-0 px-4 pt-3 pb-2 space-y-2.5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--folio-ink-subtle)]" />
            <input
              type="text"
              value={store.searchQuery}
              onChange={(e) => store.setSearchQuery(e.target.value)}
              placeholder="Search notes, folders, or #label…"
              className="w-full pl-9 pr-8 py-2 rounded-full bg-[var(--folio-surface-container)] border border-[var(--folio-outline-variant)] text-sm text-[var(--folio-ink)] placeholder:text-[var(--folio-ink-subtle)] focus:outline-none focus:border-[var(--folio-primary)] transition-colors"
            />
            {store.searchQuery && (
              <button
                type="button"
                onClick={() => store.setSearchQuery('')}
                className="p-1 rounded-full absolute right-2 top-1/2 -translate-y-1/2 text-[var(--folio-ink-subtle)] hover:text-[var(--folio-ink)]"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center p-0.5 rounded-full bg-[var(--folio-surface-container)] border border-[var(--folio-outline-variant)] shrink-0">
            <button
              type="button"
              onClick={() => store.setBrowserLayout(NotesBrowserLayout.CARDS)}
              className={`p-1.5 rounded-full transition-colors ${
                store.browserLayout === NotesBrowserLayout.CARDS
                  ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)]'
                  : 'text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
              }`}
              title="Card view"
              aria-label="Card view"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => store.setBrowserLayout(NotesBrowserLayout.LIST)}
              className={`p-1.5 rounded-full transition-colors ${
                store.browserLayout === NotesBrowserLayout.LIST
                  ? 'bg-[var(--folio-primary)] text-[var(--folio-on-primary)]'
                  : 'text-[var(--folio-ink-muted)] hover:text-[var(--folio-ink)]'
              }`}
              title="List view"
              aria-label="List view"
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Vault & Label Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={onOpenVaultSwitcher}
            className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--folio-surface-container)] border border-[var(--folio-outline)] text-xs font-medium text-[var(--folio-ink-muted)] hover:border-[var(--folio-primary)] hover:text-[var(--folio-ink)] transition-colors"
            title="Switch vault or import/export"
          >
            <FolderOpen className="w-3 h-3 text-[var(--folio-primary)] shrink-0" />
            <span className="truncate max-w-[110px]">{store.activeSource.displayName}</span>
          </button>
          <button
            type="button"
            onClick={onOpenManageLabels}
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[var(--folio-surface-container)] text-[var(--folio-primary)] border border-[var(--folio-outline)] hover:border-[var(--folio-primary)] transition-colors"
          >
            <Tag className="w-3 h-3" />
            Labels
          </button>
          {store.selectedLabelFilters.size > 0 && (
            <ClearFilterChip onClick={store.clearLabelFilters} />
          )}
          {store.availableLabels.map((label) => (
            <LabelFilterPill
              key={label}
              label={label}
              selected={store.selectedLabelFilters.has(label)}
              onClick={() => store.toggleLabelFilter(label)}
            />
          ))}
        </div>

        {/* Breadcrumbs */}
        {!isSearchActive && store.breadcrumbs.length > 1 && (
          <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar text-xs text-[var(--folio-ink-muted)] pt-0.5">
            {store.breadcrumbs.map((crumb, idx) => {
              const isLast = idx === store.breadcrumbs.length - 1;
              return (
                <div key={crumb.folderId} className="flex items-center gap-1 shrink-0">
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 opacity-55" />}
                  <button
                    type="button"
                    disabled={isLast}
                    onClick={() => void store.loadFolder(crumb.folderId)}
                    className={`px-1.5 py-0.5 rounded-md transition-colors ${
                      isLast
                        ? 'font-semibold text-[var(--folio-ink)]'
                        : 'hover:bg-[var(--folio-surface-container)] hover:text-[var(--folio-primary)]'
                    }`}
                  >
                    {crumb.name}
                  </button>
                </div>
              );
            })}
          </nav>
        )}
      </div>

      {/* Scrollable Body */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto folio-scroll px-4 pb-28 pt-1 space-y-4">
        {/* Connect Folder Banner */}
        {!isSearchActive && isAtRoot && store.activeSource.kind === 'local' && canLinkFolder && (
          <button
            type="button"
            onClick={() => void store.connectExternalFolder()}
            className="w-full flex items-center justify-between gap-3 p-3 rounded-2xl bg-[var(--folio-primary-container)]/50 border border-[var(--folio-primary)]/20 hover:border-[var(--folio-primary)]/45 text-left transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[var(--folio-primary)] text-[var(--folio-on-primary)] flex items-center justify-center shrink-0">
                <FolderOpen className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--folio-on-primary-container)]">
                  Link a local Markdown folder
                </div>
                <div className="text-[11px] text-[var(--folio-ink-muted)] truncate">
                  Sync directly with Obsidian or Drive folders on your computer
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[var(--folio-primary)] shrink-0" />
          </button>
        )}

        {/* Templates Folder Banner */}
        {!isSearchActive && store.isInsideTemplateFolder && (
          <div className="p-3 rounded-2xl bg-[var(--folio-secondary-container)]/55 border border-[var(--folio-secondary)]/25 flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-[var(--folio-secondary)] mt-0.5 shrink-0" />
            <div className="text-xs text-[var(--folio-on-secondary-container)] leading-relaxed">
              Notes inside <strong>Templates</strong> automatically receive the <strong>template</strong> label and can be inserted into any note.
            </div>
          </div>
        )}

        {/* Search Summary */}
        {isSearchActive && (
          <div className="flex items-center justify-between text-xs text-[var(--folio-ink-muted)]">
            <span className="tabular-nums">
              {displayedNotes.length} note{displayedNotes.length === 1 ? '' : 's'}
              {displayedFolders.length > 0 ? ` · ${displayedFolders.length} folder${displayedFolders.length === 1 ? '' : 's'}` : ''}
            </span>
            <button
              type="button"
              onClick={() => {
                store.setSearchQuery('');
                store.clearLabelFilters();
              }}
              className="font-semibold text-[var(--folio-primary)] hover:underline"
            >
              Reset filters
            </button>
          </div>
        )}

        {/* Folders */}
        {displayedFolders.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--folio-ink-subtle)] px-0.5">
              Folders
            </h2>
            {store.browserLayout === NotesBrowserLayout.CARDS ? (
              <div className="grid grid-cols-2 gap-2.5">
                {displayedFolders.map((folder) => (
                  <div
                    key={folder.id}
                    className="group relative flex items-center gap-2.5 p-3 rounded-2xl bg-[var(--folio-surface-lowest)] border border-[var(--folio-outline-variant)] hover:border-[var(--folio-primary)]/50 transition-all cursor-pointer shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                    onClick={() => {
                      store.setSearchQuery('');
                      store.clearLabelFilters();
                      void store.loadFolder(folder.id);
                    }}
                  >
                    <div className="w-9 h-9 rounded-xl bg-[var(--folio-folder-bg)] text-[var(--folio-folder-icon)] flex items-center justify-center shrink-0">
                      <Folder className="w-4 h-4 fill-current/15" />
                    </div>
                    <div className="min-w-0 flex-1 pr-4">
                      <div className="text-[13px] font-semibold text-[var(--folio-ink)] truncate">
                        {folder.name}
                      </div>
                      {folder.itemCount !== null && (
                        <div className="text-[11px] text-[var(--folio-ink-subtle)] tabular-nums">
                          {folder.itemCount} item{folder.itemCount === 1 ? '' : 's'}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenFolderActions(folder);
                      }}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[var(--folio-ink-subtle)] hover:bg-[var(--folio-surface-container)] hover:text-[var(--folio-ink)]"
                      aria-label={`Folder actions for ${folder.name}`}
                    >
                      <MoreVertical className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-[var(--folio-outline-variant)] rounded-2xl border border-[var(--folio-outline-variant)] bg-[var(--folio-surface-lowest)] overflow-hidden">
                {displayedFolders.map((folder) => (
                  <div
                    key={folder.id}
                    onClick={() => {
                      store.setSearchQuery('');
                      store.clearLabelFilters();
                      void store.loadFolder(folder.id);
                    }}
                    className="flex items-center justify-between gap-2.5 px-3 py-2.5 hover:bg-[var(--folio-surface-container)]/60 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Folder className="w-4 h-4 text-[var(--folio-folder-icon)] shrink-0" />
                      <span className="text-sm font-medium text-[var(--folio-ink)] truncate">{folder.name}</span>
                      {folder.itemCount !== null && (
                        <span className="text-[11px] text-[var(--folio-ink-subtle)] tabular-nums shrink-0">
                          {folder.itemCount}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenFolderActions(folder);
                      }}
                      className="p-1 rounded-full text-[var(--folio-ink-subtle)] hover:bg-[var(--folio-surface-high)]"
                      aria-label={`Folder actions for ${folder.name}`}
                    >
                      <MoreVertical className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Notes */}
        {displayedNotes.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--folio-ink-subtle)]">
                Notes
              </h2>
              {store.templateNotes.length > 0 && !isSearchActive && (
                <button
                  type="button"
                  onClick={onOpenTemplateCreate}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--folio-primary)] hover:underline"
                >
                  <FilePlus className="w-3 h-3" />
                  From Template
                </button>
              )}
            </div>

            {store.browserLayout === NotesBrowserLayout.CARDS ? (
              <div className="space-y-2.5">
                {displayedNotes.map((note) => {
                  const isActive = store.activeNote?.id === note.id;
                  const backlinks = store.backlinkCounts.get(note.id) ?? 0;
                  return (
                    <article
                      key={note.id}
                      onClick={() => void store.openNote(note)}
                      className={`relative p-3.5 rounded-2xl border cursor-pointer transition-all ${
                        isActive
                          ? 'bg-[var(--folio-primary-container)]/45 border-[var(--folio-primary)] shadow-xs'
                          : 'bg-[var(--folio-surface-lowest)] border-[var(--folio-outline-variant)] hover:border-[var(--folio-primary)]/45 shadow-[0_1px_2px_rgba(0,0,0,0.02)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-editorial text-[16.5px] leading-snug font-semibold text-[var(--folio-ink)] line-clamp-1">
                          {note.title}
                        </h3>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenNoteActions(note);
                          }}
                          className="p-1 -mr-1 -mt-0.5 rounded-full text-[var(--folio-ink-subtle)] hover:bg-[var(--folio-surface-container)] hover:text-[var(--folio-ink)] shrink-0"
                          aria-label={`Actions for ${note.title}`}
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </div>

                      {note.previewSnippet && (
                        <p className="mt-1 text-xs leading-relaxed text-[var(--folio-ink-muted)] line-clamp-2">
                          {note.previewSnippet}
                        </p>
                      )}

                      {note.labels.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {note.labels.slice(0, 4).map((l) => (
                            <NoteLabelPill key={l} label={l} compact />
                          ))}
                          {note.labels.length > 4 && (
                            <span className="text-[10px] font-medium text-[var(--folio-ink-subtle)] self-center tabular-nums">
                              +{note.labels.length - 4}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-[var(--folio-ink-subtle)]">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isSearchActive && (
                            <span className="truncate">{note.folderDisplayName}</span>
                          )}
                          <span className="tabular-nums shrink-0">{formatShortDate(note.lastModified)}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {note.reminderDates.length > 0 && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[var(--folio-reminder-bg)] text-[var(--folio-reminder-ink)] font-mono-code tabular-nums text-[10px] font-semibold">
                              <Bell className="w-2.5 h-2.5" />
                              {note.reminderDates.length}
                            </span>
                          )}
                          {backlinks > 0 && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[var(--folio-wikilink-bg)] text-[var(--folio-link-ink)] font-mono-code tabular-nums text-[10px] font-semibold">
                              <Link2 className="w-2.5 h-2.5" />
                              {backlinks}
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="divide-y divide-[var(--folio-outline-variant)] rounded-2xl border border-[var(--folio-outline-variant)] bg-[var(--folio-surface-lowest)] overflow-hidden">
                {displayedNotes.map((note) => {
                  const isActive = store.activeNote?.id === note.id;
                  const backlinks = store.backlinkCounts.get(note.id) ?? 0;
                  return (
                    <div
                      key={note.id}
                      onClick={() => void store.openNote(note)}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 cursor-pointer transition-colors ${
                        isActive ? 'bg-[var(--folio-primary-container)]/50' : 'hover:bg-[var(--folio-surface-container)]/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <FileText className="w-4 h-4 text-[var(--folio-primary)] shrink-0 opacity-80" />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium text-[var(--folio-ink)] truncate">
                            {note.title}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-[var(--folio-ink-subtle)] tabular-nums">
                            <span>{formatShortDate(note.lastModified)}</span>
                            {isSearchActive && <span className="truncate">· {note.folderDisplayName}</span>}
                            {backlinks > 0 && (
                              <span className="text-[var(--folio-link-ink)] font-medium">· {backlinks} links</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenNoteActions(note);
                        }}
                        className="p-1 rounded-full text-[var(--folio-ink-subtle)] hover:bg-[var(--folio-surface-high)] shrink-0"
                        aria-label={`Actions for ${note.title}`}
                      >
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Empty Vault State */}
        {isEmptyVault && (
          <div className="flex flex-col items-center justify-center text-center py-10 px-4">
            <EmptyVaultIllustration className="w-40 h-32 mb-3" />
            <h2 className="font-editorial text-xl font-semibold text-[var(--folio-ink)]">
              A fresh page awaits
            </h2>
            <p className="text-xs text-[var(--folio-ink-muted)] mt-1 max-w-[240px] leading-relaxed">
              Start a note, organize folders, or jot down today’s journal entry.
            </p>
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenCreateFolder}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--folio-surface-container)] border border-[var(--folio-outline)] text-xs font-semibold text-[var(--folio-ink)] hover:border-[var(--folio-primary)]"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                New Folder
              </button>
              <button
                type="button"
                onClick={() => void store.createNewNote()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--folio-primary)] text-[var(--folio-on-primary)] text-xs font-semibold hover:opacity-90"
              >
                <Plus className="w-3.5 h-3.5" />
                New Note
              </button>
            </div>
          </div>
        )}

        {/* Empty Search State */}
        {isSearchActive && displayedFolders.length === 0 && displayedNotes.length === 0 && (
          <div className="py-12 text-center space-y-2">
            <Search className="w-7 h-7 mx-auto text-[var(--folio-ink-subtle)]" />
            <p className="text-sm font-medium text-[var(--folio-ink)]">No matching notes</p>
            <p className="text-xs text-[var(--folio-ink-muted)]">Try a different keyword or clear label filters.</p>
          </div>
        )}
      </div>

      {/* Dual Extended FABs */}
      <div className="absolute bottom-4 right-4 flex flex-col items-end gap-2.5 pointer-events-none">
        <button
          type="button"
          onClick={() => void store.openOrCreateDailyNote()}
          className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[var(--folio-secondary-container)] text-[var(--folio-on-secondary-container)] border border-[var(--folio-secondary)]/20 shadow-md hover:shadow-lg text-xs font-semibold transition-all"
        >
          <Calendar className="w-4 h-4" />
          Daily Note
        </button>
        <button
          type="button"
          onClick={() => void store.createNewNote()}
          className="pointer-events-auto inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-[var(--folio-primary)] text-[var(--folio-on-primary)] shadow-md hover:shadow-lg hover:opacity-95 text-sm font-semibold transition-all"
        >
          <Plus className="w-4 h-4" />
          New Note
        </button>
      </div>
    </div>
  );
}
