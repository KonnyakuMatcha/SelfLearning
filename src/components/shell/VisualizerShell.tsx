import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Cpu,
  Sparkles,
} from '../icons';

interface VisualizerShellProps {
  title: string;
  subtitle: string;
  badge?: string;
  currentStep?: number;
  totalSteps?: number;
  isPlaying?: boolean;
  onPlayToggle?: () => void;
  onStepForward?: () => void;
  onStepBack?: () => void;
  onReset?: () => void;
  stepCommentary?: string;
  controls?: React.ReactNode;
  metrics?: {
    label: string;
    value: string;
    subtext?: string;
    tone?: 'default' | 'good' | 'warn' | 'bad' | 'accent';
  }[];
  children: React.ReactNode;
}

const toneClasses: Record<string, string> = {
  default: 'border-zinc-800 bg-zinc-900/80 text-zinc-100',
  good: 'border-emerald-500/30 bg-emerald-950/30 text-emerald-300',
  warn: 'border-amber-500/30 bg-amber-950/30 text-amber-300',
  bad: 'border-rose-500/30 bg-rose-950/30 text-rose-300',
  accent: 'border-sky-500/30 bg-sky-950/30 text-sky-300',
};

export const VisualizerShell: React.FC<VisualizerShellProps> = ({
  title,
  subtitle,
  badge = '交互式构造沙盒 · INTERACTIVE LAB',
  currentStep,
  totalSteps,
  isPlaying,
  onPlayToggle,
  onStepForward,
  onStepBack,
  onReset,
  stepCommentary,
  controls,
  metrics,
  children,
}) => {
  const hasTimeline =
    typeof currentStep === 'number' && typeof totalSteps === 'number' && totalSteps > 0;

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-950/90 shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="border-b border-zinc-800/90 bg-gradient-to-r from-zinc-900 via-zinc-900/95 to-zinc-950 px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-amber-300 mb-1.5">
            <Cpu className="w-3.5 h-3.5" />
            <span>{badge}</span>
          </div>
          <h3 className="text-lg font-bold text-zinc-100">{title}</h3>
          <p className="text-xs text-zinc-400 mt-0.5">{subtitle}</p>
        </div>

        {/* Transport Controls */}
        <div className="flex items-center gap-2">
          {hasTimeline && (
            <div className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 p-1.5">
              <button
                onClick={onStepBack}
                disabled={currentStep <= 0}
                title="上一步 (时光倒流)"
                className="p-1.5 rounded-lg text-zinc-300 hover:bg-zinc-800 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              {onPlayToggle && (
                <button
                  onClick={onPlayToggle}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs transition cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>暂停</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>自动推演</span>
                    </>
                  )}
                </button>
              )}
              <button
                onClick={onStepForward}
                disabled={currentStep >= totalSteps - 1}
                title="单步前进"
                className="p-1.5 rounded-lg text-zinc-300 hover:bg-zinc-800 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>
              <span className="px-2 text-xs font-mono text-zinc-400">
                Step {currentStep + 1}/{totalSteps}
              </span>
            </div>
          )}

          {onReset && (
            <button
              onClick={onReset}
              title="重置状态"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-300 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>重置</span>
            </button>
          )}
        </div>
      </div>

      {/* Custom Controls Toolbar */}
      {controls && (
        <div className="border-b border-zinc-800/80 bg-zinc-900/50 px-5 py-3.5">
          {controls}
        </div>
      )}

      {/* Live Step Commentary Bar */}
      {stepCommentary && (
        <div className="border-b border-zinc-800/80 bg-amber-500/[0.06] px-5 py-2.5 flex items-start gap-2.5">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed text-amber-100/90">
            <span className="font-semibold text-amber-300 mr-1.5">当前状态解说：</span>
            {stepCommentary}
          </div>
        </div>
      )}

      {/* Metrics Dashboard */}
      {metrics && metrics.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 px-5 pt-4">
          {metrics.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-xl border px-3.5 py-2.5 transition-all ${
                toneClasses[m.tone || 'default']
              }`}
            >
              <div className="text-[11px] text-zinc-400">{m.label}</div>
              <div className="text-base sm:text-lg font-bold font-mono mt-0.5">
                {m.value}
              </div>
              {m.subtext && (
                <div className="text-[11px] opacity-75 mt-0.5">{m.subtext}</div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Interactive Canvas Area */}
      <div className="p-5 bg-grid-pattern">{children}</div>
    </div>
  );
};
