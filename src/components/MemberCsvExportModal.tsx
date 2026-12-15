import React, {useEffect, useMemo, useState} from 'react';
import {Check, Download, Loader2, Search, X} from 'lucide-react';
import {translate, translateRole} from '../i18n/translations';
import type {AdaMember, LanguageCode} from '../types/ada';
import {downloadCsv, todayIsoDate} from '../utils/formatters';
import {buildMembersCsvPayload, hydrateMembersForCsvExport} from '../utils/memberCsvExport';
import {ModalShell} from './ModalShell';

interface MemberCsvExportModalProps {
  isOpen: boolean;
  language: LanguageCode;
  members: AdaMember[];
  onClose: () => void;
  onHydrateMember?: (member: AdaMember) => Promise<AdaMember>;
}

export const MemberCsvExportModal: React.FC<MemberCsvExportModalProps> = ({
  isOpen,
  language,
  members,
  onClose,
  onHydrateMember,
}) => {
  const [modalSearch, setModalSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [includePhoto, setIncludePhoto] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setModalSearch('');
    setSelectedIds(new Set());
    setIncludePhoto(true);
    setIsExporting(false);
  }, [isOpen]);

  const visibleMembers = useMemo(() => {
    const q = modalSearch.trim().toLowerCase();
    const qNorm = q.replace(/[\s-]+/g, '');
    if (!q) return members;
    return members.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.memberId.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        (qNorm.length > 0 && m.memberId.toLowerCase().replace(/[\s-]+/g, '').includes(qNorm))
    );
  }, [members, modalSearch]);

  const selectedMembers = useMemo(
    () => members.filter((m) => selectedIds.has(m.id)),
    [members, selectedIds]
  );

  const allVisibleSelected =
    visibleMembers.length > 0 && visibleMembers.every((m) => selectedIds.has(m.id));

  const toggleMember = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const m of visibleMembers) {
        next.add(m.id);
      }
      return next;
    });
  };

  const handleDeselectAll = () => {
    setSelectedIds(new Set());
  };

  const previewHeadersText = useMemo(() => {
    if (selectedMembers.length === 0) return '—';
    const payload = buildMembersCsvPayload(selectedMembers, {
      includePhoto,
      omitEmptyColumns: true,
    });
    const headers = [...payload.headers];
    if (includePhoto && onHydrateMember && !headers.includes('Photo')) {
      const bloodIdx = headers.indexOf('Blood Type');
      const insertAt = bloodIdx >= 0 ? bloodIdx + 1 : headers.length;
      headers.splice(insertAt, 0, 'Photo (if saved)');
    }
    return headers.join(', ');
  }, [selectedMembers, includePhoto, onHydrateMember]);

  const handleConfirmExport = async () => {
    if (selectedMembers.length === 0 || isExporting) return;
    setIsExporting(true);
    try {
      const exportMembers =
        includePhoto && onHydrateMember
          ? await hydrateMembersForCsvExport(selectedMembers, onHydrateMember)
          : selectedMembers;
      const {headers, rows} = buildMembersCsvPayload(exportMembers, {
        includePhoto,
        omitEmptyColumns: true,
      });
      downloadCsv(`ada-members-${todayIsoDate()}.csv`, headers, rows);
      onClose();
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      title={translate(language, 'csvExportTitle')}
      onClose={onClose}
      closeLabel={translate(language, 'close')}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {translate(language, 'csvExportHelp')}
        </p>

        {/* Search & Select All / Deselect All Controls */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={modalSearch}
              onChange={(e) => setModalSearch(e.target.value)}
              placeholder={translate(language, 'membersSearchPlaceholder')}
              aria-label={translate(language, 'membersSearchPlaceholder')}
              className={`w-full rounded-lg border border-slate-300 bg-white py-2 pl-8.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0B2C5D] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 ${
                modalSearch ? 'pr-8' : 'pr-3'
              }`}
            />
            {modalSearch && (
              <button
                type="button"
                onClick={() => setModalSearch('')}
                aria-label={translate(language, 'clear')}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={visibleMembers.length === 0 || allVisibleSelected}
              onClick={handleSelectAllVisible}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Check className="h-3.5 w-3.5 text-[#034EA2] dark:text-sky-400" />
              {translate(language, 'selectAllBtn', {count: visibleMembers.length})}
            </button>
            {selectedIds.size > 0 && (
              <button
                type="button"
                onClick={handleDeselectAll}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                {translate(language, 'deselectAllBtn')}
              </button>
            )}
          </div>
        </div>

        {/* Selected Counter */}
        <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-400">
          <span>
            {translate(language, 'selectedCountLabel', {
              selected: selectedIds.size,
              total: members.length,
            })}
          </span>
        </div>

        {/* Selectable Member List */}
        <div className="max-h-72 overflow-y-auto divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-700 dark:bg-slate-950">
          {visibleMembers.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-500">
              {translate(language, 'noMembersMatch')}
            </div>
          ) : (
            visibleMembers.map((m) => {
              const checked = selectedIds.has(m.id);
              const spouseName = m.isMarried !== false ? m.spouse?.name?.trim() : '';
              const spousePhone = m.isMarried !== false ? m.spouse?.phone?.trim() : '';
              const spouseDisplay = [spouseName, spousePhone].filter(Boolean).join(' · ');

              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggleMember(m.id)}
                  className={`flex w-full items-start gap-3 px-3.5 py-2.5 text-left transition-colors ${
                    checked
                      ? 'bg-[#EFF6FF]/80 dark:bg-sky-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-900/70'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                      checked
                        ? 'border-[#0B2C5D] bg-[#0B2C5D] text-white dark:border-sky-500 dark:bg-sky-600'
                        : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                    }`}
                  >
                    {checked && <Check className="h-3 w-3 stroke-[2.5]" />}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {m.fullName}
                      </span>
                      <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {m.memberId}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {m.phone?.trim() && <span className="font-mono">{m.phone}</span>}
                      {m.role?.trim() && <span>{translateRole(language, m.role)}</span>}
                      {m.bloodType?.trim() && (
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                          {m.bloodType}
                        </span>
                      )}
                      {spouseDisplay && (
                        <span className="truncate">
                          {translate(language, 'spouseWife')}: {spouseDisplay}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Photo Option & Live Available Columns Preview */}
        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/60">
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={includePhoto}
              onChange={(e) => setIncludePhoto(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0B2C5D] focus:ring-[#034EA2]"
            />
            <div className="text-xs">
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                {translate(language, 'includePhotoCsvLabel')}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {translate(language, 'includePhotoCsvHint')}
              </div>
            </div>
          </label>

          {selectedMembers.length > 0 && (
            <p className="border-t border-slate-200 pt-2 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-400">
              {translate(language, 'csvExportFieldsPreview', {fields: previewHeadersText})}
            </p>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            {translate(language, 'cancel')}
          </button>
          <button
            type="button"
            disabled={selectedMembers.length === 0 || isExporting}
            onClick={() => void handleConfirmExport()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B2C5D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#034EA2] disabled:opacity-50 dark:bg-[#034EA2] dark:hover:bg-sky-600"
          >
            {isExporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {translate(language, 'exportSelectedCsvBtn', {count: selectedMembers.length})}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
