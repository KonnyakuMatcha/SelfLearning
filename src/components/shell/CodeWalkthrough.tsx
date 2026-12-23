import React, { useState } from 'react';
import { Code2, Copy, Check, Terminal } from '../icons';
import type { CodeSection } from '../../types/course';

interface CodeWalkthroughProps {
  section: CodeSection;
}

export const CodeWalkthrough: React.FC<CodeWalkthroughProps> = ({ section }) => {
  const [activeAnnId, setActiveAnnId] = useState<string>(
    section.annotations[0]?.id || ''
  );
  const [copied, setCopied] = useState(false);

  const activeAnn =
    section.annotations.find((a) => a.id === activeAnnId) ||
    section.annotations[0];

  const parseLineRange = (rangeStr: string): Set<number> => {
    const set = new Set<number>();
    if (!rangeStr) return set;
    rangeStr.split(',').forEach((part) => {
      const [startStr, endStr] = part.trim().split('-');
      const start = parseInt(startStr, 10);
      const end = endStr ? parseInt(endStr, 10) : start;
      if (!isNaN(start) && !isNaN(end)) {
        for (let i = start; i <= end; i++) set.add(i);
      }
    });
    return set;
  };

  const highlightedLines = parseLineRange(activeAnn?.lines || '');
  const codeLines = section.code.trim().split('\n');

  const handleCopy = () => {
    navigator.clipboard.writeText(section.code.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-950 overflow-hidden">
      <div className="border-b border-zinc-800 bg-zinc-900/80 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-400">
            <Code2 className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-zinc-100">{section.title}</h4>
            <p className="text-xs text-zinc-400">{section.subtitle}</p>
          </div>
        </div>
        <button
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-300 transition cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-300">已复制</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>复制伪代码</span>
            </>
          )}
        </button>
      </div>

      {/* Clickable Annotation Pills */}
      <div className="border-b border-zinc-800/80 bg-zinc-900/40 px-5 py-3">
        <div className="text-[11px] text-zinc-400 mb-2 flex items-center gap-1.5">
          <Terminal className="w-3.5 h-3.5 text-sky-400" />
          <span>点击下方核心代码切片，高亮定位对应实现机制：</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {section.annotations.map((ann) => {
            const active = ann.id === activeAnn?.id;
            return (
              <button
                key={ann.id}
                onClick={() => setActiveAnnId(ann.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer border ${
                  active
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200 shadow-sm'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                }`}
              >
                {ann.label}
                <span className="ml-1.5 text-[10px] font-mono opacity-70">
                  L{ann.lines}
                </span>
              </button>
            );
          })}
        </div>
        {activeAnn && (
          <div className="mt-3 rounded-xl border border-sky-500/25 bg-sky-950/25 px-3.5 py-2.5 text-xs leading-relaxed text-sky-100/90">
            <span className="font-semibold text-sky-300 mr-1.5">
              [{activeAnn.label}]
            </span>
            {activeAnn.explanation}
          </div>
        )}
      </div>

      {/* Code Viewer with Line Numbers & Focus Highlighting */}
      <div className="overflow-x-auto py-3 text-xs leading-6 font-mono bg-[#0c0d10]">
        {codeLines.map((line, i) => {
          const lineNum = i + 1;
          const isHighlighted = highlightedLines.has(lineNum);
          const isComment = line.trim().startsWith('#');
          return (
            <div
              key={lineNum}
              className={`px-4 flex items-start transition-colors ${
                isHighlighted
                  ? 'bg-sky-500/15 border-l-2 border-sky-400'
                  : 'border-l-2 border-transparent hover:bg-zinc-900/50'
              }`}
            >
              <span className="w-8 shrink-0 select-none text-right pr-3 text-zinc-600">
                {lineNum}
              </span>
              <pre
                className={`whitespace-pre ${
                  isComment
                    ? 'text-emerald-400/80 italic'
                    : isHighlighted
                    ? 'text-zinc-50 font-medium'
                    : 'text-zinc-300'
                }`}
              >
                {line || ' '}
              </pre>
            </div>
          );
        })}
      </div>
    </div>
  );
};
