import React, { useState } from 'react';
import { VisualizerShell } from '../shell/VisualizerShell';
import { GitBranch, Zap, Trash2, FastForward } from '../icons';

interface RadixNode {
  id: string;
  label: string;
  tokensCount: number;
  parentId: string | null;
  refCount: number;
  lastUsedTick: number;
  status: 'cached' | 'hit' | 'new' | 'evicted';
}

const INITIAL_TREE: RadixNode[] = [
  {
    id: 'root',
    label: '[ROOT]',
    tokensCount: 0,
    parentId: null,
    refCount: 1,
    lastUsedTick: 1,
    status: 'cached',
  },
  {
    id: 'sys',
    label: 'System: 你是资深代码助手 (512 tok)',
    tokensCount: 512,
    parentId: 'root',
    refCount: 0,
    lastUsedTick: 1,
    status: 'hit',
  },
  {
    id: 'doc-auth',
    label: 'Repo 上下文: auth.py 源码 (2048 tok)',
    tokensCount: 2048,
    parentId: 'sys',
    refCount: 0,
    lastUsedTick: 1,
    status: 'new',
  },
  {
    id: 'q1',
    label: 'Turn 1: JWT 鉴权流程在哪？+ 回答 (320 tok)',
    tokensCount: 320,
    parentId: 'doc-auth',
    refCount: 0,
    lastUsedTick: 1,
    status: 'new',
  },
];

interface FsmSegment {
  text: string;
  mode: 'jump' | 'llm';
  reason: string;
  tokenCount: number;
}

const JSON_FSM_SEGMENTS: FsmSegment[] = [
  {
    text: '{"city": "',
    mode: 'jump',
    reason: 'JSON Schema 固定键名与引号，DFA 只有唯一出边，直接压缩跳跃写入 4 个 Token，0 次模型调用！',
    tokenCount: 4,
  },
  {
    text: 'Hangzhou',
    mode: 'llm',
    reason: '字符串值存在多种可能分支，调用大模型前向传播 + 词表合法字符 Mask 采样。',
    tokenCount: 2,
  },
  {
    text: '", "score": ',
    mode: 'jump',
    reason: '闭合引号、逗号与下一个必填字段名完全确定，再次触发 Jump-Forward 快进 4 个 Token！',
    tokenCount: 4,
  },
  {
    text: '98',
    mode: 'llm',
    reason: '数值分支点：通过编译好的正则数字状态机掩码约束 Logits，仅允许数字 Token 采样。',
    tokenCount: 1,
  },
  {
    text: '}',
    mode: 'jump',
    reason: '对象末尾闭合花括号唯一确定，自动机直接补齐并到达终态 ACCEPT！',
    tokenCount: 1,
  },
];

export const SglangRadixFsmVisualizer: React.FC = () => {
  const [subTab, setSubTab] = useState<'radix' | 'fsm'>('radix');
  const [nodes, setNodes] = useState<RadixNode[]>(INITIAL_TREE);
  const [tick, setTick] = useState(2);
  const [lastSavedTokens, setLastSavedTokens] = useState(512);
  const [lastComputedTokens, setLastComputedTokens] = useState(2368);
  const [commentary, setCommentary] = useState(
    '初始状态：请求 1 结束后，SGLang 并未像传统引擎那样销毁 KV Cache，而是将 [System -> auth.py -> Turn 1] 挂在显存基数树（Radix Tree）中待命。点击上方按钮发送后续多轮或同模板请求！'
  );

  // FSM sub-tab state
  const [fsmStep, setFsmStep] = useState(4);
  const [enableJumpForward, setEnableJumpForward] = useState(true);

  const sendAgentTurn2 = () => {
    const nextTick = tick + 1;
    setTick(nextTick);
    setNodes((prev) => {
      const cleaned: RadixNode[] = prev
        .filter((n) => n.status !== 'evicted')
        .map((n) => {
          if (n.id === 'sys' || n.id === 'doc-auth' || n.id === 'q1') {
            return { ...n, status: 'hit', lastUsedTick: nextTick };
          }
          return { ...n, status: 'cached' };
        });
      if (!cleaned.some((n) => n.id === 'q2')) {
        cleaned.push({
          id: 'q2',
          label: 'Turn 2 追问: 帮我修复过期刷新 Bug (180 tok)',
          tokensCount: 180,
          parentId: 'q1',
          refCount: 0,
          lastUsedTick: nextTick,
          status: 'new',
        });
      }
      return cleaned;
    });
    setLastSavedTokens(512 + 2048 + 320);
    setLastComputedTokens(180);
    setCommentary(
      '⚡ 多轮对话 / Agent 工具循环大命中！沿着 Radix Tree 一路向下匹配，[System + auth.py + Turn 1] 共 2,880 个 Token 的 KV Cache 100% 现成命中（绿色高亮），仅需对新增的 180 个 Token 做 Prefill，首字延迟降低 94%！'
    );
  };

  const sendBranchDocB = () => {
    const nextTick = tick + 1;
    setTick(nextTick);
    setNodes((prev) => {
      const cleaned: RadixNode[] = prev
        .filter((n) => n.status !== 'evicted')
        .map((n) =>
          n.id === 'sys'
            ? { ...n, status: 'hit', lastUsedTick: nextTick }
            : { ...n, status: 'cached' }
        );
      if (!cleaned.some((n) => n.id === 'doc-pay')) {
        cleaned.push({
          id: 'doc-pay',
          label: '分支分裂: payment.py 源码 + 提问 (1500 tok)',
          tokensCount: 1500,
          parentId: 'sys',
          refCount: 0,
          lastUsedTick: nextTick,
          status: 'new',
        });
      }
      return cleaned;
    });
    setLastSavedTokens(512);
    setLastComputedTokens(1500);
    setCommentary(
      '🌿 前缀树自动分叉：新用户查询另一份文件 payment.py，Radix Tree 自动识别公共前缀 [System (512 tok)] 直接复用，并在该节点下分叉挂载新子树 [payment.py]！'
    );
  };

  const triggerLruEvict = () => {
    setNodes((prev) => {
      const active = prev.filter((n) => n.status !== 'evicted');
      // Find leaf nodes (nodes that are not parentId of any active node)
      const parentIds = new Set(active.map((n) => n.parentId).filter(Boolean));
      const leaves = active.filter(
        (n) => n.id !== 'root' && !parentIds.has(n.id) && n.refCount === 0
      );
      if (leaves.length === 0) return prev;
      leaves.sort((a, b) => a.lastUsedTick - b.lastUsedTick);
      const victim = leaves[0];
      setCommentary(
        `🧹 LRU 叶子驱逐：显存池吃紧！RadixCache 扫描引用计数 ref=0 的叶子节点，挑出最久未访问的「${victim.label}」回收其物理 KV 页，而高频共享的上层躯干节点 [System / auth.py] 安然无恙！`
      );
      return active.map((n) =>
        n.id === victim.id ? { ...n, status: 'evicted' } : n
      );
    });
  };

  const resetAll = () => {
    setNodes(INITIAL_TREE);
    setTick(2);
    setLastSavedTokens(512);
    setLastComputedTokens(2368);
    setFsmStep(4);
    setCommentary('已重置回初始基数树状态。');
  };

  const hitRatePct = Math.round(
    (lastSavedTokens / Math.max(1, lastSavedTokens + lastComputedTokens)) * 100
  );

  // FSM metrics
  const visibleSegments = JSON_FSM_SEGMENTS.slice(0, fsmStep + 1);
  const totalJsonTokens = visibleSegments.reduce((s, x) => s + x.tokenCount, 0);
  const forwardCalls = visibleSegments.reduce(
    (s, x) =>
      s + (enableJumpForward ? (x.mode === 'llm' ? x.tokenCount : 0) : x.tokenCount),
    0
  );

  return (
    <VisualizerShell
      title="沙盒 0.4：SGLang 双核引擎 —— RadixAttention 基数树缓存 & 压缩有限状态机 (FSM)"
      subtitle="体验跨请求自动前缀树复用与编译期 DFA 跳跃解码（Jump-Forward）"
      onReset={resetAll}
      stepCommentary={
        subTab === 'radix'
          ? commentary
          : `${JSON_FSM_SEGMENTS[fsmStep].reason}`
      }
      controls={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSubTab('radix')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                subTab === 'radix'
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              核心一：RadixAttention 前缀树缓存
            </button>
            <button
              onClick={() => setSubTab('fsm')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                subTab === 'fsm'
                  ? 'bg-purple-500/20 border-purple-400 text-purple-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              核心二：压缩 FSM 结构化跳跃解码
            </button>
          </div>

          {subTab === 'radix' ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={sendAgentTurn2}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/60 hover:bg-emerald-500/30 text-emerald-200 text-xs font-semibold transition cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                发送第 2 轮 Agent 追问
              </button>
              <button
                onClick={sendBranchDocB}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/60 hover:bg-sky-500/30 text-sky-200 text-xs font-semibold transition cursor-pointer"
              >
                <GitBranch className="w-3.5 h-3.5" />
                插入同 System 新文档分支
              </button>
              <button
                onClick={triggerLruEvict}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/50 hover:bg-rose-500/25 text-rose-200 text-xs font-semibold transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                模拟显存满 · LRU 驱逐叶子
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setEnableJumpForward((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  enableJumpForward
                    ? 'bg-purple-500/20 border-purple-400 text-purple-200'
                    : 'bg-zinc-900 border-zinc-700 text-zinc-300'
                }`}
              >
                <FastForward className="w-3.5 h-3.5" />
                {enableJumpForward
                  ? '✓ 已开启 Jump-Forward 状态机快进'
                  : '✕ 关闭快进 (传统逐词 Decode)'}
              </button>
            </div>
          )}
        </div>
      }
      metrics={
        subTab === 'radix'
          ? [
              {
                label: '最近请求前缀命中 Token',
                value: `${lastSavedTokens} tok`,
                subtext: '直接复用显存树节点 KV',
                tone: 'good',
              },
              {
                label: '实际需新算 Prefill',
                value: `${lastComputedTokens} tok`,
                subtext: '仅计算树上未命中的增量后缀',
                tone: 'accent',
              },
              {
                label: '本次 Prefill 算力节省率',
                value: `${hitRatePct}%`,
                subtext: hitRatePct > 70 ? 'TTFT 接近零延迟!' : '共享系统提示词',
                tone: hitRatePct > 50 ? 'good' : 'warn',
              },
              {
                label: '树中驻留活跃节点数',
                value: `${nodes.filter((n) => n.status !== 'evicted').length - 1} 个`,
                subtext: '每个节点映射一串 Paged 物理块',
                tone: 'default',
              },
            ]
          : [
              {
                label: '已输出 JSON Token 总数',
                value: `${totalJsonTokens} Tokens`,
                subtext: '100% 严格符合 Schema 语法',
                tone: 'default',
              },
              {
                label: '实际大模型 Decode 调用次数',
                value: `${forwardCalls} 次`,
                subtext: enableJumpForward
                  ? `跳过了 ${totalJsonTokens - forwardCalls} 次冗余大模型前向!`
                  : '每个标点符号都在空跑几十亿参数',
                tone: enableJumpForward ? 'good' : 'bad',
              },
              {
                label: '结构化解码加速比',
                value: `${(totalJsonTokens / Math.max(1, forwardCalls)).toFixed(1)}x`,
                subtext: '固定格式越长，压缩 DFA 越快',
                tone: enableJumpForward ? 'good' : 'warn',
              },
              {
                label: '底层编译原理武器',
                value: 'Regex → 最小化 DFA',
                subtext: '压缩单出边链为一条超边',
                tone: 'accent',
              },
            ]
      }
    >
      {subTab === 'radix' ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-zinc-200">
              GPU 显存 Radix Tree 拓扑结构（边代表一段 Token 序列及对应的物理 KV 页列表）
            </span>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="text-emerald-300">● 绿色 = 本次前缀命中复用</span>
              <span className="text-sky-300">● 蓝色 = 本次新增写入子树</span>
              <span className="text-rose-400">● 虚线 = 已被 LRU 回收释放</span>
            </div>
          </div>

          {/* Hierarchical Tree Indented Rendering */}
          <div className="space-y-2 pt-1">
            {nodes
              .filter((n) => n.id !== 'root')
              .map((node) => {
                // Compute depth
                let depth = 0;
                let currParent = node.parentId;
                while (currParent && currParent !== 'root') {
                  depth++;
                  const pObj = nodes.find((x) => x.id === currParent);
                  currParent = pObj ? pObj.parentId : null;
                }

                const styleByStatus =
                  node.status === 'hit'
                    ? 'border-emerald-400 bg-emerald-950/35 text-emerald-100 shadow-sm shadow-emerald-950'
                    : node.status === 'new'
                    ? 'border-sky-400 bg-sky-950/35 text-sky-100'
                    : node.status === 'evicted'
                    ? 'border-rose-500/40 border-dashed bg-rose-950/15 text-zinc-500 line-through'
                    : 'border-zinc-700 bg-zinc-950/80 text-zinc-300';

                return (
                  <div
                    key={node.id}
                    style={{ marginLeft: `${depth * 28}px` }}
                    className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 transition-all ${styleByStatus}`}
                  >
                    <div className="flex items-center gap-2 text-xs font-mono">
                      <span className="text-zinc-500">└─</span>
                      <span className="font-semibold">{node.label}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-mono">
                      <span className="px-2 py-0.5 rounded bg-zinc-900/80 border border-zinc-800 text-zinc-300">
                        LRU_tick={node.lastUsedTick}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-bold ${
                          node.status === 'hit'
                            ? 'bg-emerald-500 text-zinc-950'
                            : node.status === 'new'
                            ? 'bg-sky-500 text-zinc-950'
                            : node.status === 'evicted'
                            ? 'bg-rose-500/30 text-rose-300'
                            : 'bg-zinc-800 text-zinc-400'
                        }`}
                      >
                        {node.status === 'hit'
                          ? '⚡ 零算力命中'
                          : node.status === 'new'
                          ? '+ 新算挂载'
                          : node.status === 'evicted'
                          ? '已驱逐释放'
                          : '显存驻留中'}
                      </span>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-zinc-200">
              点击任意状态机片段，查看 SGLang 如何把编译期 DFA 单路径压缩为 Jump-Forward：
            </span>
            <div className="flex gap-1.5">
              {JSON_FSM_SEGMENTS.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setFsmStep(idx)}
                  className={`px-2.5 py-1 rounded text-xs font-mono border cursor-pointer ${
                    idx <= fsmStep
                      ? 'bg-purple-500/25 border-purple-400 text-purple-200'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-500'
                  }`}
                >
                  状态 S{idx}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
            {JSON_FSM_SEGMENTS.map((seg, idx) => {
              const active = idx <= fsmStep;
              const isJump = seg.mode === 'jump' && enableJumpForward;
              return (
                <button
                  key={idx}
                  onClick={() => setFsmStep(idx)}
                  className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                    !active
                      ? 'opacity-35 border-zinc-800 bg-zinc-950'
                      : isJump
                      ? 'border-purple-400 bg-purple-950/35 text-purple-100'
                      : 'border-amber-400/70 bg-amber-950/25 text-amber-100'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono mb-1.5">
                    <span>S{idx} → S{idx + 1}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold ${
                        isJump
                          ? 'bg-purple-400 text-zinc-950'
                          : 'bg-amber-500/30 text-amber-200'
                      }`}
                    >
                      {isJump ? `⚡ 跳跃 ${seg.tokenCount} 词` : `LLM 采样×${seg.tokenCount}`}
                    </span>
                  </div>
                  <div className="font-mono text-sm font-bold bg-zinc-950/80 rounded px-2 py-1.5 border border-zinc-800">
                    {seg.text}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-3 font-mono text-xs text-zinc-300">
            <span className="text-zinc-500 mr-2">当前输出流:</span>
            {visibleSegments.map((seg, i) => (
              <span
                key={i}
                className={
                  seg.mode === 'jump' && enableJumpForward
                    ? 'text-purple-300 underline decoration-purple-500/60 decoration-dashed'
                    : 'text-amber-300 font-bold'
                }
              >
                {seg.text}
              </span>
            ))}
          </div>
        </div>
      )}
    </VisualizerShell>
  );
};
