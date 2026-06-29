import { memo, useMemo, useState, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import type { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { clsx } from 'clsx';
import { Copy, Check } from 'lucide-react';

interface MDProps { content: string; isStreaming?: boolean; className?: string; }

function CodeBlock({ lang, children }: { lang?: string; children: string }) {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(() => { navigator.clipboard.writeText(children); setCopied(true); setTimeout(() => setCopied(false), 2000); }, [children]);

  return (
    <div className="group relative my-3">
      <div className="flex items-center justify-between px-4 py-2 bg-white/[0.03] rounded-t-xl border-b border-white/[0.06]">
        <span className="text-[11px] text-gray-600 font-mono uppercase">{lang || 'code'}</span>
        <button onClick={copy}
          className="flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] text-gray-500 opacity-0 group-hover:opacity-100 hover:text-gray-300 hover:bg-white/[0.06] transition-all">
          {copied ? <Check size={13} /> : <Copy size={13} />}{copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="!mt-0 !rounded-t-none !border-t-0 bg-[#06060e]"><code className={lang ? `language-${lang}` : ''}>{children}</code></pre>
    </div>
  );
}

export const MarkdownRenderer = memo(function MarkdownRenderer({ content, isStreaming, className }: MDProps) {
  const components = useMemo<Components>(() => ({
    code({ className: cc, children, ...rest }) {
      const m = /language-(\w+)/.exec(cc || '');
      const s = String(children).replace(/\n$/, '');
      return m ? <CodeBlock lang={m[1]}>{s}</CodeBlock> : <code className={cc} {...rest}>{children}</code>;
    },
  }), []);

  return (
    <div className={clsx('markdown-body', isStreaming && content.length > 0 && 'streaming-cursor', className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{content || (isStreaming ? '' : '')}</ReactMarkdown>
    </div>
  );
});
