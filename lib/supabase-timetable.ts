/**
 * ClassFlow AI — Supabase Collaborative Timetable Layer
 *
 * All operations use the Supabase JS client directly (client-side).
 * Works in static export mode (APK + PWA) — no server-side API routes needed.
 *
 * Data priority:
 * 1. Approved timetable overrides (date-specific)
 * 2. Extra classes (date-specific additions)
 * 3. Active shared_timetable_slots (recurring weekly)
 * 4. Static timetable-data.ts (offline fallback)
 */

import { supabase } from './supabase';
import { DEFAULT_TIMETABLE, SUBJECTS, COLLEGE_INFO } from './timetable-data';

// ─── Types ────────────────────────────────────────────────────────────────────

export type UserRole = 'STUDENT' | 'CLASS_REP' | 'FACULTY' | 'DEPT_ADMIN' | 'SUPER_ADMIN';
export type SlotType = 'CLASS' | 'LAB' | 'TUTORIAL' | 'STUDY_HOUR' | 'BREAK' | 'LUNCH';
export type SourceType = 'OFFICIAL_DOCUMENT' | 'ADMIN_CHANGE' | 'FACULTY_CHANGE' | 'APPROVED_STUDENT_REQUEST' | 'EXTRA_CLASS' | 'SPECIAL_EVENT';
export type OverrideType = 'CANCEL' | 'RESCHEDULE' | 'SUBSTITUTE' | 'TIME_CHANGE' | 'ROOM_CHANGE' | 'SUBJECT_CHANGE' | 'FACULTY_CHANGE';
export type ChangeType = 'CLASS_TIME_CHANGED' | 'SUBJECT_CHANGED' | 'FACULTY_CHANGED' | 'ROOM_CHANGED' | 'CLASS_CANCELLED' | 'CLASS_ADDED' | 'EXTRA_CLASS_ADDED' | 'CLASS_RESCHEDULED' | 'FACULTY_SUBSTITUTION' | 'HOLIDAY_OVERRIDE' | 'SPECIAL_CLASS' | 'SLOT_RESTORED';
export type ChangeScope = 'THIS_OCCURRENCE' | 'THIS_WEEK' | 'EVERY_WEEK';

export interface SharedSection {
  id: string;
  college: string;
  department: string;
  program: string;
  batch: string;
  semester: number;
  section_label: string;
  academic_year: string;
}

export interface SharedTimetableSlot {
  id: number;
  section_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  subject_name: string;
  subject_code?: string;
  faculty_name?: string;
  room?: string;
  slot_type: SlotType;
  is_active: boolean;
  source_type: SourceType;
  lab_group?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  created_by?: string;
}

export interface TimetableOverride {
  id: number;
  slot_id?: number;
  section_id: string;
  override_date: string;    // YYYY-MM-DD
  start_time: string;
  end_time: string;
  subject_name?: string;
  subject_code?: string;
  faculty_name?: string;
  substitute_faculty?: string;
  room?: string;
  slot_type?: SlotType;
  override_type: OverrideType;
  reason?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  approved_by?: string;
  created_by: string;
  created_at: string;
}

export interface ExtraClass {
  id: number;
  section_id: string;
  date: string;             // YYYY-MM-DD
  start_time: string;
  end_time: string;
  subject_name: string;
  subject_code?: string;
  faculty_name?: string;
  room?: string;
  notes?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  created_by: string;
  created_at: string;
}

export interface ChangeHistoryRecord {
  id: number;
  slot_id?: number;
  section_id: string;
  changed_by: string;
  changed_by_role: UserRole;
  changed_at: string;
  change_type: ChangeType;
  scope: ChangeScope;
  old_data?: object;
  new_data?: object;
  reason?: string;
  approval_status: string;
}

export interface ChangeRequest {
  id: number;
  section_id: string;
  requested_by: string;
  slot_id?: number;
  override_date?: string;
  proposed_changes: object;
  reason?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewed_by?: string;
  reviewed_at?: string;
  created_at: string;
}

export interface TimetableNotification {
  id: number;
  section_id: string;
  title: string;
  body: string;
  change_type?: string;
  slot_id?: number;
  old_data?: object;
  new_data?: object;
  created_at: string;
}

export interface ConflictResult {
  type: 'FACULTY' | 'ROOM' | 'SECTION';
  description: string;
  conflictingSlot?: Partial<SharedTimetableSlot>;
}

// Default section for SIT CSE III Sem M
export const DEFAULT_SECTION_ID = 'sit-cse-iii-m';

export const DEFAULT_SECTION: SharedSection = {
  id: DEFAULT_SECTION_ID,
  college: 'Siddaganga Institute of Technology',
  department: 'Computer Science and Engineering',
  program: 'CSE',
  batch: '2024-28',
  semester: 3,
  section_label: 'M',
  academic_year: '2026-27',
};

// ─── Section Operations ───────────────────────────────────────────────────────

export async function getSection(sectionId: string): Promise<SharedSection | null> {
  const { data, error } = await supabase
    .from('sections')
    .select('*')
    .eq('id', sectionId)
    .single();
  if (error || !data) return null;
  return data as SharedSection;
}

export async function ensureSectionExists(section: SharedSection): Promise<boolean> {
  const { error } = await supabase
    .from('sections')
    .upsert(section, { onConflict: 'id' });
  return !error;
}

// ─── Role Operations ──────────────────────────────────────────────────────────

export async function getUserRole(userId: string, sectionId: string): Promise<UserRole> {
  const { data } = await supabase
    .from('user_section_roles')
    .select('role')
    .eq('user_id', userId)
    .eq('section_id', sectionId)
    .single();
  return (data?.role as UserRole) ?? 'STUDENT';
}

export async function setUserRole(userId: string, sectionId: string, role: UserRole, grantedBy: string): Promise<boolean> {
  const { error } = await supabase
    .from('user_section_roles')
    .upsert({ user_id: userId, section_id: sectionId, role, granted_by: grantedBy }, { onConflict: 'user_id,section_id' });
  return !error;
}

export function canEdit(role: UserRole): boolean {
  return ['CLASS_REP', 'FACULTY', 'DEPT_ADMIN', 'SUPER_ADMIN'].includes(role);
}

export function canApprove(role: UserRole): boolean {
  return ['DEPT_ADMIN', 'SUPER_ADMIN'].includes(role);
}

// ─── Timetable Slot Operations ────────────────────────────────────────────────

export async function getSectionSlots(sectionId: string): Promise<SharedTimetableSlot[]> {
  const { data, error } = await supabase
    .from('shared_timetable_slots')
    .select('*')
    .eq('section_id', sectionId)
    .eq('is_active', true)
    .order('day_of_week')
    .order('start_time');

  if (error || !data) return [];
  return data as SharedTimetableSlot[];
}

export async function getSlotsForDay(sectionId: string, day: number): Promise<SharedTimetableSlot[]> {
  const { data } = await supabase
    .from('shared_timetable_slots')
    .select('*')
    .eq('section_id', sectionId)
    .eq('day_of_week', day)
    .eq('is_active', true)
    .order('start_time');
  return (data ?? []) as SharedTimetableSlot[];
}

export async function updateTimetableSlot(
  slotId: number,
  updates: Partial<SharedTimetableSlot>,
  userId: string,
  role: UserRole,
  reason?: string,
  scope: ChangeScope = 'EVERY_WEEK',
): Promise<{ success: boolean; error?: string }> {
  if (!canEdit(role)) {
    return { success: false, error: 'Insufficient permissions. You need CLASS_REP or higher role.' };
  }

  // Fetch current slot for audit
  const { data: current } = await supabase
    .from('shared_timetable_slots')
    .select('*')
    .eq('id', slotId)
    .single();

  if (!current) return { success: false, error: 'Slot not found' };

  // Conflict checks
  const conflicts = await checkAllConflicts(
    current.section_id,
    updates.day_of_week ?? current.day_of_week,
    updates.start_time ?? current.start_time,
    updates.end_time ?? current.end_time,
    updates.faculty_name ?? current.faculty_name,
    updates.room ?? current.room,
    slotId,
  );

  if (conflicts.length > 0) {
    return { success: false, error: conflicts.map(c => c.description).join('; ') };
  }

  // Update the slot
  const { error: updateError } = await supabase
    .from('shared_timetable_slots')
    .update({
      ...updates,
      source_type: 'ADMIN_CHANGE',
      updated_at: new Date().toISOString(),
    })
    .eq('id', slotId);

  if (updateError) return { success: false, error: updateError.message };

  // Determine change type
  let changeType: ChangeType = 'SUBJECT_CHANGED';
  if (updates.start_time || updates.end_time) changeType = 'CLASS_TIME_CHANGED';
  if (updates.faculty_name) changeType = 'FACULTY_CHANGED';
  if (updates.room) changeType = 'ROOM_CHANGED';
  if (updates.subject_name) changeType = 'SUBJECT_CHANGED';

  // Audit log
  await writeAuditLog({
    slot_id: slotId,
    section_id: current.section_id,
    changed_by: userId,
    changed_by_role: role,
    change_type: changeType,
    scope,
    old_data: current,
    new_data: { ...current, ...updates },
    reason: reason ?? '',
    approval_status: 'APPROVED',
  });

  // Notify section
  await createNotification(current.section_id, {
    title: 'Timetable Updated',
    body: `${['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][updates.day_of_week ?? current.day_of_week]} ${updates.start_time ?? current.start_time} class has been updated.`,
    change_type: changeType,
    slot_id: slotId,
    old_data: current,
    new_data: { ...current, ...updates },
  });

  return { success: true };
}

// ─── Override Operations (Date-Specific) ──────────────────────────────────────

export async function createDateOverride(
  override: Omit<TimetableOverride, 'id' | 'created_at' | 'status'>,
  role: UserRole,
): Promise<{ success: boolean; error?: string; id?: number }> {
  if (!canEdit(role)) {
    return { success: false, error: 'Insufficient permissions.' };
  }

  const { data, error } = await supabase
    .from('timetable_overrides')
    .insert({ ...override, status: 'APPROVED', approved_by: override.created_by, approved_at: new Date().toISOString() })
    .select('id')
    .single();

  if (error) return { success: false, error: error.message };

  // Notify section
  const dayName = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][
    new Date(override.override_date + 'T00:00:00').getDay()
  ];
  await createNotification(override.section_id, {
    title: override.override_type === 'CANCEL' ? '❌ Class Cancelled' : '📅 Timetable Changed',
    body: `${override.override_date} (${dayName}) ${override.start_time} class has been ${override.override_type === 'CANCEL' ? 'cancelled' : 'updated'}.`,
    change_type: override.override_type === 'CANCEL' ? 'CLASS_CANCELLED' : 'CLASS_RESCHEDULED',
    old_data: { slot_id: override.slot_id },
    new_data: override,
  });

  return { success: true, id: data?.id };
}

export async function getOverridesForDate(sectionId: string, date: string): Promise<TimetableOverride[]> {
  const { data } = await supabase
    .from('timetable_overrides')
    .select('*')
    .eq('section_id', sectionId)
    .eq('override_date', date)
    .eq('status', 'APPROVED');
  return (data ?? []) as TimetableOverride[];
}

// ─── Extra Classes ────────────────────────────────────────────────────────────

export async function addExtraClass(
  extra: Omit<ExtraClass, 'id' | 'created_at' | 'status'>,
  role: UserRole,
): Promise<{ success: boolean; error?: string }> {
  if (!canEdit(role)) {
    return { success: false, error: 'Insufficient permissions.' };
  }

  // Conflict check
  const overrideDate = extra.date;
  const day = new Date(overrideDate + 'T00:00:00').getDay();
  const conflicts = await checkAllConflicts(
    extra.section_id, day, extra.start_time, extra.end_time,
    extra.faculty_name ?? null, extra.room ?? null, undefined, overrideDate,
  );

  if (conflicts.length > 0) {
    return { success: false, error: conflicts.map(c => c.description).join('; ') };
  }

  const { error } = await supabase
    .from('extra_classes')
    .insert({ ...extra, status: 'APPROVED', approved_by: extra.created_by, approved_at: new Date().toISOString() });

  if (error) return { success: false, error: error.message };

  // Audit
  await writeAuditLog({
    section_id: extra.section_id,
    changed_by: extra.created_by,
    changed_by_role: role,
    change_type: 'EXTRA_CLASS_ADDED',
    scope: 'THIS_OCCURRENCE',
    new_data: extra,
    reason: extra.notes ?? 'Extra class added',
    approval_status: 'APPROVED',
  });

  // Notify
  await createNotification(extra.section_id, {
    title: '⭐ Extra Class Added',
    body: `${extra.date}: ${extra.start_time} – ${extra.end_time} ${extra.subject_name}${extra.faculty_name ? ' by ' + extra.faculty_name : ''}`,
    change_type: 'EXTRA_CLASS_ADDED',
    new_data: extra,
  });

  return { success: true };
}

export async function getExtraClassesForDate(sectionId: string, date: string): Promise<ExtraClass[]> {
  const { data } = await supabase
    .from('extra_classes')
    .select('*')
    .eq('section_id', sectionId)
    .eq('date', date)
    .eq('status', 'APPROVED');
  return (data ?? []) as ExtraClass[];
}

export async function getExtraClassesForRange(sectionId: string, startDate: string, endDate: string): Promise<ExtraClass[]> {
  const { data } = await supabase
    .from('extra_classes')
    .select('*')
    .eq('section_id', sectionId)
    .gte('date', startDate)
    .lte('date', endDate)
    .eq('status', 'APPROVED')
    .order('date')
    .order('start_time');
  return (data ?? []) as ExtraClass[];
}

// ─── Change Requests (Student Suggestions) ────────────────────────────────────

export async function submitChangeRequest(
  request: Omit<ChangeRequest, 'id' | 'created_at' | 'status' | 'reviewed_by' | 'reviewed_at'>,
): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase
    .from('timetable_change_requests')
    .insert({ ...request, status: 'PENDING' });
  return { success: !error, error: error?.message };
}

export async function getPendingRequests(sectionId: string): Promise<ChangeRequest[]> {
  const { data } = await supabase
    .from('timetable_change_requests')
    .select('*')
    .eq('section_id', sectionId)
    .eq('status', 'PENDING')
    .order('created_at', { ascending: false });
  return (data ?? []) as ChangeRequest[];
}

export async function reviewChangeRequest(
  requestId: number,
  decision: 'APPROVED' | 'REJECTED',
  reviewerId: string,
  role: UserRole,
): Promise<{ success: boolean; error?: string }> {
  if (!canApprove(role)) return { success: false, error: 'Insufficient permissions.' };

  const { data: req } = await supabase
    .from('timetable_change_requests')
    .select('*')
    .eq('id', requestId)
    .single();

  if (!req) return { success: false, error: 'Request not found' };

  const { error } = await supabase
    .from('timetable_change_requests')
    .update({ status: decision, reviewed_by: reviewerId, reviewed_at: new Date().toISOString() })
    .eq('id', requestId);

  if (error) return { success: false, error: error.message };

  // If approved, apply the change as an override
  if (decision === 'APPROVED' && req.proposed_changes) {
    const changes = req.proposed_changes as Partial<SharedTimetableSlot & { override_date?: string }>;
    if (req.override_date) {
      await createDateOverride({
        slot_id: req.slot_id,
        section_id: req.section_id,
        override_date: req.override_date,
        start_time: changes.start_time ?? '00:00',
        end_time: changes.end_time ?? '00:00',
        subject_name: changes.subject_name,
        faculty_name: changes.faculty_name,
        room: changes.room,
        override_type: 'RESCHEDULE',
        reason: req.reason ?? 'Student request approved',
        approved_by: reviewerId,
        created_by: req.requested_by,
      }, role);
    }
  }

  return { success: true };
}

// ─── Audit Log ────────────────────────────────────────────────────────────────

async function writeAuditLog(record: Omit<ChangeHistoryRecord, 'id' | 'changed_at'>): Promise<void> {
  await supabase.from('timetable_change_history').insert(record);
}

export async function getChangeHistory(sectionId: string, limit = 50): Promise<ChangeHistoryRecord[]> {
  const { data } = await supabase
    .from('timetable_change_history')
    .select('*')
    .eq('section_id', sectionId)
    .order('changed_at', { ascending: false })
    .limit(limit);
  return (data ?? []) as ChangeHistoryRecord[];
}

// ─── Notifications ────────────────────────────────────────────────────────────

async function createNotification(sectionId: string, notif: Omit<TimetableNotification, 'id' | 'created_at' | 'section_id'>): Promise<void> {
  await supabase.from('timetable_notifications').insert({ ...notif, section_id: sectionId });
}

export async function getRecentNotifications(sectionId: string, limit = 10): Promise<TimetableNotification[]> {
  const { data } = await supabase
    .from('timetable_notifications')
    .select('*')
    .eq('section_id', sectionId)
    .order('created_at', { ascending: false })
    .limit(limit);
  return (data ?? []) as TimetableNotification[];
}

// ─── Conflict Detection ───────────────────────────────────────────────────────

function timeOverlaps(s1: string, e1: string, s2: string, e2: string): boolean {
  const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  return toMin(s1) < toMin(e2) && toMin(e1) > toMin(s2);
}

export async function checkAllConflicts(
  sectionId: string,
  day: number,
  start: string,
  end: string,
  faculty: string | null | undefined,
  room: string | null | undefined,
  excludeSlotId?: number,
  overrideDate?: string,
): Promise<ConflictResult[]> {
  const conflicts: ConflictResult[] = [];

  // Get all slots for the day (all sections)
  const { data: allSlots } = await supabase
    .from('shared_timetable_slots')
    .select('*')
    .eq('day_of_week', day)
    .eq('is_active', true);

  const slots = (allSlots ?? []) as SharedTimetableSlot[];
  const otherSlots = slots.filter(s => s.id !== excludeSlotId);

  for (const s of otherSlots) {
    if (!timeOverlaps(start, end, s.start_time, s.end_time)) continue;

    // Section conflict (same section, overlapping time)
    if (s.section_id === sectionId) {
      conflicts.push({
        type: 'SECTION',
        description: `⚠️ SECTION CONFLICT: This section already has ${s.subject_name} at ${s.start_time}–${s.end_time}`,
        conflictingSlot: s,
      });
    }

    // Faculty conflict
    if (faculty && s.faculty_name && s.faculty_name.toLowerCase() === faculty.toLowerCase()) {
      conflicts.push({
        type: 'FACULTY',
        description: `⚠️ FACULTY CONFLICT: ${faculty} already has ${s.subject_name} (${s.start_time}–${s.end_time}) in another section`,
        conflictingSlot: s,
      });
    }

    // Room conflict
    if (room && s.room && s.room.toLowerCase() === room.toLowerCase()) {
      conflicts.push({
        type: 'ROOM',
        description: `⚠️ ROOM CONFLICT: ${room} is already booked for ${s.subject_name} (${s.start_time}–${s.end_time})`,
        conflictingSlot: s,
      });
    }
  }

  // Also check overrides for the specific date if provided
  if (overrideDate) {
    const { data: overrides } = await supabase
      .from('timetable_overrides')
      .select('*')
      .eq('override_date', overrideDate)
      .eq('status', 'APPROVED');

    for (const ov of (overrides ?? []) as TimetableOverride[]) {
      if (!timeOverlaps(start, end, ov.start_time, ov.end_time)) continue;
      if (ov.section_id === sectionId) {
        conflicts.push({ type: 'SECTION', description: `⚠️ SECTION CONFLICT: Override already exists for this date/time` });
      }
    }
  }

  return conflicts;
}

// ─── Effective Schedule Calculator ────────────────────────────────────────────

export interface EffectiveSlot {
  id: string;
  slot_id?: number;
  override_id?: number;
  extra_id?: number;
  type: 'REGULAR' | 'OVERRIDE' | 'EXTRA' | 'CANCELLED';
  day_of_week: number;
  start_time: string;
  end_time: string;
  subject_name: string;
  subject_code?: string;
  faculty_name?: string;
  substitute_faculty?: string;
  room?: string;
  slot_type: SlotType;
  source_type: SourceType;
  notes?: string;
  is_cancelled: boolean;
}

/**
 * Get the effective timetable for a specific date.
 * Applies overrides and extra classes on top of the recurring slots.
 */
export async function getEffectiveTimetableForDate(
  sectionId: string,
  date: string,
): Promise<EffectiveSlot[]> {
  const dayOfWeek = new Date(date + 'T00:00:00').getDay();

  // 1. Base: recurring weekly slots
  const baseSlots = await getSlotsForDay(sectionId, dayOfWeek);

  // 2. Overrides for this date
  const overrides = await getOverridesForDate(sectionId, date);

  // 3. Extra classes for this date
  const extras = await getExtraClassesForDate(sectionId, date);

  // Build effective schedule
  const effective: EffectiveSlot[] = [];
  const cancelledSlotIds = new Set<number>(
    overrides.filter(o => o.override_type === 'CANCEL' && o.slot_id).map(o => o.slot_id!)
  );
  const overriddenSlotIds = new Set<number>(
    overrides.filter(o => o.slot_id && o.override_type !== 'CANCEL').map(o => o.slot_id!)
  );

  // Regular slots (not overridden, not cancelled)
  for (const slot of baseSlots) {
    if (cancelledSlotIds.has(slot.id)) {
      // Show as cancelled
      effective.push({
        id: `cancelled-${slot.id}`,
        slot_id: slot.id,
        type: 'CANCELLED',
        day_of_week: slot.day_of_week,
        start_time: slot.start_time,
        end_time: slot.end_time,
        subject_name: slot.subject_name,
        subject_code: slot.subject_code,
        faculty_name: slot.faculty_name,
        room: slot.room,
        slot_type: slot.slot_type,
        source_type: slot.source_type,
        is_cancelled: true,
        notes: '❌ CANCELLED',
      });
    } else if (!overriddenSlotIds.has(slot.id)) {
      // Regular class
      effective.push({
        id: `regular-${slot.id}`,
        slot_id: slot.id,
        type: 'REGULAR',
        day_of_week: slot.day_of_week,
        start_time: slot.start_time,
        end_time: slot.end_time,
        subject_name: slot.subject_name,
        subject_code: slot.subject_code,
        faculty_name: slot.faculty_name,
        room: slot.room,
        slot_type: slot.slot_type,
        source_type: slot.source_type,
        is_cancelled: false,
        notes: slot.notes,
      });
    }
  }

  // Overrides (replacements)
  for (const ov of overrides.filter(o => o.override_type !== 'CANCEL')) {
    effective.push({
      id: `override-${ov.id}`,
      slot_id: ov.slot_id,
      override_id: ov.id,
      type: 'OVERRIDE',
      day_of_week: dayOfWeek,
      start_time: ov.start_time,
      end_time: ov.end_time,
      subject_name: ov.subject_name ?? '',
      subject_code: ov.subject_code,
      faculty_name: ov.faculty_name,
      substitute_faculty: ov.substitute_faculty,
      room: ov.room,
      slot_type: (ov.slot_type as SlotType) ?? 'CLASS',
      source_type: 'ADMIN_CHANGE',
      is_cancelled: false,
      notes: ov.substitute_faculty ? `👤 Substitute: ${ov.substitute_faculty}` : ov.reason,
    });
  }

  // Extra classes
  for (const ex of extras) {
    effective.push({
      id: `extra-${ex.id}`,
      extra_id: ex.id,
      type: 'EXTRA',
      day_of_week: dayOfWeek,
      start_time: ex.start_time,
      end_time: ex.end_time,
      subject_name: ex.subject_name,
      subject_code: ex.subject_code,
      faculty_name: ex.faculty_name,
      room: ex.room,
      slot_type: 'CLASS',
      source_type: 'EXTRA_CLASS',
      is_cancelled: false,
      notes: `⭐ EXTRA CLASS${ex.notes ? ': ' + ex.notes : ''}`,
    });
  }

  // Sort by start time
  return effective.sort((a, b) => {
    const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    return toMin(a.start_time) - toMin(b.start_time);
  });
}

// ─── DB Seed (from static timetable-data.ts) ─────────────────────────────────

/**
 * Seeds the Supabase DB from the static timetable data.
 * Run this ONCE to initialize the database.
 * Checks if already seeded before inserting.
 */
export async function seedDatabaseFromStaticData(userId: string): Promise<{ seeded: boolean; error?: string }> {
  // Check if already seeded
  const existing = await getSectionSlots(DEFAULT_SECTION_ID);
  if (existing.length > 0) {
    return { seeded: false };
  }

  // Ensure section exists
  await ensureSectionExists(DEFAULT_SECTION);

  // Convert DEFAULT_TIMETABLE entries to shared slots
  const slots: Omit<SharedTimetableSlot, 'id' | 'created_at' | 'updated_at'>[] = DEFAULT_TIMETABLE
    .filter(entry => {
      // Only include entries that have faculty info
      const subject = SUBJECTS[entry.subjectId];
      return subject && subject.faculty !== 'TBA';
    })
    .map(entry => {
      const subject = SUBJECTS[entry.subjectId];
      const typeMap: Record<string, SlotType> = {
        'Lecture': 'CLASS',
        'Lab': 'LAB',
        'Tutorial': 'TUTORIAL',
        'Study Hour': 'STUDY_HOUR',
      };
      return {
        section_id: DEFAULT_SECTION_ID,
        day_of_week: entry.day as number,
        start_time: entry.startTime,
        end_time: entry.endTime,
        subject_name: subject.name,
        subject_code: subject.code,
        faculty_name: subject.faculty,
        room: entry.room ?? subject.room,
        slot_type: typeMap[entry.type] ?? 'CLASS',
        is_active: entry.active,
        source_type: 'OFFICIAL_DOCUMENT' as SourceType,
        lab_group: (entry as { group?: string }).group && (entry as { group?: string }).group !== 'Both' ? (entry as { group?: string }).group ?? undefined : undefined,
        notes: (entry as { notes?: string }).notes ?? undefined,
        created_by: userId,
      };
    });

  const { error } = await supabase.from('shared_timetable_slots').insert(slots);
  if (error) return { seeded: false, error: error.message };

  // Create user role for this user
  await setUserRole(userId, DEFAULT_SECTION_ID, 'SUPER_ADMIN', userId);

  return { seeded: true };
}
