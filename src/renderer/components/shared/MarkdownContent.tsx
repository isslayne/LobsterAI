import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
// @ts-ignore
import remarkGfm from 'remark-gfm';
// @ts-ignore
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
// @ts-ignore
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { i18nService } from '../../services/i18n';

const CODE_BLOCK_LINE_LIMIT = 200;
const SYNTAX_HIGHLIGHTER_STYLE = { margin: 0, borderRadius: 0, background: 'transparent' };

export interface MarkdownContentProps {
  content: string;
  className?: string;
  resolveLocalFilePath?: (href: string, text: string) => string | null;
}

const CopyButton: React.FC<{ text: string }> = ({ text }) => {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };
  return (
    <button
      onClick={handleCopy}
      className="p-1 rounded text-content-tertiary hover:text-content-secondary hover:bg-surface-hover"
      title={i18nService.t('copyToClipboard')}
    >
      {copied ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-success"><polyline points="20 6 9 17 4 12" /></svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="14" height="14" x="8" y="8" rx="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></svg>
      )}
    </button>
  );
};

const MarkdownContent: React.FC<MarkdownContentProps> = ({ content, className, resolveLocalFilePath }) => {
  void resolveLocalFilePath;
  const remarkPlugins = useMemo(() => [remarkGfm], []);

  if (!content?.trim()) return null;

  return (
    <div className={className}>
      <ReactMarkdown
        remarkPlugins={remarkPlugins}
        components={{
          pre: ({ children }) => {
            const codeChild = React.Children.toArray(children).find(
              (child): child is React.ReactElement => React.isValidElement(child) && child.type === 'code'
            );
            const codeText = codeChild?.props?.children ? String(codeChild.props.children).replace(/\n$/, '') : '';

            return (
              <div className="relative group my-3 rounded-lg overflow-hidden border border-border/50">
                <div className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                  <CopyButton text={codeText} />
                </div>
                <pre className="overflow-x-auto bg-surface-inset p-3 text-xs font-mono text-content">
                  {children}
                </pre>
              </div>
            );
          },
          code: ({ className: codeClassName, children, ...props }) => {
            const match = /language-(\w+)/.exec(codeClassName || '');
            const language = match ? match[1] : '';
            const isInline = !codeClassName;

            if (isInline) {
              return (
                <code className="rounded bg-surface-inset px-1.5 py-0.5 text-xs font-mono text-accent-light" {...props}>
                  {children}
                </code>
              );
            }

            const codeString = String(children).replace(/\n$/, '');
            const lineCount = codeString.split('\n').length;

            if (language && lineCount <= CODE_BLOCK_LINE_LIMIT) {
              return (
                <SyntaxHighlighter
                  style={oneDark}
                  language={language}
                  customStyle={SYNTAX_HIGHLIGHTER_STYLE}
                  codeTagProps={{ style: { fontSize: '12px', lineHeight: '1.6' } }}
                >
                  {codeString}
                </SyntaxHighlighter>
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
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-accent/40 pl-4 my-2 text-content-secondary italic">{children}</blockquote>
          ),
          ul: ({ children }) => <ul className="list-disc pl-6 my-2 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-6 my-2 space-y-1">{children}</ol>,
          h1: ({ children }) => <h1 className="text-xl font-bold text-content mt-4 mb-2">{children}</h1>,
          h2: ({ children }) => <h2 className="text-lg font-bold text-content mt-3 mb-2">{children}</h2>,
          h3: ({ children }) => <h3 className="text-base font-semibold text-content mt-3 mb-1">{children}</h3>,
          hr: () => <hr className="border-border my-4" />,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};

export default MarkdownContent;
