'use client';

import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { getDepartmentVisualMeta, type FacetCount } from '@/lib/question-papers';

interface DepartmentGridProps {
  departments: FacetCount[];
  onSelect: (departmentName: string) => void;
}

export function DepartmentGrid({ departments, onSelect }: DepartmentGridProps) {
  return (
    <div className="qp-dept-grid">
      {departments.map((dept, index) => {
        const meta = getDepartmentVisualMeta(dept.name);
        const pdfCount = dept.pdfCount ?? 0;
        const pdfRatio = dept.count > 0 ? Math.round((pdfCount / dept.count) * 100) : 0;

        return (
          <motion.button
            key={dept.name}
            type="button"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: Math.min(index * 0.025, 0.25) }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.985 }}
            onClick={() => onSelect(dept.name)}
            className="qp-dept-card"
            aria-label={`Browse ${dept.name}, ${dept.count} question papers`}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '4px 9px',
                  borderRadius: 8,
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  color: meta.accentHex,
                  background: `${meta.accentHex}14`,
                  border: `1px solid ${meta.accentHex}28`,
                }}
              >
                {meta.shortCode}
              </span>
              <ChevronRight size={15} style={{ color: 'var(--text-tertiary)' }} />
            </div>

            <div style={{ textAlign: 'left', width: '100%', minWidth: 0 }}>
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 650,
                  color: 'var(--text-primary)',
                  lineHeight: 1.35,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
                title={dept.name}
              >
                {dept.name}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 4 }}>
                {dept.count} {dept.count === 1 ? 'paper' : 'papers'}
                {pdfCount > 0 ? ` · ${pdfCount} PDF` : ''}
              </div>
            </div>

            <div style={{ width: '100%' }}>
              <div
                style={{
                  height: 3,
                  width: '100%',
                  borderRadius: 999,
                  background: 'var(--border)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${pdfRatio}%`,
                    background: meta.accentHex,
                    borderRadius: 999,
                    transition: 'width 0.45s ease',
                    opacity: 0.85,
                  }}
                />
              </div>
            </div>
          </motion.button>
        );
      })}
    </div>
  );
}
