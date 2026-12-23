import React, { useState } from 'react';
import { VisualizerShell } from '../shell/VisualizerShell';
import { Layers, Server, Laptop, Zap } from '../icons';

type StrataIdentity = 'server-sglang' | 'local-moe';
type MoETopic = 'coding' | 'poetry' | 'math';

const TOPIC_HOT_EXPERTS: Record<MoETopic, { hot: number[]; warm: number[]; label: string }> = {
  coding: {
    hot: [0, 1, 4, 5, 9, 12],
    warm: [2, 3, 6, 8, 10, 14],
    label: 'Python / 系统编程任务（语法、逻辑与 API 专家高频激活）',
  },
  poetry: {
    hot: [2, 7, 11, 13, 14, 15],
    warm: [0, 5, 6, 10, 3, 8],
    label: '古典诗词创作任务（韵律、修辞与中文语料专家瞬间升温晋升 VRAM！）',
  },
  math: {
    hot: [1, 3, 6, 8, 10, 15],
    warm: [0, 4, 9, 11, 12, 13],
    label: '形式化数学证明任务（符号推理与代数专家接管显存热点区）',
  },
};

export const StrataThreeTierVisualizer: React.FC = () => {
  const [identity, setIdentity] = useState<StrataIdentity>('local-moe');

  // Server Strata (OSDI / SGLang Hierarchical KV Cache) controls
  const [useGpuAssistedIo, setUseGpuAssistedIo] = useState(true);
  const [useCacheAwareSched, setUseCacheAwareSched] = useState(true);

  // Local Strata (Niko1221/Strata 125B MoE Engine) controls
  const [topic, setTopic] = useState<MoETopic>('coding');
  const [asyncDma, setAsyncDma] = useState(true);
  const [specDecode, setSpecDecode] = useState(true);

  // Derived metrics for Server Strata
  const serverPcieBandwidthPct = useGpuAssistedIo ? 91 : 19;
  const serverTtftMs =
    useGpuAssistedIo && useCacheAwareSched
      ? 310
      : useGpuAssistedIo
      ? 580
      : 1520;

  // Derived metrics for Local MoE Strata
  const baseTokPerSec = 14; // static layer offloading baseline is ~5, dynamic expert cache alone gives ~24
  const localTokPerSec =
    baseTokPerSec +
    18 + // dynamic expert cache hit
    (asyncDma ? 22 : 0) +
    (specDecode ? 24 : 0);

  const topicConfig = TOPIC_HOT_EXPERTS[topic];

  const commentary =
    identity === 'local-moe'
      ? `【本地独立推理引擎 Niko1221/Strata】125B MoE 模型完整权重约 65GB（INT4），远超 16GB 消费级显卡！由于 MoE 每个 Token 仅路由激活少数专家，Strata 将常驻 Attention + 当前话题「${topicConfig.label}」的高频热点专家放在 Tier-1 GPU 显存，温专家放 Tier-2 锁页内存并通过 ${
          asyncDma ? '异步 DMA 提前在上一层计算时后台搬运' : '同步阻塞拷贝（出现等待气泡!）'
        }，冷专家留驻 NVMe Direct-I/O！`
      : `【云端长上下文缓存框架 Strata (构建于 SGLang 之上)】当百万 Token KV Cache 卸载到 CPU/SSD 时，${
          useGpuAssistedIo
            ? 'Strata 在主机端将存储布局转为 Page-first（同一页跨所有层连续排布），并启动专门的 GPU I/O Kernel 数千线程并发搬运，PCIe 带宽利用率飙至 91%！'
            : '传统分页卸载（如 vLLM+LMCache）保持 Layer-first 布局，取一页要跨 64 层发起 64 次细碎的 16KB 传输，PCIe 被碎片打穿，带宽利用率仅 19%！'
        } ${
          useCacheAwareSched
            ? '同时缓存感知调度器将慢速加载隐藏在其它请求的计算背后，消除预填充阻塞气泡。'
            : ''
        }`;

  return (
    <VisualizerShell
      title="沙盒 0.5：Strata 三级存储分层架构（双同名项目全透视：本地千亿 MoE 引擎 vs 云端长文本 KV 系统）"
      subtitle="英文 Strata 意为“岩层”——无论卸载的是百亿 MoE 专家权重还是百万长文 KV，核心都是压榨 VRAM ↔ DRAM ↔ NVMe 三级存储金字塔"
      onReset={() => {
        setUseGpuAssistedIo(true);
        setUseCacheAwareSched(true);
        setTopic('coding');
        setAsyncDma(true);
        setSpecDecode(true);
      }}
      stepCommentary={commentary}
      controls={
        <div className="space-y-3">
          {/* Top Switcher between the TWO Stratas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              onClick={() => setIdentity('local-moe')}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                identity === 'local-moe'
                  ? 'border-amber-400 bg-amber-500/15 text-amber-100 shadow-sm'
                  : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Laptop className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <div className="text-xs font-bold">
                  视角一：本地推理引擎 Niko1221/Strata
                </div>
                <div className="text-[11px] opacity-80">
                  独立 C++ 引擎 · 16GB 消费级显卡流畅跑 125B MoE（分层卸载专家权重）
                </div>
              </div>
            </button>

            <button
              onClick={() => setIdentity('server-sglang')}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                identity === 'server-sglang'
                  ? 'border-sky-400 bg-sky-500/15 text-sky-100 shadow-sm'
                  : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Server className="w-4 h-4 text-sky-400 shrink-0" />
              <div>
                <div className="text-xs font-bold">
                  视角二：云端分层缓存框架 Strata (OSDI / SGLang)
                </div>
                <div className="text-[11px] opacity-80">
                  SGLang 核心扩展 · 百万长文本服务 TTFT 降 5 倍（分层卸载 KV Cache）
                </div>
              </div>
            </button>
          </div>

          {/* Mode-specific Interactive Knobs */}
          {identity === 'local-moe' ? (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-zinc-400 mr-1">切换生成话题观察专家冷热漂移：</span>
                {(
                  [
                    ['coding', '💻 写代码'],
                    ['poetry', '📜 写古诗'],
                    ['math', '📐 证定理'],
                  ] as [MoETopic, string][]
                ).map(([k, label]) => (
                  <button
                    key={k}
                    onClick={() => setTopic(k)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                      topic === k
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setAsyncDma((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    asyncDma
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                  }`}
                >
                  {asyncDma ? '✓ 异步 DMA 计算/传输重叠' : '✕ 同步 PCIe 等待'}
                </button>
                <button
                  onClick={() => setSpecDecode((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    specDecode
                      ? 'bg-purple-500/20 border-purple-400 text-purple-200'
                      : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                  }`}
                >
                  {specDecode ? '✓ MTP 投机解码加速' : '✕ 单 Token 解码'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-zinc-400">
                开关 Strata 两大核心机制，对比传统分页卸载（vLLM + LMCache）：
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setUseGpuAssistedIo((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    useGpuAssistedIo
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-rose-500/20 border-rose-400 text-rose-200'
                  }`}
                >
                  {useGpuAssistedIo
                    ? '✓ GPU-Assisted I/O + Page-first 连续布局'
                    : '✕ 传统 Layer-first 碎页 cudaMemcpy'}
                </button>
                <button
                  onClick={() => setUseCacheAwareSched((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                    useCacheAwareSched
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                  }`}
                >
                  {useCacheAwareSched
                    ? '✓ 缓存感知重叠调度 (隐藏加载气泡)'
                    : '✕ 盲目先来先服务调度'}
                </button>
              </div>
            </div>
          )}
        </div>
      }
      metrics={
        identity === 'local-moe'
          ? [
              {
                label: '硬件配置 vs 模型总体积',
                value: '16GB 显存 跑 65GB',
                subtext: '125B 稀疏 MoE (每词仅激活 8% 参数)',
                tone: 'accent',
              },
              {
                label: 'Tier-1 热点专家命中率',
                value: '86%',
                subtext: 'MoE Router 具有极强话题局部性',
                tone: 'good',
              },
              {
                label: '生成吞吐速率 (Decode)',
                value: `${localTokPerSec} tok/s`,
                subtext:
                  localTokPerSec >= 60
                    ? '超越人类阅读速度 5 倍!'
                    : '关闭流水线后受困于 PCIe 延迟',
                tone: localTokPerSec >= 60 ? 'good' : 'warn',
              },
              {
                label: '对比传统静态按层卸载',
                value: `${(localTokPerSec / 5.5).toFixed(1)}x 提速`,
                subtext: '静态卸载每步必跨 PCIe 搬运 ~6 tok/s',
                tone: 'good',
              },
            ]
          : [
              {
                label: '128K 长上下文首字延迟 (TTFT)',
                value: `${serverTtftMs} ms`,
                subtext:
                  serverTtftMs < 400
                    ? '比传统卸载快 ~4.9 倍!'
                    : '大量时间卡在碎页 I/O 阻塞',
                tone: serverTtftMs < 450 ? 'good' : 'bad',
              },
              {
                label: 'PCIe / NVMe 有效带宽利用率',
                value: `${serverPcieBandwidthPct}%`,
                subtext: useGpuAssistedIo
                  ? 'Page-first 聚合大块 + GPU 线程直搬'
                  : '16KB 碎页请求无法喂饱总线',
                tone: useGpuAssistedIo ? 'good' : 'bad',
              },
              {
                label: 'GPU 与 Host 内存布局',
                value: useGpuAssistedIo ? '异构解耦布局' : '同构碎片布局',
                subtext: useGpuAssistedIo
                  ? 'GPU Layer-first ↔ Host Page-first'
                  : '两端皆按层切碎',
                tone: 'accent',
              },
              {
                label: '与 SGLang 的关系',
                value: 'SGLang 分层扩展',
                subtext: '将 RadixTree 从 HBM 延伸至 DRAM/SSD',
                tone: 'default',
              },
            ]
      }
    >
      {identity === 'local-moe' ? (
        <div className="space-y-4">
          {/* 3-Tier Pyramid Visual for Local MoE Expert Caching */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Tier 1: GPU VRAM */}
            <div className="rounded-xl border border-amber-500/50 bg-amber-950/20 p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5" />
                  Tier 1 · GPU VRAM (16 GB)
                </span>
                <span className="text-[10px] font-mono text-amber-200/80">
                  ~800 GB/s · 极速计算层
                </span>
              </div>
              <div className="text-[11px] text-zinc-300 mb-2.5">
                常驻：共享 Attention + 量化 KV + <strong className="text-amber-300">高频 Hot Experts</strong>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {topicConfig.hot.map((eid) => (
                  <div
                    key={eid}
                    className="rounded-lg border border-amber-400 bg-amber-500/25 py-2 text-center font-mono text-xs font-bold text-amber-100 shadow-sm"
                  >
                    Expert #{eid}
                    <div className="text-[9px] font-normal text-amber-200">🔥 显存命中</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Tier 2: Pinned Host RAM */}
            <div className="rounded-xl border border-sky-500/40 bg-sky-950/15 p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  Tier 2 · Pinned DDR5 (64 GB)
                </span>
                <span className="text-[10px] font-mono text-sky-200/80">
                  PCIe DMA ~32 GB/s
                </span>
              </div>
              <div className="text-[11px] text-zinc-300 mb-2.5">
                驻留：<strong className="text-sky-300">次高频 Warm Experts</strong>（锁页内存免 OS 拷贝）
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {topicConfig.warm.map((eid) => (
                  <div
                    key={eid}
                    className="rounded-lg border border-sky-500/50 bg-sky-500/15 py-2 text-center font-mono text-xs font-semibold text-sky-200"
                  >
                    Expert #{eid}
                    <div className="text-[9px] font-normal text-sky-300/80">
                      {asyncDma ? '⚡ DMA 预取' : '⏳ 按需加载'}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Tier 3: NVMe Direct-IO ColdStore */}
            <div className="rounded-xl border border-zinc-700 bg-zinc-900/70 p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-zinc-300">
                  Tier 3 · NVMe SSD (ColdStore)
                </span>
                <span className="text-[10px] font-mono text-zinc-400">
                  Direct-I/O ~7 GB/s
                </span>
              </div>
              <div className="text-[11px] text-zinc-400 mb-2.5">
                驻留：生僻冷门专家 + 历史休眠长会话 KV 归档（绕过系统页缓存防抖动）
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]
                  .filter(
                    (id) =>
                      !topicConfig.hot.includes(id) &&
                      !topicConfig.warm.includes(id)
                  )
                  .map((eid) => (
                    <div
                      key={eid}
                      className="rounded-lg border border-zinc-800 bg-zinc-950 py-2 text-center font-mono text-xs text-zinc-500"
                    >
                      Expert #{eid} (冷备)
                    </div>
                  ))}
              </div>
            </div>
          </div>

          {/* Async Pipeline Overlap Bar */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-3.5 text-xs space-y-2">
            <div className="font-bold text-zinc-200">
              计算与 PCIe DMA 流水线时序对比：
            </div>
            {asyncDma ? (
              <div className="space-y-1.5 font-mono text-[11px]">
                <div className="flex items-center gap-2">
                  <span className="w-24 text-zinc-400">GPU 计算流:</span>
                  <div className="flex-1 grid grid-cols-4 gap-1">
                    <div className="rounded bg-emerald-500/25 border border-emerald-400 px-2 py-1 text-emerald-200 text-center">
                      Layer L 计算
                    </div>
                    <div className="rounded bg-emerald-500/25 border border-emerald-400 px-2 py-1 text-emerald-200 text-center">
                      Layer L+1 计算
                    </div>
                    <div className="rounded bg-emerald-500/25 border border-emerald-400 px-2 py-1 text-emerald-200 text-center">
                      Layer L+2 计算
                    </div>
                    <div className="rounded bg-emerald-500/25 border border-emerald-400 px-2 py-1 text-emerald-200 text-center">
                      Layer L+3 计算
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-24 text-sky-400">DMA 传输流:</span>
                  <div className="flex-1 grid grid-cols-4 gap-1">
                    <div className="rounded bg-sky-500/20 border border-sky-400/60 px-2 py-1 text-sky-200 text-center">
                      后台预取 L+1 温专家
                    </div>
                    <div className="rounded bg-sky-500/20 border border-sky-400/60 px-2 py-1 text-sky-200 text-center">
                      后台预取 L+2 温专家
                    </div>
                    <div className="rounded bg-sky-500/20 border border-sky-400/60 px-2 py-1 text-sky-200 text-center">
                      后台预取 L+3 温专家
                    </div>
                    <div className="rounded bg-zinc-800 px-2 py-1 text-zinc-400 text-center">
                      全部显存命中!
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 font-mono text-[11px]">
                <span className="w-24 text-rose-300">串行停等流:</span>
                <div className="flex-1 grid grid-cols-4 gap-1">
                  <div className="rounded bg-emerald-500/20 border border-emerald-500/50 px-2 py-1 text-emerald-200 text-center">
                    Layer L 计算
                  </div>
                  <div className="rounded bg-rose-500/25 border border-rose-400 px-2 py-1 text-rose-200 text-center animate-pulse">
                    ⏸ 停工等 PCIe 搬运!
                  </div>
                  <div className="rounded bg-emerald-500/20 border border-emerald-500/50 px-2 py-1 text-emerald-200 text-center">
                    Layer L+1 计算
                  </div>
                  <div className="rounded bg-rose-500/25 border border-rose-400 px-2 py-1 text-rose-200 text-center animate-pulse">
                    ⏸ 停工等 PCIe 搬运!
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Server Strata (OSDI / SGLang) Layout Transformation & Cache-Aware Scheduling */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4 space-y-3">
            <div className="text-xs font-bold text-zinc-100">
              核心创新 1：内存布局解耦 & GPU-Assisted I/O
            </div>
            <p className="text-[11px] text-zinc-400">
              GPU 计算时按层逐层执行，因此显存必须是 <code className="text-amber-300">Layer-first</code>；但如果主机 DRAM/SSD 也照搬该布局，读取 1 个分页就要在 64 层之间跳着捡碎块！
            </p>

            {useGpuAssistedIo ? (
              <div className="space-y-2.5 text-xs font-mono">
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/25 p-2.5">
                  <div className="text-[11px] text-emerald-300 font-bold mb-1.5">
                    ✓ Host DRAM / SSD 采用 Page-first 大块连续布局：
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded bg-emerald-500/20 border border-emerald-400 p-2 text-center text-emerald-100">
                      [Page 0: L0|L1|L2|... 全层聚合连续大块]
                    </div>
                    <div className="rounded bg-emerald-500/20 border border-emerald-400 p-2 text-center text-emerald-100">
                      [Page 1: L0|L1|L2|... 全层聚合连续大块]
                    </div>
                  </div>
                </div>
                <div className="text-center text-sky-300 text-[11px]">
                  ⬇ 专用 GPU I/O Kernel 并发搬运 + 飞行中自动重排为 GPU Layer-first ⬇
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-rose-500/40 bg-rose-950/25 p-3 text-xs font-mono space-y-2">
                <div className="text-[11px] text-rose-300 font-bold">
                  ✕ 传统同构 Layer-first 碎页灾难：为了取回 Page 0，必须跨层跳跃发起数十次微小 DMA：
                </div>
                <div className="grid grid-cols-4 gap-1.5 text-[10px]">
                  <div className="rounded bg-rose-500/30 border border-rose-400 p-1.5 text-center">
                    L0: P0 (16KB)
                  </div>
                  <div className="rounded bg-zinc-900 p-1.5 text-center text-zinc-600">
                    L0: P99
                  </div>
                  <div className="rounded bg-rose-500/30 border border-rose-400 p-1.5 text-center">
                    L1: P0 (16KB)
                  </div>
                  <div className="rounded bg-zinc-900 p-1.5 text-center text-zinc-600">
                    L1: P42
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4 space-y-3">
            <div className="text-xs font-bold text-zinc-100">
              核心创新 2：缓存感知请求调度器 (Cache-Aware Scheduler)
            </div>
            <p className="text-[11px] text-zinc-400">
              感知每个请求命中在哪一层存储（HBM 零延迟 vs DRAM 微秒级 vs SSD 毫秒级），智能交织批次平衡计算与加载：
            </p>
            {useCacheAwareSched ? (
              <div className="space-y-2 font-mono text-[11px]">
                <div className="rounded-lg border border-sky-500/40 bg-sky-950/25 p-2.5 text-sky-200">
                  <div>计算流: [正在跑 Req-A (HBM 已命中计算)] → [无缝接力算 Req-B!]</div>
                  <div className="text-emerald-300 mt-1">
                    I/O 流: [后台并行从 SSD/DRAM 预热加载 Req-B 的 64K KV] (0 气泡隐藏!)
                  </div>
                </div>
                <div className="text-[11px] text-zinc-300 font-sans">
                  同时精准识别 <strong className="text-amber-300">Delay Hits（在途命中）</strong>：两个并发请求命中同一份正在从 SSD 加载的长文档时，自动合并等待队列，绝不重复加载或重复重算！
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-rose-500/40 bg-rose-950/25 p-3 font-mono text-[11px] text-rose-200">
                计算流: [Req-A 算完] → [⏸ GPU 空转干等 Req-B 从 SSD 慢吞吞读入 KV Cache...] → [Req-B 才开始算]
              </div>
            )}
          </div>
        </div>
      )}
    </VisualizerShell>
  );
};
