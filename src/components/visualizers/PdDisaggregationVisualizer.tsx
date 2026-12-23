import React, { useState } from 'react';
import { VisualizerShell } from '../shell/VisualizerShell';
import { Network, ArrowRight, BookOpen } from '../icons';

interface StarNode {
  id: string;
  engineTech: string;
  repFramework: string;
  books: {
    book: 'CSAPP' | '操作系统' | '计算机网络' | '编译原理';
    topic: string;
    whyEssential: string;
  }[];
}

const STAR_MAP: StarNode[] = [
  {
    id: 'roofline-quant',
    engineTech: 'KV Cache · Roofline · FP8/INT4 量化',
    repFramework: '所有推理引擎基石 / Strata NVFP4',
    books: [
      {
        book: 'CSAPP',
        topic: '第 2 章 浮点数位级表示 & 第 6 章 存储器山与带宽局部性',
        whyEssential:
          '理解指数位（E4M3/E5M2）动态范围与尾数精度折中，才能看懂 FP8/INT4 分组量化为何不崩以及 Decode 为何卡在显存带宽。',
      },
    ],
  },
  {
    id: 'paged-cow',
    engineTech: 'PagedAttention · 动态调度 · Copy-on-Write',
    repFramework: 'vLLM',
    books: [
      {
        book: '操作系统',
        topic: '虚拟内存页表寻址 · fork() 写时复制 · 进程时间片调度',
        whyEssential:
          'vLLM 的 Block Table 就是 OS 页表，并行采样的块共享就是 OS 的 COW，Continuous Batching/抢占就是 OS 的调度器。',
      },
    ],
  },
  {
    id: 'radix-fsm',
    engineTech: 'RadixAttention 基数树 · 压缩 FSM 跳跃解码',
    repFramework: 'SGLang',
    books: [
      {
        book: '编译原理',
        topic: '第 3 章 正则转 NFA/DFA 与状态机最小化 & 语法制导翻译',
        whyEssential:
          'SGLang/XGrammar 把 JSON Schema 和上下文无关文法预编译成压缩自动机与下推栈，直接跳过确定性 Token 的模型前向调用。',
      },
      {
        book: '操作系统',
        topic: '页缓存 (Page Cache) 与 LRU 树剪枝置换算法',
        whyEssential:
          '像内核管理文件系统目录缓存一样，在 GPU 显存中跨请求持久化并按引用计数 + LRU 回收 KV 前缀。',
      },
    ],
  },
  {
    id: 'strata-tier',
    engineTech: '三级存储分层卸载 · 异构布局重排 · 异步 DMA',
    repFramework: 'Strata (SGLang 分层缓存 & Niko1221 本地 MoE)',
    books: [
      {
        book: 'CSAPP',
        topic: '第 6 章 存储器层次结构 (SRAM/DRAM/SSD) 与 DMA 总线传输',
        whyEssential:
          '计算与 PCIe DMA 流水线重叠、Page-first 空间局部性聚合大块传输，全是存储器层次结构的实战巅峰。',
      },
      {
        book: '操作系统',
        topic: '锁页内存 (Pinned Memory) 与 Direct-I/O 绕过内核页缓存',
        whyEssential:
          '理解为何普通内存无法直接做异步 DMA，以及 Direct-I/O 如何防止百 GB 权重把系统 Page Cache 冲垮。',
      },
    ],
  },
  {
    id: 'pd-rdma',
    engineTech: 'PD 分离 (Prefill-Decode 解耦) · 跨机 KV 流式直传',
    repFramework: 'vLLM Disagg / SGLang Mooncake / Dynamo',
    books: [
      {
        book: '计算机网络',
        topic: 'RDMA 零拷贝内核旁路 · 拥塞控制 · 高性能负载均衡路由',
        whyEssential:
          '算好的几十 MB KV Cache 必须在几毫秒内跨节点从 Prefill 卡直达 Decode 卡显存（GPUDirect RDMA），网络延迟与拥塞控制直接决定架构生死！',
      },
    ],
  },
];

const bookBadgeStyle: Record<string, string> = {
  CSAPP: 'bg-amber-500/20 border-amber-400 text-amber-200',
  操作系统: 'bg-emerald-500/20 border-emerald-400 text-emerald-200',
  计算机网络: 'bg-sky-500/20 border-sky-400 text-sky-200',
  编译原理: 'bg-purple-500/20 border-purple-400 text-purple-200',
};

export const PdDisaggregationVisualizer: React.FC = () => {
  const [arch, setArch] = useState<'disagg' | 'colocated'>('disagg');
  const [rdmaGbps, setRdmaGbps] = useState(400); // 400Gbps RoCEv2 / InfiniBand vs 25Gbps TCP
  const [selectedStarId, setSelectedStarId] = useState<string>('paged-cow');

  // Assume 16K prompt KV size ~ 2 GB total across layers, streamed layer-by-layer (~64MB/layer)
  const kvTransferMs = Math.round((512 * 8) / rdmaGbps); // 512MB shard transfer time in ms
  const decodeItlMs = arch === 'colocated' ? 145 : Math.max(24, 24 + Math.max(0, kvTransferMs - 30));

  const activeStar =
    STAR_MAP.find((s) => s.id === selectedStarId) || STAR_MAP[0];

  return (
    <VisualizerShell
      title="沙盒 0.6：现代推理总装 —— PD 分离架构与“推理引擎 ↔ 四大黑书”全栈星图"
      subtitle="体验 Prefill 与 Decode 物理集群解耦，并点击下方星图查看每项前沿推理技术对应的黑皮书章节"
      onReset={() => {
        setArch('disagg');
        setRdmaGbps(400);
        setSelectedStarId('paged-cow');
      }}
      stepCommentary={
        arch === 'disagg'
          ? `【PD 分离架构】Prefill 集群专攻高算力大矩阵（可开高 TP 低 Batch 保极速 TTFT），算完一层立刻通过 ${rdmaGbps}Gbps 网络流式把 KV 页推给 Decode 集群（专攻大 Batch 高显存带宽保高吞吐与稳定 24ms 吐字）！${
              rdmaGbps < 100
                ? '⚠ 注意：当前网络带宽过低，跨机传输 KV 已反过来拖累总延迟！必须依赖高速 RDMA！'
                : '在 400Gbps RDMA 下，按层传输与前向计算完美重叠，几乎零感知！'
            }`
          : '【传统混部架构 (Colocated)】同一台 GPU 既要扛突发长文 Prefill 又要保流式 Decode，算力型与带宽型任务在同一张卡上互抢资源，难以同时独立调优并行策略（TP vs EP/DP）。'
      }
      controls={
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setArch('disagg')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                arch === 'disagg'
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              ✓ 现代 PD 分离集群 (Prefill-Decode Disaggregation)
            </button>
            <button
              onClick={() => setArch('colocated')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                arch === 'colocated'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              传统单池混部 (Colocated)
            </button>
          </div>

          {arch === 'disagg' && (
            <div className="flex items-center gap-3">
              <label className="text-xs text-zinc-300">
                跨节点互联带宽:{' '}
                <span className="font-mono font-bold text-sky-300">
                  {rdmaGbps} Gbps {rdmaGbps >= 200 ? '(RDMA)' : '(普通以太网瓶颈!)'}
                </span>
              </label>
              <input
                type="range"
                min={25}
                max={800}
                step={25}
                value={rdmaGbps}
                onChange={(e) => setRdmaGbps(Number(e.target.value))}
                className="w-36 accent-sky-400 cursor-pointer"
              />
            </div>
          )}
        </div>
      }
      metrics={[
        {
          label: 'Prefill 节点配置倾向',
          value: arch === 'disagg' ? '算力优先 (高 TP)' : '被迫折中配置',
          subtext: '全力压低首字延迟 TTFT',
          tone: arch === 'disagg' ? 'good' : 'warn',
        },
        {
          label: '跨机 KV 块流式传输耗时',
          value: arch === 'disagg' ? `${kvTransferMs} ms` : '0 ms (本地显存)',
          subtext: arch === 'disagg' ? '按层边算边传隐藏延迟' : '无需跨网但互相阻塞',
          tone: arch === 'disagg' && kvTransferMs > 80 ? 'bad' : 'accent',
        },
        {
          label: 'Decode P99 吐字间隔 (ITL)',
          value: `${decodeItlMs} ms`,
          subtext: decodeItlMs <= 35 ? '彻底免疫长 Prefill 干扰!' : '出现明显抖动',
          tone: decodeItlMs <= 35 ? 'good' : 'bad',
        },
        {
          label: '四大黑书覆盖度',
          value: '4 / 4 全部贯通',
          subtext: '体系结构 + OS + 网络 + 编译',
          tone: 'good',
        },
      ]}
    >
      <div className="space-y-5">
        {/* Top: PD Disaggregation Pipeline Diagram */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="text-xs font-bold text-zinc-200 mb-3 flex items-center gap-1.5">
            <Network className="w-4 h-4 text-sky-400" />
            <span>分布式推理服务数据流架构图</span>
          </div>
          {arch === 'disagg' ? (
            <div className="grid grid-cols-1 md:grid-cols-11 gap-2.5 items-center text-xs">
              <div className="md:col-span-2 rounded-xl border border-purple-500/40 bg-purple-950/25 p-3 text-center">
                <div className="font-bold text-purple-200">全局缓存感知网关</div>
                <div className="text-[11px] text-zinc-400 mt-1">
                  查询全局 Radix 树前缀位置路由请求
                </div>
              </div>
              <div className="md:col-span-1 flex justify-center text-zinc-500">
                <ArrowRight className="w-4 h-4" />
              </div>
              <div className="md:col-span-3 rounded-xl border border-sky-500/50 bg-sky-950/25 p-3">
                <div className="font-bold text-sky-200">Prefill 专用 GPU 池</div>
                <div className="text-[11px] text-zinc-300 mt-1">
                  Compute-Bound 优化 · 满载跑 GEMM 算出首字与每层 KV 块
                </div>
              </div>
              <div className="md:col-span-2 rounded-lg border border-dashed border-amber-400/60 bg-amber-950/20 p-2 text-center font-mono text-[11px] text-amber-200">
                ⚡ GPUDirect RDMA
                <div className="text-[10px] opacity-80">
                  {rdmaGbps}Gbps 按层零拷贝推 KV
                </div>
              </div>
              <div className="md:col-span-3 rounded-xl border border-emerald-500/50 bg-emerald-950/25 p-3">
                <div className="font-bold text-emerald-200">Decode 专用 GPU 池</div>
                <div className="text-[11px] text-zinc-300 mt-1">
                  Memory-Bound 优化 · 超大 Batch PagedAttention 稳定低抖动流式吐字
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-4 text-xs text-amber-100">
              所有请求涌入同一批混部实例：当突发大量 32K RAG 请求进入时，实例被迫切出大片算力做 Prefill，同卡正在生成的数十个实时对话 Decode 步间延迟飙升至 145ms。
            </div>
          )}
        </div>

        {/* Bottom: Interactive Bridge Star Map to the 4 Black Books */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4 space-y-3.5">
          <div className="flex items-center gap-2 text-xs font-bold text-zinc-100">
            <BookOpen className="w-4 h-4 text-amber-400" />
            <span>点击任一推理引擎核心模块，点亮它背后的“计算机四大黑皮书”底层武器：</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {STAR_MAP.map((node) => {
              const active = node.id === activeStar.id;
              return (
                <button
                  key={node.id}
                  onClick={() => setSelectedStarId(node.id)}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                    active
                      ? 'border-amber-400 bg-amber-500/20 text-amber-100 shadow-md'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {node.engineTech}
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 pb-2.5">
              <span className="text-sm font-bold text-zinc-100">
                {activeStar.engineTech}
              </span>
              <span className="text-xs font-mono text-amber-300">
                代表系统：{activeStar.repFramework}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeStar.books.map((b, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                        bookBadgeStyle[b.book]
                      }`}
                    >
                      黑皮书 · {b.book}
                    </span>
                    <span className="text-xs font-semibold text-zinc-200">
                      {b.topic}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    {b.whyEssential}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </VisualizerShell>
  );
};
