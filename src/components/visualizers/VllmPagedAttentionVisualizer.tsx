import React, { useState } from 'react';
import { VisualizerShell } from '../shell/VisualizerShell';
import { GitFork, Plus, Trash2, Edit3 } from '../icons';

const BLOCK_SIZE = 4;
const TOTAL_PHYSICAL_BLOCKS = 12;

interface PhysicalBlock {
  id: number;
  tokens: string[];
  refCount: number;
  ownerHint: string;
}

interface SequenceState {
  id: string;
  name: string;
  color: 'amber' | 'sky' | 'purple';
  tokens: string[];
  blockTable: number[]; // logical block idx -> physical block id
}

interface EngineSnapshot {
  blocks: PhysicalBlock[];
  sequences: SequenceState[];
  commentary: string;
}

const SAMPLE_WORDS_A = ['深度', '解析', '分页', '注意', '力机', '制原', '理！', '<EOS>'];
const SAMPLE_WORDS_B = ['你好', '请帮', '我写', '一段', '快速', '排序'];
const FORK_DIVERGE_WORDS = ['方案B', '采样', '高分', '路径'];

const createInitialSnapshot = (): EngineSnapshot => {
  const blocks: PhysicalBlock[] = Array.from(
    { length: TOTAL_PHYSICAL_BLOCKS },
    (_, i) => ({
      id: i,
      tokens: [],
      refCount: 0,
      ownerHint: '',
    })
  );
  // Allocate non-contiguous blocks 3 and 7 for Req A initial prompt (6 tokens -> 2 blocks!)
  blocks[3] = {
    id: 3,
    tokens: ['系统', '提示', '词:', '解释'],
    refCount: 1,
    ownerHint: 'Req-A',
  };
  blocks[7] = {
    id: 7,
    tokens: ['vLLM', '核心'],
    refCount: 1,
    ownerHint: 'Req-A',
  };

  // Allocate block 1 for Req B initial prompt (3 tokens -> 1 block)
  blocks[1] = {
    id: 1,
    tokens: ['用户:', '写个'],
    refCount: 1,
    ownerHint: 'Req-B',
  };

  return {
    blocks,
    sequences: [
      {
        id: 'req-a',
        name: 'Req-A (主序列)',
        color: 'amber',
        tokens: ['系统', '提示', '词:', '解释', 'vLLM', '核心'],
        blockTable: [3, 7],
      },
      {
        id: 'req-b',
        name: 'Req-B (并发请求)',
        color: 'sky',
        tokens: ['用户:', '写个'],
        blockTable: [1],
      },
    ],
    commentary:
      '初始状态：物理显存被切为固定大小 (Block Size = 4 Tokens) 的页块。注意 Req-A 的两个逻辑块分别映射到非连续物理块 #3 和 #7，中间插着 Req-B 的物理块 #1，无需任何连续大块预留！',
  };
};

const cloneSnapshot = (snap: EngineSnapshot): EngineSnapshot => ({
  blocks: snap.blocks.map((b) => ({ ...b, tokens: [...b.tokens] })),
  sequences: snap.sequences.map((s) => ({
    ...s,
    tokens: [...s.tokens],
    blockTable: [...s.blockTable],
  })),
  commentary: snap.commentary,
});

export const VllmPagedAttentionVisualizer: React.FC = () => {
  const [history, setHistory] = useState<EngineSnapshot[]>([
    createInitialSnapshot(),
  ]);
  const [cursor, setCursor] = useState(0);
  const [wordCursor, setWordCursor] = useState({ a: 0, b: 0, fork: 0 });
  const [viewMode, setViewMode] = useState<'paged' | 'contiguous'>('paged');

  const current = history[cursor];

  const pushSnapshot = (next: EngineSnapshot) => {
    const sliced = history.slice(0, cursor + 1);
    setHistory([...sliced, next]);
    setCursor(sliced.length);
  };

  const findFreeBlock = (blocks: PhysicalBlock[]): number => {
    // Pick pseudo-scattered free block to highlight non-contiguous allocation
    const order = [5, 0, 9, 2, 11, 4, 8, 6, 10, 1, 3, 7];
    for (const idx of order) {
      if (blocks[idx].refCount === 0) return idx;
    }
    return -1;
  };

  const appendTokenToSeq = (seqId: string, newToken: string) => {
    const next = cloneSnapshot(current);
    const seq = next.sequences.find((s) => s.id === seqId);
    if (!seq) return;

    const lastLogicalIdx = seq.blockTable.length - 1;
    const lastPhysId = seq.blockTable[lastLogicalIdx];
    const lastPhysBlock = next.blocks[lastPhysId];

    // Case 1: Last block has space AND refCount === 1 -> append in-place!
    if (lastPhysBlock.tokens.length < BLOCK_SIZE && lastPhysBlock.refCount === 1) {
      lastPhysBlock.tokens.push(newToken);
      seq.tokens.push(newToken);
      next.commentary = `向 ${seq.name} 追加 "${newToken}"：逻辑块 #${lastLogicalIdx} 对应的物理块 #${lastPhysId} 尚有余位且独占 (ref=1)，直接原地写入槽位 (${lastPhysBlock.tokens.length}/${BLOCK_SIZE})。`;
      pushSnapshot(next);
      return;
    }

    // Case 2: Last block has space BUT refCount > 1 -> COPY-ON-WRITE!
    if (lastPhysBlock.tokens.length < BLOCK_SIZE && lastPhysBlock.refCount > 1) {
      const freeId = findFreeBlock(next.blocks);
      if (freeId === -1) {
        next.commentary = '⚠ 物理显存池已满！需触发 Preemption (抢占换出到 CPU 或重算)。';
        pushSnapshot(next);
        return;
      }
      lastPhysBlock.refCount -= 1;
      next.blocks[freeId] = {
        id: freeId,
        tokens: [...lastPhysBlock.tokens, newToken],
        refCount: 1,
        ownerHint: seq.name.split(' ')[0],
      };
      seq.blockTable[lastLogicalIdx] = freeId;
      seq.tokens.push(newToken);
      next.commentary = `🔥 触发 Copy-on-Write (写时复制)！物理块 #${lastPhysId} 正被多个分支共享 (原 ref=${
        lastPhysBlock.refCount + 1
      })。${seq.name} 写入差异词 "${newToken}" 时，无需拷贝整个长前缀，仅复制这最后一个未满块到新物理块 #${freeId} 并更新页表，前序块继续零拷贝共享！`;
      pushSnapshot(next);
      return;
    }

    // Case 3: Current block is full (4/4 tokens) -> Allocate brand new physical block on demand
    const freeId = findFreeBlock(next.blocks);
    if (freeId === -1) {
      next.commentary = '⚠ 物理显存块已耗尽 (OOM)！试着先释放一个已完成的请求回收显存页。';
      pushSnapshot(next);
      return;
    }
    next.blocks[freeId] = {
      id: freeId,
      tokens: [newToken],
      refCount: 1,
      ownerHint: seq.name.split(' ')[0],
    };
    seq.blockTable.push(freeId);
    seq.tokens.push(newToken);
    next.commentary = `按需分页分配：${seq.name} 的上一个块已满 (4/4)，从空闲池弹出非连续物理块 #${freeId} 挂载到页表末尾，仅产生极小的尾部内部碎片！`;
    pushSnapshot(next);
  };

  const handleForkReqA = () => {
    const next = cloneSnapshot(current);
    if (next.sequences.some((s) => s.id === 'req-a-fork')) {
      next.commentary = '已存在并行采样分支 Req-A2，请点击“分支写入新词”体验 Copy-on-Write！';
      pushSnapshot(next);
      return;
    }
    const reqA = next.sequences.find((s) => s.id === 'req-a');
    if (!reqA) return;

    reqA.blockTable.forEach((pid) => {
      next.blocks[pid].refCount += 1;
    });

    next.sequences.push({
      id: 'req-a-fork',
      name: 'Req-A2 (Fork 采样分支)',
      color: 'purple',
      tokens: [...reqA.tokens],
      blockTable: [...reqA.blockTable],
    });
    next.commentary = `⑂ 并行采样 / Beam Search Fork：Req-A2 直接复制 Req-A 的页表 [${reqA.blockTable.join(
      ', '
    )}]，对应物理块引用计数 ref_count 变为 2！0 字节 KV 拷贝，瞬间省下一半前缀显存！`;
    pushSnapshot(next);
  };

  const handleFreeReqB = () => {
    const next = cloneSnapshot(current);
    const idx = next.sequences.findIndex((s) => s.id === 'req-b');
    if (idx === -1) return;
    const seq = next.sequences[idx];
    seq.blockTable.forEach((pid) => {
      next.blocks[pid].refCount = Math.max(0, next.blocks[pid].refCount - 1);
      if (next.blocks[pid].refCount === 0) {
        next.blocks[pid].tokens = [];
        next.blocks[pid].ownerHint = '';
      }
    });
    next.sequences.splice(idx, 1);
    next.commentary = `请求结束回收：Req-B 的页表释放物理块 [${seq.blockTable.join(
      ', '
    )}]，引用计数归零后立即回到全局空闲页池，供任意其他请求无缝复用，外部碎片永远为 0！`;
    pushSnapshot(next);
  };

  const usedBlocks = current.blocks.filter((b) => b.refCount > 0).length;
  const totalStoredTokens = current.blocks.reduce(
    (acc, b) => acc + (b.refCount > 0 ? b.tokens.length : 0),
    0
  );
  const logicalTokenSum = current.sequences.reduce(
    (acc, s) => acc + s.tokens.length,
    0
  );
  const pagedEfficiency =
    usedBlocks > 0
      ? Math.round((logicalTokenSum / (usedBlocks * BLOCK_SIZE)) * 100)
      : 100;

  return (
    <VisualizerShell
      title="沙盒 0.3：vLLM PagedAttention 虚拟显存页表与 Copy-on-Write 模拟器"
      subtitle="亲手操作按需分页分配、Fork 引用计数共享、写时复制分叉与零碎片回收"
      currentStep={cursor}
      totalSteps={history.length}
      onStepBack={() => setCursor((c) => Math.max(0, c - 1))}
      onStepForward={() => setCursor((c) => Math.min(history.length - 1, c + 1))}
      onReset={() => {
        setHistory([createInitialSnapshot()]);
        setCursor(0);
        setWordCursor({ a: 0, b: 0, fork: 0 });
      }}
      stepCommentary={current.commentary}
      controls={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                const w = SAMPLE_WORDS_A[wordCursor.a % SAMPLE_WORDS_A.length];
                setWordCursor((p) => ({ ...p, a: p.a + 1 }));
                appendTokenToSeq('req-a', w);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/60 hover:bg-amber-500/30 text-amber-200 text-xs font-semibold transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Req-A 吐 1 个新词
            </button>

            <button
              onClick={handleForkReqA}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500/20 border border-purple-400/60 hover:bg-purple-500/30 text-purple-200 text-xs font-semibold transition cursor-pointer"
            >
              <GitFork className="w-3.5 h-3.5" />
              Fork 并行采样 (共享页)
            </button>

            {current.sequences.some((s) => s.id === 'req-a-fork') && (
              <button
                onClick={() => {
                  const w =
                    FORK_DIVERGE_WORDS[
                      wordCursor.fork % FORK_DIVERGE_WORDS.length
                    ];
                  setWordCursor((p) => ({ ...p, fork: p.fork + 1 }));
                  appendTokenToSeq('req-a-fork', w);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-fuchsia-500/20 border border-fuchsia-400 hover:bg-fuchsia-500/30 text-fuchsia-200 text-xs font-semibold transition cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                分支写入差异词 (触发 COW!)
              </button>
            )}

            {current.sequences.some((s) => s.id === 'req-b') && (
              <>
                <button
                  onClick={() => {
                    const w =
                      SAMPLE_WORDS_B[wordCursor.b % SAMPLE_WORDS_B.length];
                    setWordCursor((p) => ({ ...p, b: p.b + 1 }));
                    appendTokenToSeq('req-b', w);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/60 hover:bg-sky-500/30 text-sky-200 text-xs font-semibold transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Req-B 吐词
                </button>
                <button
                  onClick={handleFreeReqB}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/40 hover:bg-rose-500/25 text-rose-200 text-xs font-medium transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  结束并回收 Req-B
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 rounded-lg bg-zinc-950 p-1 border border-zinc-800 text-xs">
            <button
              onClick={() => setViewMode('paged')}
              className={`px-2.5 py-1 rounded cursor-pointer transition ${
                viewMode === 'paged'
                  ? 'bg-emerald-500/20 text-emerald-300 font-semibold'
                  : 'text-zinc-400'
              }`}
            >
              PagedAttention 视图
            </button>
            <button
              onClick={() => setViewMode('contiguous')}
              className={`px-2.5 py-1 rounded cursor-pointer transition ${
                viewMode === 'contiguous'
                  ? 'bg-rose-500/20 text-rose-300 font-semibold'
                  : 'text-zinc-400'
              }`}
            >
              对比：传统连续预分配
            </button>
          </div>
        </div>
      }
      metrics={[
        {
          label: '物理显存池占用',
          value: `${usedBlocks} / ${TOTAL_PHYSICAL_BLOCKS} 块`,
          subtext: `每块固定 ${BLOCK_SIZE} Tokens`,
          tone: usedBlocks >= TOTAL_PHYSICAL_BLOCKS ? 'bad' : 'default',
        },
        {
          label: '逻辑承载 vs 物理实存',
          value: `${logicalTokenSum} vs ${totalStoredTokens} 词`,
          subtext:
            logicalTokenSum > totalStoredTokens
              ? `共享省下 ${logicalTokenSum - totalStoredTokens} 词显存!`
              : '按需逐块增长',
          tone: logicalTokenSum > totalStoredTokens ? 'good' : 'accent',
        },
        {
          label: 'Paged 等效显存有效率',
          value: `${pagedEfficiency}%`,
          subtext: '外部碎片 0%，仅末尾未满块极小空隙',
          tone: 'good',
        },
        {
          label: '若用传统连续预留 (Max=16)',
          value: `${Math.round(
            (logicalTokenSum / (current.sequences.length * 16)) * 100
          )}%`,
          subtext: `${current.sequences.length} 条序列将强占 ${
            current.sequences.length * 4
          } 块连续显存`,
          tone: 'bad',
        },
      ]}
    >
      {viewMode === 'contiguous' ? (
        <div className="rounded-xl border border-rose-500/30 bg-zinc-900/80 p-4 space-y-4">
          <div className="text-xs text-rose-200 font-semibold">
            ❌ 传统连续显存预分配（Contiguous KV Cache）灾难现场：每条请求一来就按最大长度（假设 16 Tokens = 4 块）死死圈地！
          </div>
          <div className="space-y-3">
            {current.sequences.map((seq) => (
              <div key={seq.id} className="space-y-1">
                <div className="text-xs font-semibold text-zinc-300 flex justify-between">
                  <span>{seq.name}（必须独占一整段连续显存地址）</span>
                  <span className="text-rose-300 font-mono">
                    已用 {seq.tokens.length}/16 槽位（浪费 {16 - seq.tokens.length} 个预留空洞）
                  </span>
                </div>
                <div className="grid grid-cols-16 gap-1">
                  {Array.from({ length: 16 }, (_, idx) => {
                    const tok = seq.tokens[idx];
                    return (
                      <div
                        key={idx}
                        className={`h-9 rounded border flex items-center justify-center text-[10px] font-mono ${
                          tok
                            ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
                            : 'border-rose-500/30 border-dashed bg-rose-950/30 text-rose-400/60'
                        }`}
                      >
                        {tok || '空洞'}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="text-xs text-zinc-400">
            更糟的是：即使两个并行分支前缀 100% 相同，连续内存也无法只共享前半段、在后半段各自生长，只能完完整整复制两份！切回上方「PagedAttention 视图」看看操作系统分页思想如何破局。
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Logical Blocks & Block Tables per Sequence */}
          <div className="lg:col-span-6 space-y-3">
            <div className="text-xs font-bold text-zinc-200">
              ① 序列逻辑视图 & Block Table（页表映射）
            </div>
            {current.sequences.map((seq) => {
              const badgeColor =
                seq.color === 'amber'
                  ? 'border-amber-500/40 bg-amber-950/20'
                  : seq.color === 'purple'
                  ? 'border-purple-500/40 bg-purple-950/20'
                  : 'border-sky-500/40 bg-sky-950/20';

              return (
                <div
                  key={seq.id}
                  className={`rounded-xl border p-3.5 space-y-2.5 ${badgeColor}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-zinc-100">
                      {seq.name}
                    </span>
                    <span className="text-[11px] font-mono text-zinc-400">
                      共 {seq.tokens.length} Tokens · {seq.blockTable.length} 逻辑页
                    </span>
                  </div>

                  {/* Block Table Rows */}
                  <div className="space-y-1.5">
                    {seq.blockTable.map((physId, logicalIdx) => {
                      const slice = seq.tokens.slice(
                        logicalIdx * BLOCK_SIZE,
                        (logicalIdx + 1) * BLOCK_SIZE
                      );
                      const shared = current.blocks[physId]?.refCount > 1;
                      return (
                        <div
                          key={logicalIdx}
                          className="flex items-center justify-between gap-2 rounded-lg bg-zinc-950/80 border border-zinc-800 px-2.5 py-1.5 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] text-zinc-400">
                              逻辑页 L{logicalIdx}
                            </span>
                            <div className="flex gap-1">
                              {Array.from({ length: BLOCK_SIZE }, (_, ti) => (
                                <span
                                  key={ti}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                                    slice[ti]
                                      ? 'bg-zinc-800 text-zinc-100'
                                      : 'bg-zinc-900 text-zinc-600 border border-dashed border-zinc-800'
                                  }`}
                                >
                                  {slice[ti] || '·'}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px]">
                            <span className="text-zinc-500">→</span>
                            <span
                              className={`px-2 py-0.5 rounded font-bold ${
                                shared
                                  ? 'bg-purple-500/25 border border-purple-400 text-purple-200'
                                  : 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300'
                              }`}
                            >
                              物理块 #{physId}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: Non-contiguous Physical GPU HBM Block Pool */}
          <div className="lg:col-span-6">
            <div className="text-xs font-bold text-zinc-200 mb-3">
              ② GPU 物理显存池 (Physical KV Cache Blocks · 非连续散列存放)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {current.blocks.map((blk) => {
                const isFree = blk.refCount === 0;
                const isShared = blk.refCount > 1;
                return (
                  <div
                    key={blk.id}
                    className={`rounded-xl border p-2.5 transition-all ${
                      isFree
                        ? 'border-zinc-800/80 bg-zinc-900/30 opacity-55'
                        : isShared
                        ? 'border-purple-400 bg-purple-950/30 shadow-md shadow-purple-950/40'
                        : 'border-emerald-500/50 bg-emerald-950/20'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono mb-2">
                      <span className="font-bold text-zinc-200">
                        Phys #{blk.id}
                      </span>
                      <span
                        className={`px-1.5 py-0.2 rounded text-[10px] ${
                          isFree
                            ? 'bg-zinc-800 text-zinc-500'
                            : isShared
                            ? 'bg-purple-500 text-zinc-950 font-bold'
                            : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {isFree ? 'FREE' : `ref=${blk.refCount}`}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {Array.from({ length: BLOCK_SIZE }, (_, slotIdx) => {
                        const tok = blk.tokens[slotIdx];
                        return (
                          <div
                            key={slotIdx}
                            className={`h-6 rounded flex items-center justify-center text-[10px] font-mono truncate px-1 ${
                              tok
                                ? 'bg-zinc-800 text-zinc-100 border border-zinc-700'
                                : 'bg-zinc-950/60 text-zinc-600 border border-dashed border-zinc-800'
                            }`}
                          >
                            {tok || '空'}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </VisualizerShell>
  );
};
