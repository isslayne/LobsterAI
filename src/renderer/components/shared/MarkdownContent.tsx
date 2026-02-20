import React, { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
// @ts-ignore
import remarkGfm from 'remark-gfm';

export interface MarkdownContentProps {
  content: string;
  className?: string;
  resolveLocalFilePath?: (href: string, text: string) => string | null;
}

const MarkdownContent: React.FC<MarkdownContentProps> = ({ content, className, resolveLocalFilePath }) => {
  void resolveLocalFilePath;

  const remarkPlugins = useMemo(() => [remarkGfm], []);

  if (!content?.trim()) return null;

  return (
    <div className={className}>
      <ReactMarkdown
        remarkPlugins={remarkPlugins}
        components={{
          pre: ({ children }) => (
            <pre className="overflow-x-auto rounded-lg bg-surface-inset p-3 text-xs font-mono text-content my-2">
              {children}
            </pre>
          ),
          code: ({ className: codeClassName, children, ...props }) => {
            const isInline = !codeClassName;
            if (isInline) {
              return (
                <code className="rounded bg-surface-inset px-1.5 py-0.5 text-xs font-mono text-accent-light" {...props}>
                  {children}
                </code>
              );
            }
            return <code className={codeClassName} {...props}>{children}</code>;
          },
          a: ({ href, children }) => (
            <a href={href} className="text-accent hover:text-accent-light underline" target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto my-2">
              <table className="min-w-full text-sm border border-border">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border border-border bg-surface-hover px-3 py-1.5 text-left text-xs font-medium text-content-secondary">{children}</th>
          ),
          td: ({ children }) => (
            <td className="border border-border px-3 py-1.5 text-xs text-content">{children}</td>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};

export default MarkdownContent;
