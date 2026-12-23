import React, { useState } from 'react';
import { Trophy, CheckCircle2, XCircle, Compass } from '../icons';
import type { MiniLabQuestion } from '../../types/course';

interface MiniLabCardProps {
  lessonId: string;
  lab: MiniLabQuestion;
  isCompleted: boolean;
  onComplete: (lessonId: string) => void;
}

export const MiniLabCard: React.FC<MiniLabCardProps> = ({
  lessonId,
  lab,
  isCompleted,
  onComplete,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectedOption = lab.options.find((o) => o.id === selectedId);

  const handleSelect = (id: string, isCorrect: boolean) => {
    setSelectedId(id);
    if (isCorrect && !isCompleted) {
      onComplete(lessonId);
    }
  };

  return (
    <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-zinc-900 via-zinc-950 to-amber-950/15 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
              第四步 · 微实验闯关 (MINI-LAB CHECKPOINT)
            </div>
            <h4 className="text-base font-bold text-zinc-100">{lab.prompt}</h4>
          </div>
        </div>
        {isCompleted && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 px-3 py-1 text-xs font-semibold text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5" />
            已通关解锁
          </span>
        )}
      </div>

      {/* Hands-on Sandbox Experiment Prompt */}
      <div className="mb-4 rounded-xl border border-zinc-800 bg-zinc-900/70 px-4 py-3 flex items-start gap-2.5 text-xs text-zinc-300">
        <Compass className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-amber-300">动手验证建议：</span>
          {lab.sandboxTaskTip}
        </div>
      </div>

      <p className="text-sm text-zinc-300 leading-relaxed mb-4">{lab.scenario}</p>

      <div className="space-y-2.5">
        {lab.options.map((opt) => {
          const isSelected = selectedId === opt.id;
          let borderStyle =
            'border-zinc-800 bg-zinc-900/60 hover:border-zinc-700 hover:bg-zinc-900 text-zinc-200';
          if (isSelected) {
            borderStyle = opt.isCorrect
              ? 'border-emerald-500 bg-emerald-950/40 text-emerald-100'
              : 'border-rose-500 bg-rose-950/40 text-rose-100';
          }

          return (
            <button
              key={opt.id}
              onClick={() => handleSelect(opt.id, opt.isCorrect)}
              className={`w-full text-left rounded-xl border px-4 py-3 text-sm transition cursor-pointer flex items-start justify-between gap-3 ${borderStyle}`}
            >
              <span>{opt.text}</span>
              {isSelected &&
                (opt.isCorrect ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                ))}
            </button>
          );
        })}
      </div>

      {selectedOption && (
        <div
          className={`mt-4 rounded-xl border p-4 text-xs leading-relaxed ${
            selectedOption.isCorrect
              ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
              : 'border-rose-500/40 bg-rose-950/30 text-rose-200'
          }`}
        >
          <span className="font-bold mr-1.5">
            {selectedOption.isCorrect ? '回答正确！' : '再想一想：'}
          </span>
          {selectedOption.feedback}
        </div>
      )}
    </div>
  );
};
