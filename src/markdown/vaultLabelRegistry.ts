import { deduplicateLabels, sanitizeLabel } from './noteLabelParser';
import { BUILT_IN_LABELS, isBuiltInLabel } from './templateNotesEngine';

export function labelsForVault(
  labelsByVault: Record<string, string[]>,
  vaultKey: string
): string[] {
  if (!vaultKey) return [];
  const raw = labelsByVault[vaultKey] ?? [];
  return deduplicateLabels(raw)
    .filter((l) => !isBuiltInLabel(l))
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
}

export function addCustomLabelForVault(
  labelsByVault: Record<string, string[]>,
  vaultKey: string,
  rawLabel: string
): { map: Record<string, string[]>; added: string | null } {
  const clean = sanitizeLabel(rawLabel);
  if (!clean) return { map: labelsByVault, added: null };
  if (!vaultKey || isBuiltInLabel(clean)) return { map: labelsByVault, added: clean };

  const current = labelsForVault(labelsByVault, vaultKey);
  if (current.some((l) => l.toLowerCase() === clean.toLowerCase())) {
    return { map: labelsByVault, added: clean };
  }

  const updated = deduplicateLabels([...current, clean])
    .filter((l) => !isBuiltInLabel(l))
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));

  return {
    map: { ...labelsByVault, [vaultKey]: updated },
    added: clean,
  };
}

export function removeCustomLabelForVault(
  labelsByVault: Record<string, string[]>,
  vaultKey: string,
  rawLabel: string
): Record<string, string[]> {
  const clean = sanitizeLabel(rawLabel);
  if (!clean || !vaultKey || isBuiltInLabel(clean)) return labelsByVault;
  const current = labelsByVault[vaultKey];
  if (!current) return labelsByVault;

  const remaining = deduplicateLabels(
    current.filter((l) => l.toLowerCase() !== clean.toLowerCase() && !isBuiltInLabel(l))
  ).sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));

  const next = { ...labelsByVault };
  if (remaining.length === 0) delete next[vaultKey];
  else next[vaultKey] = remaining;
  return next;
}

export function mergeAvailableLabels(
  noteLabels: Iterable<string>,
  vaultSavedCustomLabels: string[],
  activeEditorLabels: string[] = []
): string[] {
  return deduplicateLabels([
    ...BUILT_IN_LABELS,
    ...vaultSavedCustomLabels,
    ...noteLabels,
    ...activeEditorLabels,
  ]).sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
}
