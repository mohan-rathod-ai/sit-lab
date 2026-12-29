// Server-only Google Drive API v3 client, bounded recursive BFS discovery,
// Supabase metadata synchronization engine, and on-demand PDF/text extraction.
// NEVER import this module into any 'use client' component.
import { getSupabaseAdmin, isSupabaseAdminConfigured } from './supabase-admin';
import {
  DEFAULT_LIBRARY_ROOT_ID,
  buildSafeDriveViewUrl,
  detectFileKind,
  isContentExtractable,
  type LibraryConfigStatus,
  type LibraryExtractionResult,
  type LibraryFolderMapping,
  type LibrarySyncResult,
} from './library-types';
import { classifyLibraryResource, cleanDisplayTitle } from './library-classifier';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const SHORTCUT_MIME = 'application/vnd.google-apps.shortcut';
const GOOGLE_DOC_MIME = 'application/vnd.google-apps.document';
const DRIVE_ID_REGEX = /^[a-zA-Z0-9_-]{10,120}$/;

const MAX_NODES_DEFAULT = 2500;
const MAX_DEPTH_DEFAULT = 10;
const MAX_PAGE_SIZE = 100;
const MAX_EXTRACT_BYTES = 10 * 1024 * 1024; // 10 MB safety cap
const MAX_EXTRACT_CHARS = 18_000;
const MAX_RETRIES = 3;

export interface RawDriveFile {
  id: string;
  name: string;
  mimeType: string;
  parents?: string[];
  size?: string;
  createdTime?: string;
  modifiedTime?: string;
  webViewLink?: string;
  thumbnailLink?: string;
  resourceKey?: string;
  trashed?: boolean;
  capabilities?: { canDownload?: boolean; canListChildren?: boolean };
  shortcutDetails?: {
    targetId?: string;
    targetMimeType?: string;
    targetResourceKey?: string;
  };
}

export interface DiscoveredFolderRecord {
  id: string;
  rootId: string;
  parentId: string | null;
  name: string;
  pathNames: string[];
  pathIds: string[];
  depth: number;
  webViewLink: string | null;
  resourceKey: string | null;
  accessibilityStatus: 'accessible' | 'restricted' | 'inaccessible' | 'broken';
  itemCount: number;
  subfolderCount: number;
  createdTime: string | null;
  modifiedTime: string | null;
}

export interface DiscoveredFileRecord {
  id: string;
  rootId: string;
  parentFolderId: string | null;
  shortcutTargetId: string | null;
  rawName: string;
  mimeType: string;
  pathNames: string[];
  pathIds: string[];
  fileSizeBytes: number | null;
  webViewLink: string | null;
  resourceKey: string | null;
  thumbnailLink: string | null;
  accessibilityStatus: 'accessible' | 'restricted' | 'inaccessible' | 'broken';
  isBrokenLink: boolean;
  brokenReason: string | null;
  createdTime: string | null;
  modifiedTime: string | null;
}

export function isValidDriveId(raw: unknown): raw is string {
  return typeof raw === 'string' && DRIVE_ID_REGEX.test(raw.trim());
}

export function getConfiguredRootFolderId(): string {
  const raw = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID?.trim();
  return raw && isValidDriveId(raw) ? raw : DEFAULT_LIBRARY_ROOT_ID;
}

export function getDriveApiKey(): string | null {
  const raw = process.env.GOOGLE_DRIVE_API_KEY?.trim() ?? '';
  if (!raw || raw.length < 16 || /\s/.test(raw)) return null;
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code < 0x21 || code > 0x7e) return null;
  }
  return raw;
}

export function getLibraryConfigStatus(): LibraryConfigStatus {
  const driveKeyConfigured = Boolean(getDriveApiKey());
  const supabaseConfigured = isSupabaseAdminConfigured();
  const rootFolderId = getConfiguredRootFolderId();
  const missingEnvVars: string[] = [];

  if (!driveKeyConfigured) missingEnvVars.push('GOOGLE_DRIVE_API_KEY');
  if (!supabaseConfigured) {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()) missingEnvVars.push('NEXT_PUBLIC_SUPABASE_URL');
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) missingEnvVars.push('SUPABASE_SERVICE_ROLE_KEY');
  }

  let message: string | null = null;
  if (!driveKeyConfigured && !supabaseConfigured) {
    message = 'Academic Library requires GOOGLE_DRIVE_API_KEY and Supabase server credentials (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY).';
  } else if (!driveKeyConfigured) {
    message = 'Set GOOGLE_DRIVE_API_KEY on the server to synchronize resources from Google Drive.';
  } else if (!supabaseConfigured) {
    message = 'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY and apply lib/supabase-migrations-library.sql to store synced Academic Library metadata.';
  }

  return {
    driveKeyConfigured,
    rootFolderId,
    supabaseConfigured,
    readyForSync: driveKeyConfigured && supabaseConfigured,
    missingEnvVars,
    message,
  };
}

function redactKeyFromMessage(msg: string, apiKey?: string | null): string {
  let cleaned = msg.replace(/key=[A-Za-z0-9_-]+/gi, 'key=[redacted]');
  if (apiKey && apiKey.length >= 8) {
    cleaned = cleaned.split(apiKey).join('[redacted]');
  }
  return cleaned.slice(0, 260);
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export class DriveApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'DriveApiError';
    this.status = status;
  }
}

async function driveFetch(
  url: URL,
  apiKey: string,
  options?: { resourceKey?: string | null; timeoutMs?: number; responseType?: 'json' | 'bytes' | 'text' }
): Promise<Response> {
  const timeoutMs = options?.timeoutMs ?? 15_000;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const headers: Record<string, string> = {};
    if (options?.resourceKey && /^[\x21-\x7e]+$/.test(options.resourceKey)) {
      headers['X-Goog-Drive-Resource-Keys'] = options.resourceKey;
    }

    let res: Response;
    try {
      res = await fetch(url.toString(), {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(timeoutMs),
        cache: 'no-store',
      });
    } catch (err) {
      if (attempt < MAX_RETRIES) {
        await sleep(300 * Math.pow(2, attempt));
        continue;
      }
      const msg = err instanceof Error ? err.message : 'Network error contacting Google Drive.';
      throw new DriveApiError(0, redactKeyFromMessage(msg, apiKey));
    }

    if (res.ok) return res;

    if ((res.status === 429 || res.status === 500 || res.status === 502 || res.status === 503) && attempt < MAX_RETRIES) {
      const retryAfter = Number(res.headers.get('retry-after') || '0');
      const delayMs = retryAfter > 0 ? Math.min(retryAfter * 1000, 4000) : 350 * Math.pow(2, attempt);
      await sleep(delayMs);
      continue;
    }

    let errMsg = `Google Drive API returned HTTP ${res.status}.`;
    try {
      const errBody = await res.json() as { error?: { message?: string } };
      if (errBody?.error?.message) {
        errMsg = redactKeyFromMessage(errBody.error.message, apiKey);
      }
    } catch {
      // Non-JSON response
    }
    throw new DriveApiError(res.status, errMsg);
  }

  throw new DriveApiError(500, 'Google Drive API request failed after retries.');
}

async function fetchDriveFolderMetadata(
  folderId: string,
  apiKey: string,
  resourceKey?: string | null
): Promise<RawDriveFile> {
  const url = new URL(`${DRIVE_API_BASE}/files/${encodeURIComponent(folderId)}`);
  url.searchParams.set('key', apiKey);
  url.searchParams.set('fields', 'id,name,mimeType,parents,createdTime,modifiedTime,webViewLink,resourceKey,trashed,capabilities');
  url.searchParams.set('supportsAllDrives', 'true');
  if (resourceKey) url.searchParams.set('resourceKey', resourceKey);

  const res = await driveFetch(url, apiKey, {
    resourceKey: resourceKey ? `${folderId}/${resourceKey}` : null,
  });
  return (await res.json()) as RawDriveFile;
}

async function listDriveFolderChildren(
  folderId: string,
  apiKey: string,
  resourceKey?: string | null
): Promise<RawDriveFile[]> {
  const collected: RawDriveFile[] = [];
  let pageToken: string | undefined;
  let pages = 0;

  while (pages < 20) {
    pages++;
    const url = new URL(`${DRIVE_API_BASE}/files`);
    url.searchParams.set('key', apiKey);
    url.searchParams.set('q', `'${folderId}' in parents and trashed = false`);
    url.searchParams.set('pageSize', String(MAX_PAGE_SIZE));
    url.searchParams.set('orderBy', 'folder,name');
    url.searchParams.set('includeItemsFromAllDrives', 'true');
    url.searchParams.set('supportsAllDrives', 'true');
    url.searchParams.set(
      'fields',
      'nextPageToken,files(id,name,mimeType,parents,size,createdTime,modifiedTime,webViewLink,thumbnailLink,resourceKey,trashed,capabilities,shortcutDetails)'
    );
    if (pageToken) url.searchParams.set('pageToken', pageToken);

    const res = await driveFetch(url, apiKey, {
      resourceKey: resourceKey ? `${folderId}/${resourceKey}` : null,
    });
    const json = (await res.json()) as { files?: RawDriveFile[]; nextPageToken?: string };
    if (Array.isArray(json.files)) {
      collected.push(...json.files);
    }
    if (!json.nextPageToken) break;
    pageToken = json.nextPageToken;
  }

  return collected;
}

/**
 * Bounded iterative breadth-first discovery of an approved Google Drive folder tree.
 * Handles pagination, cycles, shortcuts, duplicates, inaccessible folders, and rate limits.
 */
export async function discoverDriveHierarchy(params: {
  rootFolderId: string;
  apiKey: string;
  maxDepth?: number;
  maxNodes?: number;
}): Promise<{
  folders: DiscoveredFolderRecord[];
  files: DiscoveredFileRecord[];
  errors: string[];
  skippedCount: number;
  truncated: boolean;
}> {
  const maxDepth = Math.min(20, Math.max(1, params.maxDepth ?? MAX_DEPTH_DEFAULT));
  const maxNodes = Math.min(5000, Math.max(10, params.maxNodes ?? MAX_NODES_DEFAULT));

  const folders: DiscoveredFolderRecord[] = [];
  const files: DiscoveredFileRecord[] = [];
  const folderMap = new Map<string, DiscoveredFolderRecord>();
  const seenFiles = new Set<string>();
  const visitedFolders = new Set<string>();
  const errors: string[] = [];
  let skippedCount = 0;
  let truncated = false;

  const rootMeta = await fetchDriveFolderMetadata(params.rootFolderId, params.apiKey);
  if (rootMeta.mimeType !== FOLDER_MIME) {
    throw new DriveApiError(400, 'The configured root ID is not a Google Drive folder.');
  }

  const rootRecord: DiscoveredFolderRecord = {
    id: rootMeta.id,
    rootId: params.rootFolderId,
    parentId: null,
    name: rootMeta.name || 'Academic Library',
    pathNames: [],
    pathIds: [],
    depth: 0,
    webViewLink: buildSafeDriveViewUrl({
      id: rootMeta.id,
      mimeType: FOLDER_MIME,
      webViewLink: rootMeta.webViewLink,
      resourceKey: rootMeta.resourceKey,
    }),
    resourceKey: rootMeta.resourceKey || null,
    accessibilityStatus: 'accessible',
    itemCount: 0,
    subfolderCount: 0,
    createdTime: rootMeta.createdTime || null,
    modifiedTime: rootMeta.modifiedTime || null,
  };

  folders.push(rootRecord);
  folderMap.set(rootRecord.id, rootRecord);

  const queue: Array<{
    id: string;
    resourceKey: string | null;
    pathNames: string[];
    pathIds: string[];
    depth: number;
  }> = [
    {
      id: rootRecord.id,
      resourceKey: rootRecord.resourceKey,
      pathNames: [],
      pathIds: [],
      depth: 0,
    },
  ];
  visitedFolders.add(rootRecord.id);

  while (queue.length > 0) {
    if (folders.length + files.length >= maxNodes) {
      truncated = true;
      errors.push(`Traversal stopped at safety limit (${maxNodes} items).`);
      break;
    }

    const current = queue.shift()!;
    if (current.depth >= maxDepth) {
      skippedCount++;
      continue;
    }

    let children: RawDriveFile[] = [];
    try {
      children = await listDriveFolderChildren(current.id, params.apiKey, current.resourceKey);
    } catch (err) {
      const parentRec = folderMap.get(current.id);
      if (parentRec) {
        parentRec.accessibilityStatus =
          err instanceof DriveApiError && (err.status === 403 || err.status === 404)
            ? err.status === 404
              ? 'broken'
              : 'restricted'
            : 'inaccessible';
      }
      const msg = err instanceof Error ? err.message : 'Unable to list folder.';
      errors.push(`Folder "${current.pathNames.at(-1) || current.id}": ${msg}`);
      continue;
    }

    for (const entry of children) {
      if (entry.trashed) {
        skippedCount++;
        continue;
      }

      const isShortcut = entry.mimeType === SHORTCUT_MIME;
      const effectiveMime = isShortcut ? entry.shortcutDetails?.targetMimeType || entry.mimeType : entry.mimeType;
      const effectiveId = isShortcut ? entry.shortcutDetails?.targetId || entry.id : entry.id;
      const effectiveResourceKey = isShortcut
        ? entry.shortcutDetails?.targetResourceKey || entry.resourceKey || null
        : entry.resourceKey || null;

      if (effectiveMime === FOLDER_MIME) {
        if (visitedFolders.has(effectiveId)) {
          skippedCount++;
          continue;
        }
        visitedFolders.add(effectiveId);

        const folderRec: DiscoveredFolderRecord = {
          id: effectiveId,
          rootId: params.rootFolderId,
          parentId: current.id,
          name: entry.name || 'Untitled Folder',
          pathNames: [...current.pathNames, entry.name || 'Untitled Folder'],
          pathIds: [...current.pathIds, effectiveId],
          depth: current.depth + 1,
          webViewLink: buildSafeDriveViewUrl({
            id: effectiveId,
            mimeType: FOLDER_MIME,
            webViewLink: isShortcut ? undefined : entry.webViewLink,
            resourceKey: effectiveResourceKey,
          }),
          resourceKey: effectiveResourceKey,
          accessibilityStatus: 'accessible',
          itemCount: 0,
          subfolderCount: 0,
          createdTime: entry.createdTime || null,
          modifiedTime: entry.modifiedTime || null,
        };

        folders.push(folderRec);
        folderMap.set(folderRec.id, folderRec);

        const parentRec = folderMap.get(current.id);
        if (parentRec) parentRec.subfolderCount += 1;

        queue.push({
          id: effectiveId,
          resourceKey: effectiveResourceKey,
          pathNames: folderRec.pathNames,
          pathIds: folderRec.pathIds,
          depth: folderRec.depth,
        });
        continue;
      }

      // Skip duplicates across shortcut aliases / multi-parented Drive files
      if (seenFiles.has(entry.id)) {
        skippedCount++;
        continue;
      }
      seenFiles.add(entry.id);

      const brokenShortcut = isShortcut && !entry.shortcutDetails?.targetId;
      const sizeNum = entry.size ? Number(entry.size) : null;
      const fileSizeBytes = sizeNum !== null && Number.isFinite(sizeNum) && sizeNum > 0 ? sizeNum : null;
      const safeLink = brokenShortcut
        ? null
        : buildSafeDriveViewUrl({
            id: entry.id,
            shortcutTargetId: isShortcut ? entry.shortcutDetails?.targetId : null,
            webViewLink: isShortcut ? undefined : entry.webViewLink,
            resourceKey: effectiveResourceKey,
            mimeType: effectiveMime,
          });

      const fileRec: DiscoveredFileRecord = {
        id: entry.id,
        rootId: params.rootFolderId,
        parentFolderId: current.id,
        shortcutTargetId: isShortcut ? entry.shortcutDetails?.targetId || null : null,
        rawName: entry.name || 'Untitled Document',
        mimeType: effectiveMime,
        pathNames: current.pathNames,
        pathIds: current.pathIds,
        fileSizeBytes,
        webViewLink: safeLink,
        resourceKey: effectiveResourceKey,
        thumbnailLink: entry.thumbnailLink || null,
        accessibilityStatus: brokenShortcut ? 'broken' : 'accessible',
        isBrokenLink: brokenShortcut || !safeLink,
        brokenReason: brokenShortcut ? 'Google Drive shortcut target is missing or inaccessible.' : !safeLink ? 'Missing valid view URL.' : null,
        createdTime: entry.createdTime || null,
        modifiedTime: entry.modifiedTime || null,
      };

      files.push(fileRec);

      // Increment direct + ancestor folder item counts (including root) so every folder shows accurate counts
      const directParent = folderMap.get(current.id);
      if (directParent) directParent.itemCount += 1;
      for (const ancestorId of current.pathIds) {
        if (ancestorId === current.id) continue;
        const anc = folderMap.get(ancestorId);
        if (anc) anc.itemCount += 1;
      }
      if (current.id !== params.rootFolderId && !current.pathIds.includes(params.rootFolderId)) {
        const rootRec = folderMap.get(params.rootFolderId);
        if (rootRec) rootRec.itemCount += 1;
      }
    }
  }

  return { folders, files, errors, skippedCount, truncated };
}

/**
 * Synchronizes an approved Google Drive root folder tree into Supabase metadata tables.
 * Detects added, renamed, moved, updated, and deleted records while preserving stable IDs.
 */
export async function syncLibraryRoot(params: {
  rootId?: string;
  runType: 'initial' | 'manual' | 'cron';
  triggeredBy?: string | null;
}): Promise<LibrarySyncResult> {
  const rootId = params.rootId && isValidDriveId(params.rootId)
    ? params.rootId
    : getConfiguredRootFolderId();

  const apiKey = getDriveApiKey();
  if (!apiKey) {
    return {
      ok: false,
      rootId,
      status: 'error',
      foldersScanned: 0,
      filesScanned: 0,
      addedCount: 0,
      renamedCount: 0,
      movedCount: 0,
      updatedCount: 0,
      deletedCount: 0,
      skippedCount: 0,
      brokenCount: 0,
      errors: [],
      errorMessage: 'GOOGLE_DRIVE_API_KEY is not configured on the server.',
    };
  }

  const adminDb = getSupabaseAdmin();
  if (!adminDb) {
    return {
      ok: false,
      rootId,
      status: 'error',
      foldersScanned: 0,
      filesScanned: 0,
      addedCount: 0,
      renamedCount: 0,
      movedCount: 0,
      updatedCount: 0,
      deletedCount: 0,
      skippedCount: 0,
      brokenCount: 0,
      errors: [],
      errorMessage: 'Supabase is not configured. Apply lib/supabase-migrations-library.sql and set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.',
    };
  }

  const nowIso = new Date().toISOString();

  // Ensure root row exists and mark running
  const { data: existingRoot } = await adminDb
    .from('library_approved_roots')
    .select('id, max_depth, enabled')
    .eq('id', rootId)
    .maybeSingle();

  if (!existingRoot) {
    await adminDb.from('library_approved_roots').insert({
      id: rootId,
      label: 'SIT Lab Academic Library',
      enabled: true,
      last_status: 'running',
      updated_at: nowIso,
    });
  } else {
    await adminDb
      .from('library_approved_roots')
      .update({ last_status: 'running', last_error: null, updated_at: nowIso })
      .eq('id', rootId);
  }

  const { data: logRow } = await adminDb
    .from('library_sync_logs')
    .insert({
      root_id: rootId,
      run_type: params.runType,
      status: 'running',
      triggered_by: params.triggeredBy ?? null,
      started_at: nowIso,
    })
    .select('id')
    .maybeSingle();

  const logId = logRow?.id as string | undefined;

  try {
    const discovered = await discoverDriveHierarchy({
      rootFolderId: rootId,
      apiKey,
      maxDepth: existingRoot?.max_depth ?? MAX_DEPTH_DEFAULT,
    });

    // Load admin-defined folder mappings
    const { data: mappingRows } = await adminDb.from('library_folder_mappings').select('*');
    const mappingsByFolderId = new Map<string, LibraryFolderMapping>();
    for (const row of mappingRows ?? []) {
      mappingsByFolderId.set(row.folder_id, {
        folderId: row.folder_id,
        academicYear: row.academic_year,
        department: row.department,
        branch: row.branch,
        semester: row.semester,
        subject: row.subject,
        module: row.module,
        category: row.category,
        notes: row.notes,
        updatedAt: row.updated_at,
      });
    }

    // Load existing folders & items for diff detection (preserving admin flags & first_seen_at)
    const { data: prevFolders } = await adminDb
      .from('library_folders')
      .select('id, is_hidden, is_deleted')
      .eq('root_id', rootId);
    const prevFolderMap = new Map<string, { is_hidden: boolean; is_deleted: boolean }>();
    for (const f of prevFolders ?? []) prevFolderMap.set(f.id, f);

    const { data: prevItems } = await adminDb
      .from('library_items')
      .select('id, raw_name, parent_folder_id, drive_modified_time, is_featured, is_hidden, is_deleted, first_seen_at, classification_source, category, academic_year, department, branch, semester, subject, module')
      .eq('root_id', rootId);

    const prevItemMap = new Map<string, (NonNullable<typeof prevItems>)[number]>();
    for (const item of prevItems ?? []) prevItemMap.set(item.id, item);

    // Upsert folders in chunks
    const folderPayloads = discovered.folders.map((folder) => {
      const cls = classifyLibraryResource({
        name: folder.name,
        pathNames: folder.pathNames.slice(0, -1),
        pathIds: folder.pathIds,
        isFolder: true,
        mappingsByFolderId,
      });
      const prev = prevFolderMap.get(folder.id);
      return {
        id: folder.id,
        root_id: rootId,
        parent_id: folder.parentId,
        name: folder.name,
        path_names: folder.pathNames,
        path_ids: folder.pathIds,
        depth: folder.depth,
        web_view_link: folder.webViewLink,
        resource_key: folder.resourceKey,
        accessibility_status: folder.accessibilityStatus,
        academic_year: cls.academicYear,
        department: cls.department,
        branch: cls.branch,
        semester: cls.semester,
        subject: cls.subject,
        module: cls.module,
        default_category: cls.category !== 'uncategorized' ? cls.category : null,
        item_count: folder.itemCount,
        subfolder_count: folder.subfolderCount,
        is_hidden: prev?.is_hidden ?? false,
        is_deleted: false,
        created_time: folder.createdTime,
        modified_time: folder.modifiedTime,
        last_seen_at: nowIso,
        synced_at: nowIso,
      };
    });

    for (let i = 0; i < folderPayloads.length; i += 200) {
      const slice = folderPayloads.slice(i, i + 200);
      const { error } = await adminDb.from('library_folders').upsert(slice, { onConflict: 'id' });
      if (error) throw new Error(`Failed to upsert library folders: ${error.message}`);
    }

    // Diff & upsert files
    let addedCount = 0;
    let renamedCount = 0;
    let movedCount = 0;
    let updatedCount = 0;
    let brokenCount = 0;

    const itemPayloads = discovered.files.map((file) => {
      const prev = prevItemMap.get(file.id);
      const cls = classifyLibraryResource({
        name: file.rawName,
        pathNames: file.pathNames,
        pathIds: file.pathIds,
        isFolder: false,
        mappingsByFolderId,
      });

      if (!prev) {
        addedCount++;
      } else {
        if (prev.raw_name !== file.rawName) renamedCount++;
        if (prev.parent_folder_id !== file.parentFolderId) movedCount++;
        if (prev.drive_modified_time !== file.modifiedTime || prev.is_deleted) updatedCount++;
      }
      if (file.isBrokenLink) brokenCount++;

      // Respect explicit admin_override on individual items if previously set
      const keepAdminOverride = prev?.classification_source === 'admin_override';

      return {
        id: file.id,
        root_id: rootId,
        parent_folder_id: file.parentFolderId,
        shortcut_target_id: file.shortcutTargetId,
        raw_name: file.rawName,
        title: cleanDisplayTitle(file.rawName),
        mime_type: file.mimeType,
        file_kind: detectFileKind(file.mimeType, file.rawName),
        category: keepAdminOverride ? prev.category : cls.category,
        classification_source: keepAdminOverride ? 'admin_override' : cls.source,
        classification_confidence: keepAdminOverride ? 1 : cls.confidence,
        academic_year: keepAdminOverride ? prev.academic_year : cls.academicYear,
        department: keepAdminOverride ? prev.department : cls.department,
        branch: keepAdminOverride ? prev.branch : cls.branch,
        semester: keepAdminOverride ? prev.semester : cls.semester,
        subject: keepAdminOverride ? prev.subject : cls.subject,
        module: keepAdminOverride ? prev.module : cls.module,
        path_names: file.pathNames,
        path_ids: file.pathIds,
        file_size_bytes: file.fileSizeBytes,
        web_view_link: file.webViewLink,
        resource_key: file.resourceKey,
        thumbnail_link: file.thumbnailLink,
        accessibility_status: file.accessibilityStatus,
        is_broken_link: file.isBrokenLink,
        broken_reason: file.brokenReason,
        is_featured: prev?.is_featured ?? false,
        is_hidden: prev?.is_hidden ?? false,
        is_deleted: false,
        content_extractable: isContentExtractable(file.mimeType),
        drive_created_time: file.createdTime,
        drive_modified_time: file.modifiedTime,
        first_seen_at: prev?.first_seen_at ?? nowIso,
        last_seen_at: nowIso,
        synced_at: nowIso,
      };
    });

    for (let i = 0; i < itemPayloads.length; i += 200) {
      const slice = itemPayloads.slice(i, i + 200);
      const { error } = await adminDb.from('library_items').upsert(slice, { onConflict: 'id' });
      if (error) throw new Error(`Failed to upsert library items: ${error.message}`);
    }

    // Soft-delete missing folders/files only when traversal completed without truncation
    let deletedCount = 0;
    if (!discovered.truncated) {
      const activeFolderIds = new Set(discovered.folders.map((f) => f.id));
      const staleFolderIds = Array.from(prevFolderMap.entries())
        .filter(([id, meta]) => !activeFolderIds.has(id) && !meta.is_deleted)
        .map(([id]) => id);
      if (staleFolderIds.length > 0) {
        await adminDb.from('library_folders').update({ is_deleted: true, synced_at: nowIso }).in('id', staleFolderIds);
      }

      const activeFileIds = new Set(discovered.files.map((f) => f.id));
      const staleFileIds = Array.from(prevItemMap.entries())
        .filter(([id, meta]) => !activeFileIds.has(id) && !meta.is_deleted)
        .map(([id]) => id);
      if (staleFileIds.length > 0) {
        deletedCount = staleFileIds.length;
        await adminDb.from('library_items').update({ is_deleted: true, synced_at: nowIso }).in('id', staleFileIds);
      }
    }

    const status: LibrarySyncResult['status'] = discovered.errors.length > 0 ? 'partial' : 'success';
    const doneIso = new Date().toISOString();

    await adminDb
      .from('library_approved_roots')
      .update({
        last_synced_at: doneIso,
        last_status: status,
        last_error: discovered.errors.length > 0 ? discovered.errors[0].slice(0, 300) : null,
        folder_count: discovered.folders.length,
        file_count: discovered.files.length,
        updated_at: doneIso,
      })
      .eq('id', rootId);

    if (logId) {
      await adminDb
        .from('library_sync_logs')
        .update({
          status,
          folders_scanned: discovered.folders.length,
          files_scanned: discovered.files.length,
          added_count: addedCount,
          renamed_count: renamedCount,
          moved_count: movedCount,
          updated_count: updatedCount,
          deleted_count: deletedCount,
          skipped_count: discovered.skippedCount,
          broken_count: brokenCount,
          error_message: discovered.errors.length > 0 ? discovered.errors[0].slice(0, 300) : null,
          error_details: discovered.errors.slice(0, 20),
          completed_at: doneIso,
        })
        .eq('id', logId);
    }

    return {
      ok: true,
      rootId,
      status,
      foldersScanned: discovered.folders.length,
      filesScanned: discovered.files.length,
      addedCount,
      renamedCount,
      movedCount,
      updatedCount,
      deletedCount,
      skippedCount: discovered.skippedCount,
      brokenCount,
      errors: discovered.errors,
    };
  } catch (err) {
    const message = redactKeyFromMessage(
      err instanceof Error ? err.message : 'Google Drive synchronization failed.',
      apiKey
    );
    const doneIso = new Date().toISOString();

    await adminDb
      .from('library_approved_roots')
      .update({ last_status: 'error', last_error: message, updated_at: doneIso })
      .eq('id', rootId);

    if (logId) {
      await adminDb
        .from('library_sync_logs')
        .update({
          status: 'error',
          error_message: message,
          error_details: [message],
          completed_at: doneIso,
        })
        .eq('id', logId);
    }

    return {
      ok: false,
      rootId,
      status: 'error',
      foldersScanned: 0,
      filesScanned: 0,
      addedCount: 0,
      renamedCount: 0,
      movedCount: 0,
      updatedCount: 0,
      deletedCount: 0,
      skippedCount: 0,
      brokenCount: 0,
      errors: [message],
      errorMessage: message,
    };
  }
}

/**
 * On-demand text extraction for Buddy AI on an approved, accessible Drive document.
 * NEVER stores or duplicates PDF binaries; preserves page markers for citations.
 */
export async function extractDriveDocumentText(fileId: string): Promise<LibraryExtractionResult> {
  const safeId = fileId.trim();
  if (!isValidDriveId(safeId)) {
    return {
      ok: false,
      fileId: safeId,
      title: 'Document',
      mimeType: '',
      webViewLink: '',
      pageCount: null,
      extractedChars: 0,
      truncated: false,
      isScannedOrEmpty: false,
      text: '',
      error: 'Invalid Google Drive document ID.',
    };
  }

  const apiKey = getDriveApiKey();
  if (!apiKey) {
    return {
      ok: false,
      fileId: safeId,
      title: 'Document',
      mimeType: '',
      webViewLink: '',
      pageCount: null,
      extractedChars: 0,
      truncated: false,
      isScannedOrEmpty: false,
      text: '',
      error: 'GOOGLE_DRIVE_API_KEY is not configured on the server.',
    };
  }

  const adminDb = getSupabaseAdmin();
  if (!adminDb) {
    return {
      ok: false,
      fileId: safeId,
      title: 'Document',
      mimeType: '',
      webViewLink: '',
      pageCount: null,
      extractedChars: 0,
      truncated: false,
      isScannedOrEmpty: false,
      text: '',
      error: 'Supabase is not configured. Only approved Academic Library documents can be read on demand.',
    };
  }

  // Strictly verify fileId is an approved, visible, non-deleted Academic Library record
  const { data: row } = await adminDb
    .from('library_items')
    .select('id, shortcut_target_id, title, mime_type, web_view_link, resource_key, file_size_bytes, is_hidden, is_deleted, accessibility_status')
    .eq('id', safeId)
    .maybeSingle();

  if (!row || row.is_hidden || row.is_deleted) {
    return {
      ok: false,
      fileId: safeId,
      title: 'Document',
      mimeType: '',
      webViewLink: '',
      pageCount: null,
      extractedChars: 0,
      truncated: false,
      isScannedOrEmpty: false,
      text: '',
      error: 'This document is not in the approved SIT Lab Academic Library.',
    };
  }

  const targetId = row.shortcut_target_id || row.id;
  const viewUrl =
    buildSafeDriveViewUrl({
      id: row.id,
      shortcutTargetId: row.shortcut_target_id,
      webViewLink: row.web_view_link,
      resourceKey: row.resource_key,
      mimeType: row.mime_type,
    }) || '';

  if (row.file_size_bytes && Number(row.file_size_bytes) > MAX_EXTRACT_BYTES) {
    return {
      ok: false,
      fileId: row.id,
      title: row.title,
      mimeType: row.mime_type,
      webViewLink: viewUrl,
      pageCount: null,
      extractedChars: 0,
      truncated: false,
      isScannedOrEmpty: false,
      text: '',
      error: 'This file is larger than 10 MB. Open it directly in Google Drive to view the full document.',
    };
  }

  if (!isContentExtractable(row.mime_type)) {
    return {
      ok: false,
      fileId: row.id,
      title: row.title,
      mimeType: row.mime_type,
      webViewLink: viewUrl,
      pageCount: null,
      extractedChars: 0,
      truncated: false,
      isScannedOrEmpty: false,
      text: '',
      error: 'Direct text reading is currently supported for PDFs, Google Docs, and plain-text files.',
    };
  }

  try {
    const isGoogleDoc = row.mime_type === GOOGLE_DOC_MIME;
    const url = isGoogleDoc
      ? new URL(`${DRIVE_API_BASE}/files/${encodeURIComponent(targetId)}/export`)
      : new URL(`${DRIVE_API_BASE}/files/${encodeURIComponent(targetId)}`);

    url.searchParams.set('key', apiKey);
    if (isGoogleDoc) {
      url.searchParams.set('mimeType', 'text/plain');
    } else {
      url.searchParams.set('alt', 'media');
      url.searchParams.set('supportsAllDrives', 'true');
    }

    const res = await driveFetch(url, apiKey, {
      resourceKey: row.resource_key ? `${targetId}/${row.resource_key}` : null,
      timeoutMs: 20_000,
    });

    if (row.mime_type === 'application/pdf') {
      const arrayBuf = await res.arrayBuffer();
      if (arrayBuf.byteLength > MAX_EXTRACT_BYTES) {
        return {
          ok: false,
          fileId: row.id,
          title: row.title,
          mimeType: row.mime_type,
          webViewLink: viewUrl,
          pageCount: null,
          extractedChars: 0,
          truncated: false,
          isScannedOrEmpty: false,
          text: '',
          error: 'This PDF exceeds the 10 MB on-demand reading limit.',
        };
      }

      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
      const loadingTask = pdfjs.getDocument({
        data: new Uint8Array(arrayBuf),
        useSystemFonts: true,
      });
      const pdfDoc = await loadingTask.promise;
      const totalPages = pdfDoc.numPages;
      const maxPagesToRead = Math.min(totalPages, 25);
      const chunks: string[] = [];
      let totalLen = 0;
      let truncated = totalPages > maxPagesToRead;

      for (let pageNum = 1; pageNum <= maxPagesToRead; pageNum++) {
        const page = await pdfDoc.getPage(pageNum);
        const content = await page.getTextContent();
        const pageText = content.items
          .map((item) => ('str' in item ? String(item.str) : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();

        if (pageText) {
          const block = `[Page ${pageNum}]\n${pageText}`;
          if (totalLen + block.length > MAX_EXTRACT_CHARS) {
            chunks.push(block.slice(0, MAX_EXTRACT_CHARS - totalLen));
            truncated = true;
            break;
          }
          chunks.push(block);
          totalLen += block.length;
        }
      }

      const fullText = chunks.join('\n\n').trim();
      const isScannedOrEmpty = fullText.length < 40;

      return {
        ok: true,
        fileId: row.id,
        title: row.title,
        mimeType: row.mime_type,
        webViewLink: viewUrl,
        pageCount: totalPages,
        extractedChars: fullText.length,
        truncated,
        isScannedOrEmpty,
        text: fullText,
        notice: isScannedOrEmpty
          ? 'This PDF appears to be scanned or image-only. Buddy AI cannot read its text reliably without OCR, so please open it in Google Drive.'
          : truncated
            ? `Read first ${chunks.length} of ${totalPages} pages for fast analysis.`
            : undefined,
      };
    }

    // Google Doc or plain-text file
    const rawText = (await res.text()).replace(/\r\n/g, '\n').trim();
    const truncated = rawText.length > MAX_EXTRACT_CHARS;
    const sliced = rawText.slice(0, MAX_EXTRACT_CHARS);
    const isScannedOrEmpty = sliced.length < 20;

    return {
      ok: true,
      fileId: row.id,
      title: row.title,
      mimeType: row.mime_type,
      webViewLink: viewUrl,
      pageCount: null,
      extractedChars: sliced.length,
      truncated,
      isScannedOrEmpty,
      text: sliced,
      notice: isScannedOrEmpty
        ? 'No readable text was found in this document.'
        : truncated
          ? 'Showing the first portion of this document for analysis.'
          : undefined,
    };
  } catch (err) {
    const status = err instanceof DriveApiError ? err.status : 0;
    const safeMsg =
      status === 403
        ? 'This document is restricted in Google Drive and cannot be read automatically. Open it directly with an authorized account.'
        : status === 404
          ? 'This document could not be found in Google Drive. It may have been moved or removed.'
          : redactKeyFromMessage(err instanceof Error ? err.message : 'Unable to extract document text.', apiKey);
    return {
      ok: false,
      fileId: row.id,
      title: row.title,
      mimeType: row.mime_type,
      webViewLink: viewUrl,
      pageCount: null,
      extractedChars: 0,
      truncated: false,
      isScannedOrEmpty: false,
      text: '',
      error: safeMsg,
    };
  }
}
