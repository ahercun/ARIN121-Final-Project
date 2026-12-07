import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface MarkdownMessageProps {
  content: string;
}

export function MarkdownMessage({ content }: MarkdownMessageProps) {
  return (
    <div className="text-[15px] leading-relaxed text-slate-800 space-y-3 break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="leading-relaxed last:mb-0">{children}</p>,
          strong: ({ children }) => (
            <strong className="font-semibold text-slate-900">{children}</strong>
          ),
          em: ({ children }) => <em className="italic">{children}</em>,
          h1: ({ children }) => (
            <h2 className="text-base font-semibold text-slate-900 pt-1">{children}</h2>
          ),
          h2: ({ children }) => (
            <h3 className="text-base font-semibold text-slate-900 pt-1">{children}</h3>
          ),
          h3: ({ children }) => (
            <h4 className="text-[15px] font-semibold text-slate-900 pt-1">{children}</h4>
          ),
          ul: ({ children }) => (
            <ul className="list-disc pl-5 space-y-1.5 text-slate-800">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 space-y-1.5 text-slate-800">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed pl-0.5">{children}</li>,
          table: ({ children }) => (
            <div className="my-3 w-full overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full min-w-[440px] border-collapse text-left text-sm tabular-nums">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-900">
              {children}
            </thead>
          ),
          tbody: ({ children }) => (
            <tbody className="divide-y divide-slate-100 bg-white">{children}</tbody>
          ),
          tr: ({ children }) => <tr className="transition-colors hover:bg-slate-50/70">{children}</tr>,
          th: ({ children }) => (
            <th className="py-3 px-3.5 font-semibold text-slate-900 whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="py-3 px-3.5 text-slate-700 align-top leading-snug">
              {children}
            </td>
          ),
          hr: () => <hr className="my-3 border-slate-200" />,
          code: ({ children }) => (
            <code className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[13px] font-mono text-slate-900">
              {children}
            </code>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
