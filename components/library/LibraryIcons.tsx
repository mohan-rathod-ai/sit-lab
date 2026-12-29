'use client';

import {
  BookOpen,
  FileArchive,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  Film,
  Folder,
  Presentation,
  type LucideIcon,
} from 'lucide-react';
import type { LibraryFileKind } from '@/lib/library-types';

export const FILE_KIND_META: Record<LibraryFileKind, { icon: LucideIcon; label: string; color: string; bg: string }> = {
  pdf: { icon: FileText, label: 'PDF', color: '#DC2626', bg: 'rgba(220, 38, 38, 0.10)' },
  doc: { icon: BookOpen, label: 'Document', color: '#1D5CE5', bg: 'rgba(29, 92, 229, 0.10)' },
  slides: { icon: Presentation, label: 'Slides', color: '#D97706', bg: 'rgba(217, 119, 6, 0.12)' },
  sheet: { icon: FileSpreadsheet, label: 'Sheet', color: '#0DA352', bg: 'rgba(13, 163, 82, 0.10)' },
  image: { icon: FileImage, label: 'Image', color: '#7C3AED', bg: 'rgba(124, 58, 237, 0.10)' },
  text: { icon: FileCode2, label: 'Text', color: '#0284C7', bg: 'rgba(2, 132, 199, 0.10)' },
  archive: { icon: FileArchive, label: 'Archive', color: '#64748B', bg: 'rgba(100, 116, 139, 0.12)' },
  video: { icon: Film, label: 'Video', color: '#DB2777', bg: 'rgba(219, 39, 119, 0.10)' },
  other: { icon: Folder, label: 'File', color: '#475569', bg: 'rgba(71, 85, 105, 0.12)' },
};

export function LibraryFileIcon({ kind, size = 20 }: { kind: LibraryFileKind; size?: number }) {
  const meta = FILE_KIND_META[kind] || FILE_KIND_META.other;
  const Icon = meta.icon;
  return (
    <span
      aria-hidden="true"
      style={{
        width: 40,
        height: 40,
        minWidth: 40,
        borderRadius: 12,
        background: meta.bg,
        color: meta.color,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <Icon size={size} strokeWidth={2} />
    </span>
  );
}
