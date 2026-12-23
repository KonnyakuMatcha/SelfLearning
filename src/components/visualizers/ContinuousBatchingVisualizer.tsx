import React, { useState, useEffect } from 'react';
import { VisualizerShell } from '../shell/VisualizerShell';

type SchedulerMode = 'static' | 'continuous' | 'chunked';

interface SlotCell {
  reqId: string;
  phase: 'prefill' | 'decode' | 'pad' | 'idle';
  label: string;
  stalled?: boolean; // True when decode requests get stalled by monolithic long prefill
}

// 10 iteration steps across 3 concurrent batch lanes / budget visualization
const buildTimeline = (mode: SchedulerMode): {
  steps: {
    slots: SlotCell[];
    commentary: string;
    itlSpike: boolean;
  }[];
  gpuEfficiency: string;
  maxItlMs: string;
  completedReqs: string;
} => {
  if (mode === 'static') {
    // Req A (len 2 gen), Req B (len 6 gen), Req C (len 3 gen); Req D waits until entire batch finishes!
    const steps: { slots: SlotCell[]; commentary: string; itlSpike: boolean }[] = Array.from({ length: 8 }, (_, t) => {
      if (t === 0) {
        return {
          slots: [
            { reqId: 'Req A (短)', phase: 'prefill', label: 'A: Prefill' },
            { reqId: 'Req B (长)', phase: 'prefill', label: 'B: Prefill' },
            { reqId: 'Req C (中)', phase: 'prefill', label: 'C: Prefill' },
          ],
          commentary:
            'Step 1：静态批处理将 A、B、C 打包进同一 Batch 做并行 Prefill。等待队列里的 Req D 只能干等整批全部结束。',
          itlSpike: false,
        };
      }
      if (t <= 6) {
        const aDone = t > 2;
        const cDone = t > 3;
        return {
          slots: [
            aDone
              ? { reqId: 'Req A (短)', phase: 'pad', label: '[PAD 气泡空转]' }
              : { reqId: 'Req A (短)', phase: 'decode', label: `A: tok_${t}` },
            { reqId: 'Req B (长)', phase: 'decode', label: `B: tok_${t}` },
            cDone
              ? { reqId: 'Req C (中)', phase: 'pad', label: '[PAD 气泡空转]' }
              : { reqId: 'Req C (中)', phase: 'decode', label: `C: tok_${t}` },
          ],
          commentary: aDone
            ? `Step ${t + 1}：短请求 A ${cDone ? '和 C 都已' : '早已'}吐出 <EOS>，但在静态张量里无法退场！GPU 槽位被迫填充无效 [PAD] 陪跑长请求 B，新来的 Req D 仍被堵在门外！`
            : `Step ${t + 1}：A、B、C 同步自回归 Decode 生成第 ${t} 个词。`,
          itlSpike: false,
        };
      }
      return {
        slots: [
          { reqId: 'Req D (超长Prompt)', phase: 'prefill', label: 'D: 8K Prefill' },
          { reqId: '空闲', phase: 'idle', label: '槽位闲置' },
          { reqId: '空闲', phase: 'idle', label: '槽位闲置' },
        ],
        commentary:
          'Step 8：直到 B 终于跑完，下一批的 Req D 才迟迟开始 Prefill！吞吐量和尾延迟双双崩盘。',
        itlSpike: false,
      };
    });
    return {
      steps,
      gpuEfficiency: '54% (大量 PAD 浪费)',
      maxItlMs: '35 ms (但排队极久)',
      completedReqs: '8 步完成 3 个请求',
    };
  }

  if (mode === 'continuous') {
    // Orca iteration-level scheduling, WITHOUT chunked prefill -> Req D monolithic prefill stalls B & C!
    const steps: { slots: SlotCell[]; commentary: string; itlSpike: boolean }[] = [
      {
        slots: [
          { reqId: 'Req A', phase: 'prefill', label: 'A: Prefill' },
          { reqId: 'Req B', phase: 'prefill', label: 'B: Prefill' },
          { reqId: 'Req C', phase: 'prefill', label: 'C: Prefill' },
        ],
        commentary: 'Step 1：A、B、C 进入运行池完成初始 Prefill。',
        itlSpike: false,
      },
      {
        slots: [
          { reqId: 'Req A', phase: 'decode', label: 'A: tok_1' },
          { reqId: 'Req B', phase: 'decode', label: 'B: tok_1' },
          { reqId: 'Req C', phase: 'decode', label: 'C: tok_1' },
        ],
        commentary: 'Step 2：A、B、C 正常流式吐词（步间延迟 ~28ms）。',
        itlSpike: false,
      },
      {
        slots: [
          { reqId: 'Req A', phase: 'decode', label: 'A: <EOS> 完成!' },
          { reqId: 'Req B', phase: 'decode', label: 'B: tok_2' },
          { reqId: 'Req C', phase: 'decode', label: 'C: tok_2' },
        ],
        commentary:
          'Step 3：Req A 生成 <EOS>！在 Continuous Batching 下，它本轮结束立刻释放槽位，零 [PAD] 浪费！',
        itlSpike: false,
      },
      {
        slots: [
          { reqId: 'Req D (8K长文)', phase: 'prefill', label: 'D: 8K 整块 Prefill (独占240ms!)' },
          { reqId: 'Req B', phase: 'idle', label: '⏸ B 被迫停顿等待!', stalled: true },
          { reqId: 'Req C', phase: 'idle', label: '⏸ C 被迫停顿等待!', stalled: true },
        ],
        commentary:
          'Step 4 【痛点暴雷】：等待队列中的 8K 长文档请求 D 立即插队进空槽做整块 Prefill！由于 8K Prefill 耗时高达 240ms，正在看流式打字的 B 和 C 用户屏幕突然卡死（ITL 延迟毛刺）！',
        itlSpike: true,
      },
      {
        slots: [
          { reqId: 'Req D', phase: 'decode', label: 'D: tok_1' },
          { reqId: 'Req B', phase: 'decode', label: 'B: tok_3' },
          { reqId: 'Req C', phase: 'decode', label: 'C: <EOS> 完成!' },
        ],
        commentary: 'Step 5：长 Prefill 终于算完，D 与 B、C 汇合继续 Decode；C 本轮结束释放槽位。',
        itlSpike: false,
      },
      {
        slots: [
          { reqId: 'Req D', phase: 'decode', label: 'D: tok_2' },
          { reqId: 'Req B', phase: 'decode', label: 'B: tok_4' },
          { reqId: 'Req E (新插队)', phase: 'prefill', label: 'E: 短 Prefill' },
        ],
        commentary: 'Step 6：新短请求 E 无缝补位进入 C 腾出的空槽！',
        itlSpike: false,
      },
      {
        slots: [
          { reqId: 'Req D', phase: 'decode', label: 'D: tok_3' },
          { reqId: 'Req B', phase: 'decode', label: 'B: tok_5' },
          { reqId: 'Req E', phase: 'decode', label: 'E: tok_1' },
        ],
        commentary: 'Step 7：三个槽位满载运行，完全消灭了 [PAD] 气泡。',
        itlSpike: false,
      },
      {
        slots: [
          { reqId: 'Req D', phase: 'decode', label: 'D: <EOS>' },
          { reqId: 'Req B', phase: 'decode', label: 'B: <EOS>' },
          { reqId: 'Req E', phase: 'decode', label: 'E: <EOS>' },
        ],
        commentary: 'Step 8：8 步内高效完成 A~E 共 5 个请求，但第 4 步的长 Prefill 造成了严重吐字停顿。',
        itlSpike: false,
      },
    ];
    return {
      steps,
      gpuEfficiency: '88% (无 PAD 浪费)',
      maxItlMs: '240 ms (长文插队卡顿!)',
      completedReqs: '8 步完成 5 个请求',
    };
  }

  // Chunked Prefill (vLLM V1 / Sarathi-Serve)
  const steps: { slots: SlotCell[]; commentary: string; itlSpike: boolean }[] = [
    {
      slots: [
        { reqId: 'Req A', phase: 'prefill', label: 'A: Prefill' },
        { reqId: 'Req B', phase: 'prefill', label: 'B: Prefill' },
        { reqId: 'Req C', phase: 'prefill', label: 'C: Prefill' },
      ],
      commentary: 'Step 1：A、B、C 完成初始 Prefill。',
      itlSpike: false,
    },
    {
      slots: [
        { reqId: 'Req A', phase: 'decode', label: 'A: tok_1' },
        { reqId: 'Req B', phase: 'decode', label: 'B: tok_1' },
        { reqId: 'Req C', phase: 'decode', label: 'C: tok_1' },
      ],
      commentary: 'Step 2：正常迭代 Decode。',
      itlSpike: false,
    },
    {
      slots: [
        { reqId: 'Req A', phase: 'decode', label: 'A: <EOS> 退场!' },
        { reqId: 'Req B', phase: 'decode', label: 'B: tok_2' },
        { reqId: 'Req C', phase: 'decode', label: 'C: tok_2' },
      ],
      commentary: 'Step 3：Req A 立刻退场腾出预算，8K 长文请求 D 准备入场！',
      itlSpike: false,
    },
    {
      slots: [
        { reqId: 'Req D (分块 1/3)', phase: 'prefill', label: 'D: Chunk 1 (2.5K)' },
        { reqId: 'Req B (零卡顿!)', phase: 'decode', label: 'B: tok_3 (同批搭车)' },
        { reqId: 'Req C (零卡顿!)', phase: 'decode', label: 'C: <EOS> (同批搭车)' },
      ],
      commentary:
        'Step 4 【Chunked Prefill 精髓】：调度器将 D 的 8K Prompt 切成 3 个小块，让 Chunk 1 与 B、C 的 Decode Token 拼在同一个 Ragged Batch 里一次跑完！既喂饱了算力，又保证 B、C 流式输出丝滑不断流！',
      itlSpike: false,
    },
    {
      slots: [
        { reqId: 'Req D (分块 2/3)', phase: 'prefill', label: 'D: Chunk 2 (2.5K)' },
        { reqId: 'Req B', phase: 'decode', label: 'B: tok_4 (同批搭车)' },
        { reqId: 'Req E (新插队)', phase: 'prefill', label: 'E: 短 Prefill' },
      ],
      commentary: 'Step 5：D 继续推进第 2 块预填充，同时 B 照常吐出 tok_4，新短请求 E 也顺路搭车完成 Prefill！',
      itlSpike: false,
    },
    {
      slots: [
        { reqId: 'Req D (分块 3/3)', phase: 'prefill', label: 'D: Chunk 3 -> 首字!' },
        { reqId: 'Req B', phase: 'decode', label: 'B: tok_5' },
        { reqId: 'Req E', phase: 'decode', label: 'E: tok_1' },
      ],
      commentary: 'Step 6：D 完成最后一块 Chunk 3 吐出首字，全程 B 和 E 的步间延迟稳定在 35ms 以内！',
      itlSpike: false,
    },
    {
      slots: [
        { reqId: 'Req D', phase: 'decode', label: 'D: tok_2' },
        { reqId: 'Req B', phase: 'decode', label: 'B: <EOS>' },
        { reqId: 'Req E', phase: 'decode', label: 'E: tok_2' },
      ],
      commentary: 'Step 7：所有在途请求平滑解码，Decode 搭车 Prefill 的权重读取，GPU 利用率拉满至 96%！',
      itlSpike: false,
    },
    {
      slots: [
        { reqId: 'Req D', phase: 'decode', label: 'D: <EOS>' },
        { reqId: 'Req F (新插队)', phase: 'prefill', label: 'F: Prefill' },
        { reqId: 'Req E', phase: 'decode', label: 'E: <EOS>' },
      ],
      commentary: 'Step 8：vLLM V1 / SGLang 现代默认混合调度管线——高吞吐与低吐字抖动兼得！',
      itlSpike: false,
    },
  ];

  return {
    steps,
    gpuEfficiency: '96% (算力与带宽双满载)',
    maxItlMs: '36 ms (全程丝滑零毛刺)',
    completedReqs: '8 步完成 5+ 个请求',
  };
};

const phaseColor = (cell: SlotCell) => {
  if (cell.stalled)
    return 'border-rose-500 bg-rose-950/60 text-rose-200 animate-pulse';
  switch (cell.phase) {
    case 'prefill':
      return 'border-sky-500/60 bg-sky-500/20 text-sky-200';
    case 'decode':
      return 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200';
    case 'pad':
      return 'border-rose-500/40 bg-rose-950/30 text-rose-300/80 border-dashed';
    default:
      return 'border-zinc-800 bg-zinc-900/50 text-zinc-500';
  }
};

export const ContinuousBatchingVisualizer: React.FC = () => {
  const [mode, setMode] = useState<SchedulerMode>('chunked');
  const [step, setStep] = useState(3);
  const [isPlaying, setIsPlaying] = useState(false);

  const timeline = buildTimeline(mode);
  const totalSteps = timeline.steps.length;
  const activeStep = timeline.steps[Math.min(step, totalSteps - 1)];

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setStep((s) => {
        if (s >= totalSteps - 1) {
          setIsPlaying(false);
          return s;
        }
        return s + 1;
      });
    }, 1400);
    return () => clearInterval(timer);
  }, [isPlaying, totalSteps]);

  const switchMode = (m: SchedulerMode) => {
    setIsPlaying(false);
    setMode(m);
    setStep(3); // Jump right to Step 4 where the difference is most dramatic!
  };

  return (
    <VisualizerShell
      title="沙盒 0.2：迭代级连续批处理 (Continuous Batching) 与分块预填充 (Chunked Prefill)"
      subtitle="切换三代调度策略，重点观察第 4 步短请求退场、8K 长文档请求到达时的巨大差异"
      currentStep={step}
      totalSteps={totalSteps}
      isPlaying={isPlaying}
      onPlayToggle={() => setIsPlaying((p) => !p)}
      onStepForward={() => setStep((s) => Math.min(totalSteps - 1, s + 1))}
      onStepBack={() => setStep((s) => Math.max(0, s - 1))}
      onReset={() => {
        setIsPlaying(false);
        setStep(0);
      }}
      stepCommentary={activeStep.commentary}
      controls={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => switchMode('static')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                mode === 'static'
                  ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              ① 传统 Static Batching
            </button>
            <button
              onClick={() => switchMode('continuous')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                mode === 'continuous'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              ② Continuous Batching (Orca)
            </button>
            <button
              onClick={() => switchMode('chunked')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                mode === 'chunked'
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              ③ Chunked Prefill (vLLM V1 / Sarathi)
            </button>
          </div>

          <div className="flex items-center gap-3 text-[11px]">
            <span className="flex items-center gap-1 text-sky-300">
              <span className="w-2.5 h-2.5 rounded-sm bg-sky-500 inline-block" /> Prefill
            </span>
            <span className="flex items-center gap-1 text-emerald-300">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Decode
            </span>
            <span className="flex items-center gap-1 text-rose-300">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" /> PAD浪费 / 阻塞卡顿
            </span>
          </div>
        </div>
      }
      metrics={[
        {
          label: '有效 GPU 利用率',
          value: timeline.gpuEfficiency,
          tone: mode === 'chunked' ? 'good' : mode === 'continuous' ? 'warn' : 'bad',
        },
        {
          label: '最大吐字间隔 (Max ITL)',
          value: timeline.maxItlMs,
          tone: mode === 'continuous' ? 'bad' : 'good',
        },
        {
          label: '8 轮迭代总吞吐',
          value: timeline.completedReqs,
          tone: mode === 'static' ? 'bad' : 'good',
        },
        {
          label: '当前第 ' + (step + 1) + ' 步流式健康度',
          value: activeStep.itlSpike ? '⚠ 严重卡顿毛刺' : '✓ 流式平稳',
          tone: activeStep.itlSpike ? 'bad' : 'good',
        },
      ]}
    >
      {/* Gantt Iteration Timeline Grid */}
      <div className="overflow-x-auto">
        <div className="min-w-[680px] space-y-2.5">
          {/* Step Header Row */}
          <div className="grid grid-cols-9 gap-2 text-center text-[11px] font-mono text-zinc-400">
            <div className="text-left font-sans font-semibold text-zinc-300 pl-2">
              GPU 并发槽位
            </div>
            {timeline.steps.map((_, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setIsPlaying(false);
                  setStep(idx);
                }}
                className={`py-1 rounded-md border transition cursor-pointer ${
                  idx === step
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200 font-bold'
                    : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-700'
                }`}
              >
                Iter {idx + 1}
              </button>
            ))}
          </div>

          {/* 3 Concurrent Lanes */}
          {[0, 1, 2].map((laneIdx) => (
            <div key={laneIdx} className="grid grid-cols-9 gap-2 items-stretch">
              <div className="flex items-center px-2.5 py-3 rounded-lg border border-zinc-800 bg-zinc-900/80 text-xs font-semibold text-zinc-300">
                Batch 槽位 #{laneIdx + 1}
              </div>
              {timeline.steps.map((st, tIdx) => {
                const cell = st.slots[laneIdx];
                const isCurrent = tIdx === step;
                const isFuture = tIdx > step;
                return (
                  <button
                    key={tIdx}
                    onClick={() => {
                      setIsPlaying(false);
                      setStep(tIdx);
                    }}
                    className={`rounded-lg border p-2 text-left transition-all cursor-pointer flex flex-col justify-center ${phaseColor(
                      cell
                    )} ${
                      isCurrent
                        ? 'ring-2 ring-amber-400 scale-[1.03] z-10 shadow-lg'
                        : isFuture
                        ? 'opacity-35 hover:opacity-65'
                        : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    <div className="text-[10px] opacity-75 truncate">{cell.reqId}</div>
                    <div className="text-[11px] font-mono font-bold leading-tight mt-0.5 break-words">
                      {cell.label}
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </VisualizerShell>
  );
};
