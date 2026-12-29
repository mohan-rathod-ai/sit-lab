// Server-only Supabase query layer for the SIT Lab Academic Library.
// Reads synchronized metadata from Supabase tables only; never fabricates data.
import { getSupabaseAdmin } from './supabase-admin';
import { getLibraryConfigStatus, getConfiguredRootFolderId, isValidDriveId } from './google-drive-library';
import { scoreItemForStudent } from './library-classifier';
import {
  LIBRARY_CATEGORIES,
  getCategoryLabel,
  type LibraryApprovedRoot,
  type LibraryBreadcrumb,
  type LibraryBrowseMode,
  type LibraryBrowseResponse,
  type LibraryConfigStatus,
  type LibraryFacetCounts,
  type LibraryFolder,
  type LibraryItem,
  type LibraryResourceCategory,
  type LibrarySearchResponse,
  type LibraryStudentProfile,
} from './library-types';

function mapFolderRow(row: Record<string, unknown>): LibraryFolder {
  return {
    id: String(row.id),
    rootId: String(row.root_id),
    parentId: row.parent_id ? String(row.parent_id) : null,
    name: String(row.name || 'Folder'),
    pathNames: Array.isArray(row.path_names) ? row.path_names.map(String) : [],
    pathIds: Array.isArray(row.path_ids) ? row.path_ids.map(String) : [],
    depth: Number(row.depth ?? 0),
    webViewLink: row.web_view_link ? String(row.web_view_link) : null,
    resourceKey: row.resource_key ? String(row.resource_key) : null,
    accessibilityStatus: (row.accessibility_status as LibraryFolder['accessibilityStatus']) || 'accessible',
    academicYear: row.academic_year ? String(row.academic_year) : null,
    department: row.department ? String(row.department) : null,
    branch: row.branch ? String(row.branch) : null,
    semester: row.semester ? String(row.semester) : null,
    subject: row.subject ? String(row.subject) : null,
    module: row.module ? String(row.module) : null,
    defaultCategory: row.default_category ? (String(row.default_category) as LibraryResourceCategory) : null,
    itemCount: Number(row.item_count ?? 0),
    subfolderCount: Number(row.subfolder_count ?? 0),
    isHidden: Boolean(row.is_hidden),
    modifiedTime: row.modified_time ? String(row.modified_time) : null,
  };
}

function mapItemRow(row: Record<string, unknown>): LibraryItem {
  return {
    id: String(row.id),
    rootId: String(row.root_id),
    parentFolderId: row.parent_folder_id ? String(row.parent_folder_id) : null,
    shortcutTargetId: row.shortcut_target_id ? String(row.shortcut_target_id) : null,
    rawName: String(row.raw_name || row.title || 'Untitled'),
    title: String(row.title || row.raw_name || 'Untitled'),
    mimeType: String(row.mime_type || 'application/octet-stream'),
    fileKind: (row.file_kind as LibraryItem['fileKind']) || 'other',
    category: (row.category as LibraryResourceCategory) || 'uncategorized',
    classificationSource: (row.classification_source as LibraryItem['classificationSource']) || 'auto',
    classificationConfidence: Number(row.classification_confidence ?? 0),
    academicYear: row.academic_year ? String(row.academic_year) : null,
    department: row.department ? String(row.department) : null,
    branch: row.branch ? String(row.branch) : null,
    semester: row.semester ? String(row.semester) : null,
    subject: row.subject ? String(row.subject) : null,
    module: row.module ? String(row.module) : null,
    pathNames: Array.isArray(row.path_names) ? row.path_names.map(String) : [],
    pathIds: Array.isArray(row.path_ids) ? row.path_ids.map(String) : [],
    fileSizeBytes: row.file_size_bytes !== null && row.file_size_bytes !== undefined ? Number(row.file_size_bytes) : null,
    webViewLink: row.web_view_link ? String(row.web_view_link) : null,
    resourceKey: row.resource_key ? String(row.resource_key) : null,
    thumbnailLink: row.thumbnail_link ? String(row.thumbnail_link) : null,
    accessibilityStatus: (row.accessibility_status as LibraryItem['accessibilityStatus']) || 'accessible',
    isBrokenLink: Boolean(row.is_broken_link),
    brokenReason: row.broken_reason ? String(row.broken_reason) : null,
    isFeatured: Boolean(row.is_featured),
    isHidden: Boolean(row.is_hidden),
    contentExtractable: Boolean(row.content_extractable),
    driveCreatedTime: row.drive_created_time ? String(row.drive_created_time) : null,
    driveModifiedTime: row.drive_modified_time ? String(row.drive_modified_time) : null,
    firstSeenAt: String(row.first_seen_at || new Date().toISOString()),
    syncedAt: String(row.synced_at || new Date().toISOString()),
  };
}

function emptyFacets(): LibraryFacetCounts {
  return {
    semesters: [],
    departments: [],
    subjects: [],
    categories: LIBRARY_CATEGORIES.map((c) => ({ id: c.id, label: c.label, count: 0 })),
    academicYears: [],
  };
}

async function computeFacets(): Promise<LibraryFacetCounts> {
  const adminDb = getSupabaseAdmin();
  if (!adminDb) return emptyFacets();

  const { data } = await adminDb
    .from('library_items')
    .select('semester, department, subject, category, academic_year')
    .eq('is_deleted', false)
    .eq('is_hidden', false)
    .limit(5000);

  if (!data) return emptyFacets();

  const semesters = new Set<string>();
  const departments = new Set<string>();
  const subjects = new Set<string>();
  const academicYears = new Set<string>();
  const catCounts = new Map<string, number>();

  for (const row of data) {
    if (row.semester) semesters.add(row.semester);
    if (row.department) departments.add(row.department);
    if (row.subject) subjects.add(row.subject);
    if (row.academic_year) academicYears.add(row.academic_year);
    const cat = row.category || 'uncategorized';
    catCounts.set(cat, (catCounts.get(cat) ?? 0) + 1);
  }

  return {
    semesters: Array.from(semesters).sort(),
    departments: Array.from(departments).sort(),
    subjects: Array.from(subjects).sort(),
    academicYears: Array.from(academicYears).sort().reverse(),
    categories: LIBRARY_CATEGORIES.map((c) => ({
      id: c.id,
      label: getCategoryLabel(c.id),
      count: catCounts.get(c.id) ?? 0,
    })).filter((c) => c.count > 0),
  };
}

export async function browseLibrary(params: {
  folderId?: string | null;
  mode?: LibraryBrowseMode;
  page?: number;
  pageSize?: number;
  student?: LibraryStudentProfile | null;
}): Promise<LibraryBrowseResponse> {
  const status = getLibraryConfigStatus();
  const mode: LibraryBrowseMode = params.mode === 'explore' ? 'explore' : 'my-semester';
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(60, Math.max(10, Math.floor(params.pageSize ?? 24)));

  if (!status.supabaseConfigured) {
    return {
      configured: false,
      status,
      mode,
      currentFolder: null,
      breadcrumbs: [{ id: null, name: 'Academic Library' }],
      folders: [],
      items: [],
      featuredItems: [],
      facets: emptyFacets(),
      totalFolders: 0,
      totalItems: 0,
      hasMore: false,
      page,
      pageSize,
      lastSyncedAt: null,
    };
  }

  const adminDb = getSupabaseAdmin()!;
  const rootId = getConfiguredRootFolderId();

  try {
    // Load enabled root metadata
    const { data: rootRow } = await adminDb
      .from('library_approved_roots')
      .select('id, last_synced_at, folder_count, file_count')
      .eq('id', rootId)
      .maybeSingle();

    const targetFolderId =
      params.folderId && isValidDriveId(params.folderId) ? params.folderId : rootId;

    let currentFolder: LibraryFolder | null = null;
    const breadcrumbs: LibraryBreadcrumb[] = [{ id: null, name: 'Academic Library' }];

    if (targetFolderId !== rootId) {
      const { data: folderRow } = await adminDb
        .from('library_folders')
        .select('*')
        .eq('id', targetFolderId)
        .eq('is_deleted', false)
        .eq('is_hidden', false)
        .maybeSingle();

      if (folderRow) {
        currentFolder = mapFolderRow(folderRow);
        const ids = currentFolder.pathIds;
        const names = currentFolder.pathNames;
        for (let i = 0; i < Math.min(ids.length, names.length); i++) {
          breadcrumbs.push({ id: ids[i], name: names[i] });
        }
      }
    }

    // Query direct subfolders
    const { data: childFolderRows, error: fErr } = await adminDb
      .from('library_folders')
      .select('*')
      .eq('parent_id', currentFolder ? currentFolder.id : rootId)
      .eq('is_deleted', false)
      .eq('is_hidden', false)
      .order('name', { ascending: true });

    if (fErr) {
      throw new Error(fErr.message);
    }

    let folders = (childFolderRows ?? []).map(mapFolderRow);

    // Query direct items in the current folder
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data: itemRows, count: totalItems, error: iErr } = await adminDb
      .from('library_items')
      .select('*', { count: 'exact' })
      .eq('parent_folder_id', currentFolder ? currentFolder.id : rootId)
      .eq('is_deleted', false)
      .eq('is_hidden', false)
      .order('is_featured', { ascending: false })
      .order('drive_modified_time', { ascending: false, nullsFirst: false })
      .range(from, to);

    if (iErr) {
      throw new Error(iErr.message);
    }

    let items = (itemRows ?? []).map(mapItemRow);

    // Personalize ordering in My Semester mode without hiding accessible items
    if (mode === 'my-semester' && params.student) {
      folders = [...folders].sort((a, b) => {
        const scoreDiff = scoreItemForStudent(b, params.student) - scoreItemForStudent(a, params.student);
        return scoreDiff !== 0 ? scoreDiff : a.name.localeCompare(b.name);
      });
      items = [...items].sort((a, b) => {
        const scoreDiff = scoreItemForStudent(b, params.student) - scoreItemForStudent(a, params.student);
        return scoreDiff !== 0 ? scoreDiff : a.title.localeCompare(b.title);
      });
    }

    // Featured items shown at root level only
    let featuredItems: LibraryItem[] = [];
    if (!currentFolder) {
      const { data: featRows } = await adminDb
        .from('library_items')
        .select('*')
        .eq('is_featured', true)
        .eq('is_deleted', false)
        .eq('is_hidden', false)
        .order('drive_modified_time', { ascending: false, nullsFirst: false })
        .limit(8);
      featuredItems = (featRows ?? []).map(mapItemRow);
    }

    const facets = await computeFacets();

    return {
      configured: true,
      status,
      mode,
      currentFolder,
      breadcrumbs,
      folders,
      items,
      featuredItems,
      facets,
      totalFolders: folders.length,
      totalItems: totalItems ?? items.length,
      hasMore: (totalItems ?? 0) > from + items.length,
      page,
      pageSize,
      lastSyncedAt: rootRow?.last_synced_at ? String(rootRow.last_synced_at) : null,
    };
  } catch (err) {
    return {
      configured: true,
      status,
      mode,
      currentFolder: null,
      breadcrumbs: [{ id: null, name: 'Academic Library' }],
      folders: [],
      items: [],
      featuredItems: [],
      facets: emptyFacets(),
      totalFolders: 0,
      totalItems: 0,
      hasMore: false,
      page,
      pageSize,
      lastSyncedAt: null,
      error: err instanceof Error ? err.message : 'Failed to load Academic Library.',
    };
  }
}

export async function searchLibrary(params: {
  query?: string;
  category?: string;
  semester?: string;
  department?: string;
  subject?: string;
  academicYear?: string;
  ids?: string[];
  page?: number;
  pageSize?: number;
  student?: LibraryStudentProfile | null;
}): Promise<LibrarySearchResponse> {
  const status = getLibraryConfigStatus();
  const query = (params.query ?? '').trim().slice(0, 120);
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(60, Math.max(10, Math.floor(params.pageSize ?? 24)));

  if (!status.supabaseConfigured) {
    return {
      configured: false,
      status,
      query,
      searchScope: 'metadata',
      items: [],
      facets: emptyFacets(),
      total: 0,
      page,
      pageSize,
      hasMore: false,
    };
  }

  const adminDb = getSupabaseAdmin()!;

  try {
    let qb = adminDb
      .from('library_items')
      .select('*', { count: 'exact' })
      .eq('is_deleted', false)
      .eq('is_hidden', false);

    if (params.ids && params.ids.length > 0) {
      const safeIds = params.ids.filter(isValidDriveId).slice(0, 100);
      if (safeIds.length === 0) {
        return {
          configured: true,
          status,
          query,
          searchScope: 'metadata',
          items: [],
          facets: await computeFacets(),
          total: 0,
          page,
          pageSize,
          hasMore: false,
        };
      }
      qb = qb.in('id', safeIds);
    }

    if (params.category && params.category !== 'all') qb = qb.eq('category', params.category);
    if (params.semester && params.semester !== 'all') qb = qb.eq('semester', params.semester);
    if (params.department && params.department !== 'all') qb = qb.eq('department', params.department);
    if (params.subject && params.subject !== 'all') qb = qb.eq('subject', params.subject);
    if (params.academicYear && params.academicYear !== 'all') qb = qb.eq('academic_year', params.academicYear);

    if (query) {
      const safeLike = query.replace(/[%_,()]/g, ' ').trim();
      if (safeLike) {
        qb = qb.or(
          `title.ilike.%${safeLike}%,raw_name.ilike.%${safeLike}%,subject.ilike.%${safeLike}%,module.ilike.%${safeLike}%,department.ilike.%${safeLike}%,semester.ilike.%${safeLike}%,academic_year.ilike.%${safeLike}%,category.ilike.%${safeLike}%`
        );
      }
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    const { data, count, error } = await qb
      .order('is_featured', { ascending: false })
      .order('drive_modified_time', { ascending: false, nullsFirst: false })
      .range(from, to);

    if (error) throw new Error(error.message);

    let items = (data ?? []).map(mapItemRow);
    if (params.student && !query) {
      items = [...items].sort((a, b) => scoreItemForStudent(b, params.student) - scoreItemForStudent(a, params.student));
    }

    const facets = await computeFacets();

    return {
      configured: true,
      status,
      query,
      searchScope: 'metadata',
      items,
      facets,
      total: count ?? items.length,
      page,
      pageSize,
      hasMore: (count ?? 0) > from + items.length,
    };
  } catch (err) {
    return {
      configured: true,
      status,
      query,
      searchScope: 'metadata',
      items: [],
      facets: emptyFacets(),
      total: 0,
      page,
      pageSize,
      hasMore: false,
      error: err instanceof Error ? err.message : 'Library search failed.',
    };
  }
}

export async function getLibraryResourceById(fileId: string): Promise<{
  configured: boolean;
  status: LibraryConfigStatus;
  item: LibraryItem | null;
  breadcrumbs: LibraryBreadcrumb[];
  related: LibraryItem[];
}> {
  const status = getLibraryConfigStatus();
  if (!status.supabaseConfigured || !isValidDriveId(fileId)) {
    return {
      configured: status.supabaseConfigured,
      status,
      item: null,
      breadcrumbs: [{ id: null, name: 'Academic Library' }],
      related: [],
    };
  }

  const adminDb = getSupabaseAdmin()!;
  const { data: row } = await adminDb
    .from('library_items')
    .select('*')
    .eq('id', fileId.trim())
    .eq('is_deleted', false)
    .eq('is_hidden', false)
    .maybeSingle();

  if (!row) {
    return {
      configured: true,
      status,
      item: null,
      breadcrumbs: [{ id: null, name: 'Academic Library' }],
      related: [],
    };
  }

  const item = mapItemRow(row);
  const breadcrumbs: LibraryBreadcrumb[] = [{ id: null, name: 'Academic Library' }];
  for (let i = 0; i < Math.min(item.pathIds.length, item.pathNames.length); i++) {
    breadcrumbs.push({ id: item.pathIds[i], name: item.pathNames[i] });
  }

  let related: LibraryItem[] = [];
  if (item.parentFolderId) {
    const { data: relRows } = await adminDb
      .from('library_items')
      .select('*')
      .eq('parent_folder_id', item.parentFolderId)
      .neq('id', item.id)
      .eq('is_deleted', false)
      .eq('is_hidden', false)
      .limit(6);
    related = (relRows ?? []).map(mapItemRow);
  }

  return { configured: true, status, item, breadcrumbs, related };
}

export async function getLibraryAdminOverview(): Promise<{
  status: LibraryConfigStatus;
  roots: LibraryApprovedRoot[];
  folders: LibraryFolder[];
  mappings: Array<Record<string, unknown>>;
  syncLogs: Array<Record<string, unknown>>;
  featuredItems: LibraryItem[];
  brokenItems: LibraryItem[];
  recentItems: LibraryItem[];
}> {
  const status = getLibraryConfigStatus();
  const adminDb = getSupabaseAdmin();
  if (!adminDb) {
    return {
      status,
      roots: [],
      folders: [],
      mappings: [],
      syncLogs: [],
      featuredItems: [],
      brokenItems: [],
      recentItems: [],
    };
  }

  const [rootsRes, foldersRes, mappingsRes, logsRes, featRes, brokenRes, recentRes] = await Promise.all([
    adminDb.from('library_approved_roots').select('*').order('created_at', { ascending: true }),
    adminDb.from('library_folders').select('*').eq('is_deleted', false).order('depth', { ascending: true }).order('name', { ascending: true }).limit(250),
    adminDb.from('library_folder_mappings').select('*').order('updated_at', { ascending: false }).limit(200),
    adminDb.from('library_sync_logs').select('*').order('started_at', { ascending: false }).limit(30),
    adminDb.from('library_items').select('*').eq('is_featured', true).eq('is_deleted', false).limit(50),
    adminDb.from('library_items').select('*').eq('is_broken_link', true).eq('is_deleted', false).limit(50),
    adminDb.from('library_items').select('*').eq('is_deleted', false).order('synced_at', { ascending: false }).limit(60),
  ]);

  const roots: LibraryApprovedRoot[] = (rootsRes.data ?? []).map((r) => ({
    id: String(r.id),
    label: String(r.label),
    description: r.description ? String(r.description) : null,
    enabled: Boolean(r.enabled),
    syncFrequency: r.sync_frequency as LibraryApprovedRoot['syncFrequency'],
    maxDepth: Number(r.max_depth ?? 10),
    lastSyncedAt: r.last_synced_at ? String(r.last_synced_at) : null,
    lastStatus: r.last_status as LibraryApprovedRoot['lastStatus'],
    lastError: r.last_error ? String(r.last_error) : null,
    folderCount: Number(r.folder_count ?? 0),
    fileCount: Number(r.file_count ?? 0),
  }));

  return {
    status,
    roots,
    folders: (foldersRes.data ?? []).map(mapFolderRow),
    mappings: (mappingsRes.data ?? []) as Array<Record<string, unknown>>,
    syncLogs: (logsRes.data ?? []) as Array<Record<string, unknown>>,
    featuredItems: (featRes.data ?? []).map(mapItemRow),
    brokenItems: (brokenRes.data ?? []).map(mapItemRow),
    recentItems: (recentRes.data ?? []).map(mapItemRow),
  };
}
