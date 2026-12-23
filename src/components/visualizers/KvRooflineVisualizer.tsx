import React, { useState, useEffect } from 'react';
import { VisualizerShell } from '../shell/VisualizerShell';

const PROMPT_TOKENS = ['<BOS>', '解释', 'Paged', 'Attention'];
const GEN_TOKENS = ['就像', '操作', '系统', '虚拟', '内存'];

export const KvRooflineVisualizer: React.FC = () => {
  const [useKvCache, setUseKvCache] = useState(true);
  const [step, setStep] = useState(0); // 0 = Prefill, 1..5 = Decode steps
  const [isPlaying, setIsPlaying] = useState(false);
  const [batchSize, setBatchSize] = useState(1);

  const totalSteps = GEN_TOKENS.length; // 0..(GEN_TOKENS.length - 1) where 0 is Prefill->gen[0]

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      setStep((prev) => {
        if (prev >= totalSteps - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1300);
    return () => clearInterval(timer);
  }, [isPlaying, totalSteps]);

  const currentTokens = [
    ...PROMPT_TOKENS,
    ...GEN_TOKENS.slice(0, step),
  ];
  const nextOutputToken = GEN_TOKENS[step];
  const isPrefill = step === 0;

  // Count total token projections up to current step
  const cumulativeComputedTokens = (() => {
    let sum = 0;
    for (let s = 0; s <= step; s++) {
      const len = PROMPT_TOKENS.length + s;
      if (s === 0) {
        sum += len; // Prefill always computes full prompt
      } else {
        sum += useKvCache ? 1 : len;
      }
    }
    return sum;
  })();

  // H100 Roofline simplified model: Peak BF16 = 989 TFLOPS, HBM3 = 3.35 TB/s => Ridge point ~ 295 FLOPs/Byte
  const RIDGE_POINT = 295;
  const decodeArithmeticIntensity = batchSize * 1.8; // ~1.8 FLOPs/Byte per batch item for linear weights
  const prefillArithmeticIntensity = Math.min(900, batchSize * PROMPT_TOKENS.length * 64);
  const decodeUtilizationPct = Math.min(
    100,
    Math.round((decodeArithmeticIntensity / RIDGE_POINT) * 100)
  );

  // Llama-3-8B KV Cache per token (GQA 8 kv heads * 128 dim * 32 layers * 2 K/V * 2 bytes FP16 = 131,072 bytes = 0.125 MB/tok)
  const kvPerTokenMB = 0.125;
  const activeSeqLen = currentTokens.length;
  const totalKvMB = (batchSize * activeSeqLen * 512 * kvPerTokenMB) / 4; // scaled to 512-ctx equivalent display

  const commentary = isPrefill
    ? `【Prefill 预填充阶段】输入 ${PROMPT_TOKENS.length} 个 Prompt Token 一次性并行送入 GPU！Q、K、V 投影都是大矩阵乘大矩阵（GEMM），算术强度极高（算力受限 Compute-Bound），算完后把 K、V 存入显存并吐出第 1 个生成词 "${nextOutputToken}"。`
    : useKvCache
    ? `【Decode 解码阶段 · 开启 KV Cache】只需为最新生成的 1 个词 "${currentTokens[currentTokens.length - 1]}" 计算 Q/K/V（橙色高亮），前 ${currentTokens.length - 1} 个词的 K/V 直接从显存读取（绿色复用）！计算量从 O(N) 降为 O(1)，但因为每次只算 ${batchSize} 行向量乘庞大权重矩阵，GPU 此时受限于显存带宽（Memory-Bound）。`
    : `【Decode 解码阶段 · 未开 KV Cache 灾难】为了预测 "${nextOutputToken}"，竟然把前面已经算过的 ${currentTokens.length - 1} 个历史 Token 重新做了一遍完整的 Q/K/V 矩阵变换（红色冗余重算）！序列越长越慢，总复杂度退化为 O(N²)。`;

  // Map arithmetic intensity [1..1000] to SVG X [50..360] (log scale)
  const mapX = (ai: number) => {
    const clamped = Math.max(1, Math.min(1200, ai));
    return 50 + (Math.log10(clamped) / Math.log10(1200)) * 310;
  };
  // Map Perf ratio [0.005 .. 1.0] to SVG Y [195..35] (log scale)
  const mapY = (ai: number) => {
    const ratio = Math.min(1, ai / RIDGE_POINT);
    const minRatio = 1 / RIDGE_POINT;
    const norm =
      (Math.log10(Math.max(minRatio, ratio)) - Math.log10(minRatio)) /
      (0 - Math.log10(minRatio));
    return 190 - norm * 145;
  };

  const ridgeX = mapX(RIDGE_POINT);
  const roofY = 45;

  return (
    <VisualizerShell
      title="沙盒 0.1：自回归 Prefill / Decode 矩阵透视与 Roofline 屋脊线"
      subtitle="单步对比有无 KV Cache 的计算代价，并拖动 Batch Size 观察算子如何爬上显存带宽斜坡"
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
      stepCommentary={commentary}
      controls={
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-400">缓存机制：</span>
            <button
              onClick={() => setUseKvCache(true)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                useKvCache
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              ✓ 开启 KV Cache (空间换时间)
            </button>
            <button
              onClick={() => setUseKvCache(false)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                !useKvCache
                  ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              ✕ 关闭 KV Cache (朴素重算)
            </button>
          </div>

          <div className="flex items-center gap-3">
            <label className="text-xs text-zinc-300 font-medium">
              并发 Batch Size: <span className="font-mono text-amber-300 font-bold">{batchSize}</span>
            </label>
            <input
              type="range"
              min={1}
              max={160}
              value={batchSize}
              onChange={(e) => setBatchSize(Number(e.target.value))}
              className="w-36 accent-amber-500 cursor-pointer"
            />
          </div>
        </div>
      }
      metrics={[
        {
          label: '当前阶段算子形态',
          value: isPrefill ? 'Prefill (GEMM)' : 'Decode (GEMV)',
          subtext: isPrefill ? '矩阵×矩阵 · 并行吃满算力' : '窄矩阵×权重 · 卡在搬运权重',
          tone: isPrefill ? 'accent' : 'warn',
        },
        {
          label: '累计计算 QKV 词次数',
          value: `${cumulativeComputedTokens} 次`,
          subtext: useKvCache ? '历史 K/V 零重复投影' : '存在大量红色冗余重算！',
          tone: useKvCache ? 'good' : 'bad',
        },
        {
          label: 'Decode 阶段算力利用率',
          value: `${decodeUtilizationPct}%`,
          subtext:
            decodeUtilizationPct < 45
              ? '显存带宽受限 (Memory-Bound)'
              : decodeUtilizationPct < 95
              ? '正在爬升带宽斜坡'
              : '已达屋脊点 (Compute-Bound!)',
          tone: decodeUtilizationPct >= 80 ? 'good' : 'warn',
        },
        {
          label: '等效长会话 KV 显存占用',
          value: useKvCache ? `${(totalKvMB / 1024).toFixed(2)} GB` : '0 GB',
          subtext: useKvCache
            ? `Batch=${batchSize} 时随长度线性暴涨`
            : '省了显存但算力开销爆炸',
          tone: totalKvMB > 8192 ? 'bad' : 'default',
        },
      ]}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Token Sequence & Q/K/V Matrix Access Grid */}
        <div className="lg:col-span-7 rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-zinc-200">
              第 {step + 1} 步前向传播：Token 级 Q / K / V 动作分解
            </span>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="flex items-center gap-1 text-amber-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" /> 本步新算
              </span>
              <span className="flex items-center gap-1 text-emerald-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> 显存 KV 命中
              </span>
              <span className="flex items-center gap-1 text-rose-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" /> 浪费重算
              </span>
            </div>
          </div>

          <div className="space-y-2">
            {currentTokens.map((tok, idx) => {
              const isLastNewToken = idx === currentTokens.length - 1;
              const isComputedNow = isPrefill || isLastNewToken;
              const isCachedHit = !isPrefill && !isLastNewToken && useKvCache;
              const isWastedRecompute = !isPrefill && !isLastNewToken && !useKvCache;

              return (
                <div
                  key={idx}
                  className="grid grid-cols-12 items-center gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/70 px-3 py-2 text-xs"
                >
                  <div className="col-span-3 font-mono flex items-center gap-1.5">
                    <span className="text-[10px] text-zinc-500">#{idx}</span>
                    <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-100 font-semibold">
                      {tok}
                    </span>
                  </div>

                  {/* Query Box */}
                  <div className="col-span-3">
                    {isComputedNow ? (
                      <div className="rounded bg-amber-500/20 border border-amber-400/60 text-amber-200 px-2 py-1 text-center font-mono text-[11px]">
                        Q_{idx} 新算
                      </div>
                    ) : isWastedRecompute ? (
                      <div className="rounded bg-rose-500/20 border border-rose-400/60 text-rose-200 px-2 py-1 text-center font-mono text-[11px]">
                        Q_{idx} 废算
                      </div>
                    ) : (
                      <div className="rounded bg-zinc-900 border border-zinc-800 text-zinc-600 px-2 py-1 text-center font-mono text-[11px]">
                        无需 Q_{idx}
                      </div>
                    )}
                  </div>

                  {/* Key & Value Boxes */}
                  <div className="col-span-6">
                    {isComputedNow ? (
                      <div className="rounded bg-amber-500/20 border border-amber-400/60 text-amber-200 px-2 py-1 text-center font-mono text-[11px]">
                        K_{idx}, V_{idx} 计算并写入显存
                      </div>
                    ) : isCachedHit ? (
                      <div className="rounded bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 px-2 py-1 text-center font-mono text-[11px]">
                        ⚡ K_{idx}, V_{idx} 直接读 KV Cache
                      </div>
                    ) : (
                      <div className="rounded bg-rose-500/20 border border-rose-400/60 text-rose-200 px-2 py-1 text-center font-mono text-[11px]">
                        ⚠ K_{idx}, V_{idx} 重复矩阵乘!
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Output Token Banner */}
          <div className="mt-3 rounded-lg border border-sky-500/30 bg-sky-950/25 px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span className="text-zinc-300">
              Attention 加权求和后经 LM Head 采样输出下一个词：
            </span>
            <span className="px-2.5 py-1 rounded-md bg-sky-500/20 border border-sky-400 text-sky-200 font-mono font-bold">
              → "{nextOutputToken}"
            </span>
          </div>
        </div>

        {/* Right: Roofline Model Interactive SVG */}
        <div className="lg:col-span-5 rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold text-zinc-200 mb-1">
              硬件 Roofline 屋脊线模型 (H100 视角)
            </div>
            <p className="text-[11px] text-zinc-400 mb-2">
              横轴为算术强度（每搬运 1 Byte 显存能做多少次浮点运算），纵轴为可达算力峰值。
            </p>
          </div>

          <svg viewBox="0 0 400 225" className="w-full h-auto select-none">
            {/* Shaded Regions */}
            <polygon
              points={`50,190 ${ridgeX},${roofY} ${ridgeX},190`}
              fill="rgba(245, 158, 11, 0.08)"
            />
            <rect
              x={ridgeX}
              y={roofY}
              width={365 - ridgeX}
              height={190 - roofY}
              fill="rgba(16, 185, 129, 0.08)"
            />

            {/* Axes */}
            <line x1="50" y1="190" x2="375" y2="190" stroke="#52525b" strokeWidth="1.5" />
            <line x1="50" y1="190" x2="50" y2="25" stroke="#52525b" strokeWidth="1.5" />

            {/* Ridge Vertical Dashed Line */}
            <line
              x1={ridgeX}
              y1={roofY}
              x2={ridgeX}
              y2="190"
              stroke="#a1a1aa"
              strokeDasharray="4 3"
              strokeWidth="1"
            />
            <text x={ridgeX - 38} y="206" fill="#a1a1aa" fontSize="9">
              拐点 ~295 FLOP/B
            </text>

            {/* Roofline Slope (Memory Bandwidth Roof) & Flat (Compute Roof) */}
            <line
              x1="50"
              y1="190"
              x2={ridgeX}
              y2={roofY}
              stroke="#f59e0b"
              strokeWidth="3"
            />
            <line
              x1={ridgeX}
              y1={roofY}
              x2="365"
              y2={roofY}
              stroke="#10b981"
              strokeWidth="3"
            />

            {/* Labels */}
            <text
              x="95"
              y="115"
              fill="#fcd34d"
              fontSize="10"
              transform={`rotate(-33, 95, 115)`}
            >
              显存带宽斜坡 (HBM 墙)
            </text>
            <text x={ridgeX + 10} y={roofY - 8} fill="#6ee7b7" fontSize="10">
              Tensor Core 算力天花板
            </text>

            {/* Decode Operating Point */}
            <circle
              cx={mapX(decodeArithmeticIntensity)}
              cy={mapY(decodeArithmeticIntensity)}
              r="7"
              fill="#f59e0b"
              stroke="#fff"
              strokeWidth="2"
            />
            <text
              x={Math.min(285, mapX(decodeArithmeticIntensity) + 10)}
              y={mapY(decodeArithmeticIntensity) + 14}
              fill="#fde68a"
              fontSize="10"
              fontWeight="bold"
            >
              Decode (B={batchSize})
            </text>

            {/* Prefill Operating Point */}
            <circle
              cx={mapX(prefillArithmeticIntensity)}
              cy={mapY(prefillArithmeticIntensity)}
              r="6"
              fill="#38bdf8"
              stroke="#fff"
              strokeWidth="2"
            />
            <text
              x={Math.min(300, mapX(prefillArithmeticIntensity) - 25)}
              y={mapY(prefillArithmeticIntensity) + 18}
              fill="#7dd3fc"
              fontSize="10"
              fontWeight="bold"
            >
              Prefill
            </text>

            <text x="155" y="220" fill="#71717a" fontSize="9">
              算术强度 Arithmetic Intensity (FLOPs / Byte, 对数轴)
            </text>
          </svg>

          <div className="rounded-lg bg-zinc-950/80 border border-zinc-800 px-3 py-2 text-[11px] text-zinc-400">
            💡 <span className="text-zinc-200 font-medium">核心洞察：</span>
            Batch=1 时 Decode 每搬一遍几十 GB 模型权重只算 1 个词，卡死在左下方带宽斜坡；增大 Batch 让多个请求<span className="text-amber-300">共享同一遍权重读取</span>，算子就能沿斜坡向上爬升，但随之而来的是 <span className="text-rose-300">KV Cache 显存爆炸</span>——这正是 vLLM 要解决的生死矛盾！
          </div>
        </div>
      </div>
    </VisualizerShell>
  );
};
