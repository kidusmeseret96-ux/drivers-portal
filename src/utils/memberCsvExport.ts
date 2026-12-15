import type {AdaMember} from '../types/ada';

export interface MemberCsvExportOptions {
  includePhoto?: boolean;
  omitEmptyColumns?: boolean;
}

export interface MemberCsvPayload {
  headers: string[];
  rows: string[][];
}

interface MemberCsvColumn {
  key: string;
  header: string;
  getValue: (member: AdaMember) => string;
}

function cleanCell(value?: string | null): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function buildMembersCsvPayload(
  members: AdaMember[],
  options: MemberCsvExportOptions = {}
): MemberCsvPayload {
  const {includePhoto = true, omitEmptyColumns = true} = options;

  const columns: MemberCsvColumn[] = [
    {
      key: 'memberId',
      header: 'Member ID',
      getValue: (m) => cleanCell(m.memberId),
    },
    {
      key: 'fullName',
      header: 'Name',
      getValue: (m) => cleanCell(m.fullName),
    },
    {
      key: 'phone',
      header: 'Phone Number',
      getValue: (m) => cleanCell(m.phone),
    },
    {
      key: 'role',
      header: 'Role',
      getValue: (m) => cleanCell(m.role),
    },
    {
      key: 'bloodType',
      header: 'Blood Type',
      getValue: (m) => cleanCell(m.bloodType),
    },
    ...(includePhoto
      ? [
          {
            key: 'photo',
            header: 'Photo',
            getValue: (m: AdaMember) => cleanCell(m.photoDataUrl),
          },
        ]
      : []),
    {
      key: 'spouseName',
      header: 'Wife / Spouse Name',
      getValue: (m) => (m.isMarried !== false ? cleanCell(m.spouse?.name) : ''),
    },
    {
      key: 'spousePhone',
      header: 'Wife / Spouse Contact',
      getValue: (m) => (m.isMarried !== false ? cleanCell(m.spouse?.phone) : ''),
    },
  ];

  const rawRows = members.map((member) => columns.map((col) => col.getValue(member)));

  if (!omitEmptyColumns) {
    return {
      headers: columns.map((c) => c.header),
      rows: rawRows,
    };
  }

  let activeIndices = columns
    .map((_, idx) => idx)
    .filter((idx) => rawRows.some((row) => row[idx] !== ''));

  if (activeIndices.length === 0) {
    activeIndices = [0, 1];
  }

  return {
    headers: activeIndices.map((idx) => columns[idx].header),
    rows: rawRows.map((row) => activeIndices.map((idx) => row[idx])),
  };
}

export async function hydrateMembersForCsvExport(
  members: AdaMember[],
  onHydrateMember?: (member: AdaMember) => Promise<AdaMember>,
  concurrency = 6
): Promise<AdaMember[]> {
  if (!onHydrateMember || members.length === 0) {
    return members;
  }

  const results: AdaMember[] = new Array(members.length);
  for (let start = 0; start < members.length; start += concurrency) {
    const batch = members.slice(start, start + concurrency);
    const hydrated = await Promise.all(
      batch.map(async (member) => {
        if (member.photoDataUrl) return member;
        try {
          return await onHydrateMember(member);
        } catch {
          return member;
        }
      })
    );
    hydrated.forEach((item, offset) => {
      results[start + offset] = item;
    });
  }
  return results;
}
