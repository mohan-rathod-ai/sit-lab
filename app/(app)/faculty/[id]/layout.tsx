import { FACULTY_PROFILES } from '@/lib/faculty-data';

export async function generateStaticParams() {
  return FACULTY_PROFILES.map((faculty) => ({
    id: faculty.id,
  }));
}

export default function FacultyLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
