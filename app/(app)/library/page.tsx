'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { CompactHeader } from '@/components/ui/CompactHeader';
import { AcademicLibraryView } from '@/components/library/AcademicLibraryView';

export default function LibraryPage() {
  return (
    <div className="screen">
      <CompactHeader
        eyebrow="SIT Lab · Team Gorkodi"
        title="Academic Library"
        subtitle="Browse semester notes, lab manuals, syllabus & papers"
        mascotSrc="/characters/study.webp"
        action={
          <Link
            href="/notes"
            prefetch={false}
            style={{
              minHeight: 40,
              padding: '0 12px',
              borderRadius: 12,
              background: '#FACC15',
              color: '#1E293B',
              fontSize: 12.5,
              fontWeight: 700,
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              whiteSpace: 'nowrap',
            }}
          >
            <BookOpen size={14} />
            <span>My Notes</span>
          </Link>
        }
      />

      <Suspense
        fallback={
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="skeleton" style={{ height: 48, borderRadius: 14 }} />
            <div className="skeleton" style={{ height: 110, borderRadius: 18 }} />
            <div className="skeleton" style={{ height: 110, borderRadius: 18 }} />
          </div>
        }
      >
        <AcademicLibraryView basePath="/library" />
      </Suspense>
    </div>
  );
}
