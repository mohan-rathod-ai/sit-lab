'use client';

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeHighlight from 'rehype-highlight';
import { Check, Copy, Maximize2, X } from 'lucide-react';

interface BuddyMarkdownProps {
  content: string;
}

function CodeBlock({
  className,
  children,
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const raw = String(children ?? '').replace(/\n$/, '');
  const langMatch = (className || '').match(/language-([\w-]+)/);
  const lang = langMatch?.[1] || 'code';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(raw);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      style={{
        margin: '10px 0',
        borderRadius: 12,
        overflow: 'hidden',
        border: '1px solid rgba(148,163,184,0.28)',
        background: '#0F172A',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '6px 10px',
          background: 'rgba(255,255,255,0.06)',
          fontSize: 11,
          color: '#CBD5E1',
          fontFamily: 'var(--font-mono)',
        }}
      >
        <span>{lang}</span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            background: 'none',
            border: 'none',
            color: copied ? '#34D399' : '#CBD5E1',
            cursor: 'pointer',
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre
        style={{
          margin: 0,
          padding: '10px 12px',
          overflowX: 'auto',
          fontSize: 12.2,
          lineHeight: 1.5,
          color: '#E2E8F0',
          fontFamily: 'var(--font-mono)',
        }}
      >
        <code className={className}>{children}</code>
      </pre>
    </div>
  );
}

function ExpandableTable({ children }: { children?: React.ReactNode }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <>
      <div
        style={{
          margin: '10px 0',
          borderRadius: 12,
          border: '1px solid var(--border)',
          overflow: 'hidden',
          background: 'var(--bg-surface)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            padding: '4px 8px',
            borderBottom: '1px solid var(--border)',
            background: 'var(--bg-elevated)',
          }}
        >
          <button
            type="button"
            onClick={() => setExpanded(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              background: 'none',
              border: 'none',
              color: 'var(--accent)',
              fontSize: 11,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <Maximize2 size={11} /> Expand table
          </button>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: 12,
              lineHeight: 1.4,
            }}
          >
            {children}
          </table>
        </div>
      </div>

      {expanded && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 120,
            background: 'rgba(7, 15, 36, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setExpanded(false)}
        >
          <div
            style={{
              background: 'var(--bg-surface)',
              borderRadius: 18,
              border: '1px solid var(--border)',
              width: '100%',
              maxWidth: 720,
              maxHeight: '85dvh',
              overflow: 'auto',
              padding: 16,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <strong style={{ fontSize: 14, color: 'var(--text-primary)' }}>Table View</strong>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-label="Close expanded table"
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-elevated)',
                  color: 'var(--text-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={16} />
              </button>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>{children}</table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function BuddyMarkdown({ content }: BuddyMarkdownProps) {
  return (
    <div className="buddy-md" style={{ fontSize: 13.5, lineHeight: 1.55, color: 'var(--text-primary)' }}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, rehypeHighlight]}
        components={{
          h1: ({ children }) => (
            <h1 style={{ fontSize: 16, fontWeight: 800, margin: '10px 0 6px', lineHeight: 1.3 }}>{children}</h1>
          ),
          h2: ({ children }) => (
            <h2 style={{ fontSize: 14.8, fontWeight: 700, margin: '10px 0 5px', lineHeight: 1.3 }}>{children}</h2>
          ),
          h3: ({ children }) => (
            <h3 style={{ fontSize: 13.8, fontWeight: 700, margin: '8px 0 4px' }}>{children}</h3>
          ),
          p: ({ children }) => <p style={{ margin: '0 0 8px' }}>{children}</p>,
          ul: ({ children }) => (
            <ul style={{ margin: '0 0 8px', paddingLeft: 18, listStyleType: 'disc' }}>{children}</ul>
          ),
          ol: ({ children }) => (
            <ol style={{ margin: '0 0 8px', paddingLeft: 20, listStyleType: 'decimal' }}>{children}</ol>
          ),
          li: ({ children }) => <li style={{ marginBottom: 3 }}>{children}</li>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--accent)', fontWeight: 600, textDecoration: 'underline' }}
            >
              {children}
            </a>
          ),
          blockquote: ({ children }) => (
            <blockquote
              style={{
                borderLeft: '3px solid var(--accent)',
                margin: '8px 0',
                padding: '4px 10px',
                background: 'rgba(var(--accent-rgb), 0.06)',
                borderRadius: '0 8px 8px 0',
                color: 'var(--text-secondary)',
              }}
            >
              {children}
            </blockquote>
          ),
          table: ({ children }) => <ExpandableTable>{children}</ExpandableTable>,
          th: ({ children }) => (
            <th
              style={{
                textAlign: 'left',
                padding: '7px 9px',
                borderBottom: '1px solid var(--border-strong)',
                background: 'var(--bg-elevated)',
                fontWeight: 700,
                whiteSpace: 'nowrap',
              }}
            >
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td
              style={{
                padding: '6px 9px',
                borderBottom: '1px solid var(--border)',
                verticalAlign: 'top',
              }}
            >
              {children}
            </td>
          ),
          code: ({ className, children, ...rest }) => {
            const isBlock = Boolean(className?.includes('language-')) || String(children ?? '').includes('\n');
            if (isBlock) {
              return <CodeBlock className={className}>{children}</CodeBlock>;
            }
            return (
              <code
                {...rest}
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 12,
                  padding: '1px 5px',
                  borderRadius: 6,
                  background: 'rgba(var(--accent-rgb), 0.10)',
                  color: 'var(--accent)',
                }}
              >
                {children}
              </code>
            );
          },
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
