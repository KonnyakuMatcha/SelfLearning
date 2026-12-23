import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Cpu,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Flame,
  Lightbulb,
  Layers,
  ExternalLink,
  Menu,
  X,
  Compass,
  Clock,
} from './components/icons';
import { INFERENCE_LESSONS } from './data/inferenceLessons';
import { BLACK_BOOK_MODULES } from './data/blackBooksRoadmap';
import { KvRooflineVisualizer } from './components/visualizers/KvRooflineVisualizer';
import { ContinuousBatchingVisualizer } from './components/visualizers/ContinuousBatchingVisualizer';
import { VllmPagedAttentionVisualizer } from './components/visualizers/VllmPagedAttentionVisualizer';
import { SglangRadixFsmVisualizer } from './components/visualizers/SglangRadixFsmVisualizer';
import { StrataThreeTierVisualizer } from './components/visualizers/StrataThreeTierVisualizer';
import { PdDisaggregationVisualizer } from './components/visualizers/PdDisaggregationVisualizer';
import { CodeWalkthrough } from './components/shell/CodeWalkthrough';
import { MiniLabCard } from './components/shell/MiniLabCard';
import type { VisualizerId } from './types/course';

const STORAGE_KEY = 'selflearning_completed_labs_v1';

const renderVisualizer = (id: VisualizerId) => {
  switch (id) {
    case 'kv-roofline':
      return <KvRooflineVisualizer />;
    case 'continuous-batching':
      return <ContinuousBatchingVisualizer />;
    case 'vllm-paged-attention':
      return <VllmPagedAttentionVisualizer />;
    case 'sglang-radix-fsm':
      return <SglangRadixFsmVisualizer />;
    case 'strata-three-tier':
      return <StrataThreeTierVisualizer />;
    case 'pd-disaggregation':
      return <PdDisaggregationVisualizer />;
  }
};

const bridgeColorMap: Record<string, string> = {
  amber: 'border-amber-500/40 bg-amber-950/20 text-amber-200',
  emerald: 'border-emerald-500/40 bg-emerald-950/20 text-emerald-200',
  sky: 'border-sky-500/40 bg-sky-950/20 text-sky-200',
  purple: 'border-purple-500/40 bg-purple-950/20 text-purple-200',
};

const bookNameToVolumeId: Record<string, string> = {
  CSAPP: 'vol1-csapp',
  操作系统: 'vol2-os',
  计算机网络: 'vol3-network',
  编译原理: 'vol4-compiler',
};

export const App: React.FC = () => {
  const [activeRoute, setActiveRoute] = useState<string>(
    INFERENCE_LESSONS[0].id
  );
  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(completedIds));
    } catch {
      // ignore storage errors
    }
  }, [completedIds]);

  const handleCompleteLab = (lessonId: string) => {
    setCompletedIds((prev) =>
      prev.includes(lessonId) ? prev : [...prev, lessonId]
    );
  };

  const selectRoute = (id: string) => {
    setActiveRoute(id);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeLessonIdx = INFERENCE_LESSONS.findIndex(
    (l) => l.id === activeRoute
  );
  const activeLesson =
    activeLessonIdx >= 0 ? INFERENCE_LESSONS[activeLessonIdx] : null;
  const activeBlackBook = BLACK_BOOK_MODULES.find((m) => m.id === activeRoute);

  const progressPct = Math.round(
    (completedIds.length / INFERENCE_LESSONS.length) * 100
  );

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-40 border-b border-zinc-800 bg-zinc-950/95 backdrop-blur px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-amber-500 flex items-center justify-center text-zinc-950 font-black text-sm">
            黑
          </div>
          <span className="font-bold text-sm">
            SelfLearning · 推理引擎与黑皮书
          </span>
        </div>
        <button
          onClick={() => setSidebarOpen((o) => !o)}
          className="p-2 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-200"
        >
          {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>
      </header>

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-30 h-screen w-80 shrink-0 border-r border-zinc-800/90 bg-zinc-950 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="p-5 border-b border-zinc-800/80">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-zinc-950 font-black text-base shadow-lg shadow-amber-500/20">
                黑
              </div>
              <div>
                <h1 className="text-sm font-extrabold tracking-tight text-zinc-100">
                  SelfLearning 可视化课程
                </h1>
                <p className="text-[11px] text-zinc-400">
                  从推理引擎构造到计算机四大黑书
                </p>
              </div>
            </div>
            <a
              href="https://github.com/KonnyakuMatcha/SelfLearning"
              target="_blank"
              rel="noreferrer"
              title="GitHub 仓库"
              className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Progress Bar */}
          <div className="mt-4 rounded-xl border border-zinc-800/90 bg-zinc-900/60 p-3">
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="text-zinc-400">先导篇微实验通关进度</span>
              <span className="font-mono font-bold text-amber-300">
                {completedIds.length} / {INFERENCE_LESSONS.length} ({progressPct}%)
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Course Tree */}
        <nav className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Module 0: LLM Inference Engine Visual Construction */}
          <div>
            <div className="px-2 mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" />
                先导篇 · 推理引擎可视化构造
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 font-semibold">
                可交互
              </span>
            </div>

            <div className="space-y-1">
              {INFERENCE_LESSONS.map((lesson) => {
                const isActive = activeRoute === lesson.id;
                const isDone = completedIds.includes(lesson.id);
                return (
                  <button
                    key={lesson.id}
                    onClick={() => selectRoute(lesson.id)}
                    className={`w-full text-left rounded-xl px-3 py-2.5 transition cursor-pointer flex items-start gap-2.5 border ${
                      isActive
                        ? 'bg-amber-500/15 border-amber-500/50 text-amber-100 shadow-sm'
                        : 'border-transparent hover:bg-zinc-900/80 text-zinc-300'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {isDone ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <span
                          className={`inline-flex items-center justify-center w-5 h-5 rounded-md text-[10px] font-mono font-bold ${
                            isActive
                              ? 'bg-amber-400 text-zinc-950'
                              : 'bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          {lesson.number}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold leading-snug line-clamp-2">
                        {lesson.title.replace(/^[^：]+：/, '')}
                      </div>
                      <div className="text-[10px] text-zinc-500 font-mono mt-0.5">
                        {lesson.engineTag}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Volumes 1-4: The Four Black Books */}
          <div>
            <div className="px-2 mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                正篇 · 计算机四大黑皮书
              </span>
              <span className="text-[10px] text-zinc-500">路线图</span>
            </div>

            <div className="space-y-1">
              {BLACK_BOOK_MODULES.map((mod, idx) => {
                const isActive = activeRoute === mod.id;
                return (
                  <button
                    key={mod.id}
                    onClick={() => selectRoute(mod.id)}
                    className={`w-full text-left rounded-xl px-3 py-2.5 transition cursor-pointer flex items-center justify-between gap-2 border ${
                      isActive
                        ? 'bg-zinc-800/90 border-zinc-700 text-zinc-100'
                        : 'border-transparent hover:bg-zinc-900/70 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-5 h-5 rounded-md bg-zinc-900 border border-zinc-800 text-[10px] font-mono flex items-center justify-center text-zinc-400 shrink-0">
                        V{idx + 1}
                      </span>
                      <div className="truncate">
                        <div className="text-xs font-semibold truncate">
                          {mod.shortName}
                        </div>
                        <div className="text-[10px] text-zinc-500 truncate">
                          5 个规划沙盒 · 承接推理底层
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 opacity-50 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      </aside>

      {/* Main Reader & Interactive Sandbox Workspace */}
      <main className="flex-1 min-w-0">
        {activeLesson ? (
          <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-10">
            {/* Lesson Hero Header */}
            <div className="border-b border-zinc-800/90 pb-7 space-y-3">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono font-semibold">
                  模块 0 · 第 {activeLesson.number} 课
                </span>
                <span className="px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-300 font-mono">
                  {activeLesson.engineTag}
                </span>
                <span className="inline-flex items-center gap-1 text-zinc-400">
                  <Clock className="w-3.5 h-3.5" />
                  约 {activeLesson.readingMinutes} 分钟交互学习
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-50 leading-tight">
                {activeLesson.title}
              </h2>
              <p className="text-base text-zinc-400">{activeLesson.subtitle}</p>
            </div>

            {/* STEP 1: WHY / INTUITION */}
            <section className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                <Lightbulb className="w-4 h-4" />
                <span>第一步 · 直觉痛点（为什么我们需要这项设计？）</span>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 space-y-5">
                <h3 className="text-lg font-bold text-zinc-100">
                  {activeLesson.whyPainPoint.headline}
                </h3>

                <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-4 text-sm text-amber-100/90 leading-relaxed">
                  <span className="font-bold text-amber-300 mr-1.5">
                    🎯 生活中的直觉类比：
                  </span>
                  {activeLesson.whyPainPoint.realWorldAnalogy}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {activeLesson.whyPainPoint.coreBottlenecks.map((b, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-zinc-800/90 bg-zinc-950/70 p-4 space-y-1.5"
                    >
                      <div className="text-xs font-bold text-rose-300">
                        {b.title}
                      </div>
                      <p className="text-xs text-zinc-300 leading-relaxed">
                        {b.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* STEP 2: INTERACTIVE VISUALIZER SANDBOX */}
            <section className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
                <Cpu className="w-4 h-4" />
                <span>第二步 · 交互式可视化构造沙盒（亲手推演底层状态转移）</span>
              </div>
              {renderVisualizer(activeLesson.visualizerId)}
            </section>

            {/* STEP 3: DEEP DIVE & PYTORCH PSEUDOCODE */}
            <section className="space-y-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-400">
                <Layers className="w-4 h-4" />
                <span>第三步 · 原理解构与 Python / PyTorch 源码级骨架</span>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6 space-y-5">
                <p className="text-sm text-zinc-200 leading-relaxed">
                  {activeLesson.deepDive.summary}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {activeLesson.deepDive.keyTakeaways.map((kt, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-4 space-y-1.5"
                    >
                      <div className="text-xs font-bold text-sky-300">
                        {kt.title}
                      </div>
                      <p className="text-xs text-zinc-400 leading-relaxed">
                        {kt.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <CodeWalkthrough section={activeLesson.deepDive.codeSection} />
            </section>

            {/* STEP 4: MINI-LAB CHECKPOINT */}
            <section>
              <MiniLabCard
                key={activeLesson.id}
                lessonId={activeLesson.id}
                lab={activeLesson.miniLab}
                isCompleted={completedIds.includes(activeLesson.id)}
                onComplete={handleCompleteLab}
              />
            </section>

            {/* BRIDGE TO THE 4 BLACK BOOKS */}
            <section className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-300">
                <Compass className="w-4 h-4" />
                <span>黑皮书原书引力锚点（学完本节，你已经解锁了黑书里的哪些内功？）</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {activeLesson.blackBookBridges.map((br, idx) => (
                  <button
                    key={idx}
                    onClick={() => selectRoute(bookNameToVolumeId[br.book])}
                    className={`text-left rounded-2xl border p-4 transition hover:scale-[1.01] cursor-pointer space-y-1.5 ${
                      bridgeColorMap[br.color]
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>
                        📚 {br.bookFullTitle} · {br.chapterRef}
                      </span>
                      <span className="text-[11px] opacity-80">查看该卷大纲 →</span>
                    </div>
                    <p className="text-xs opacity-90 leading-relaxed">
                      {br.connection}
                    </p>
                  </button>
                ))}
              </div>
            </section>

            {/* Prev / Next Navigation Footer */}
            <footer className="pt-6 border-t border-zinc-800 flex items-center justify-between gap-4">
              {activeLessonIdx > 0 ? (
                <button
                  onClick={() =>
                    selectRoute(INFERENCE_LESSONS[activeLessonIdx - 1].id)
                  }
                  className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/70 hover:bg-zinc-900 px-4 py-3 text-left transition cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4 text-zinc-400" />
                  <div>
                    <div className="text-[11px] text-zinc-500">上一课</div>
                    <div className="text-xs font-bold text-zinc-200">
                      {INFERENCE_LESSONS[activeLessonIdx - 1].number}{' '}
                      {INFERENCE_LESSONS[activeLessonIdx - 1].title.replace(
                        /^[^：]+：/,
                        ''
                      )}
                    </div>
                  </div>
                </button>
              ) : (
                <div />
              )}

              {activeLessonIdx < INFERENCE_LESSONS.length - 1 ? (
                <button
                  onClick={() =>
                    selectRoute(INFERENCE_LESSONS[activeLessonIdx + 1].id)
                  }
                  className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 px-4 py-3 text-right transition cursor-pointer"
                >
                  <div>
                    <div className="text-[11px] text-amber-300/80">下一课</div>
                    <div className="text-xs font-bold text-amber-100">
                      {INFERENCE_LESSONS[activeLessonIdx + 1].number}{' '}
                      {INFERENCE_LESSONS[activeLessonIdx + 1].title.replace(
                        /^[^：]+：/,
                        ''
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-amber-300" />
                </button>
              ) : (
                <button
                  onClick={() => selectRoute(BLACK_BOOK_MODULES[0].id)}
                  className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 px-4 py-3 text-right transition cursor-pointer"
                >
                  <div>
                    <div className="text-[11px] text-emerald-300">
                      先导篇完结 · 进入正篇
                    </div>
                    <div className="text-xs font-bold text-emerald-100">
                      第一卷：CSAPP 深入理解计算机系统 →
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-emerald-300" />
                </button>
              )}
            </footer>
          </div>
        ) : activeBlackBook ? (
          /* Future Black Book Volume Roadmap View */
          <div className="max-w-4xl mx-auto px-4 sm:px-8 py-10 space-y-8">
            <div className="space-y-3 border-b border-zinc-800 pb-6">
              <span className="px-3 py-1 rounded-full bg-zinc-900 border border-zinc-700 text-xs font-mono text-amber-300">
                {activeBlackBook.volume} · 课程大纲与推理引擎衔接地图
              </span>
              <h2 className="text-3xl font-extrabold text-zinc-50">
                {activeBlackBook.title}
              </h2>
              <p className="text-sm font-mono text-zinc-400">
                原书蓝本：{activeBlackBook.originalBook}
              </p>
            </div>

            <div className="rounded-2xl border border-amber-500/30 bg-amber-950/15 p-5 space-y-2">
              <div className="text-xs font-bold text-amber-300">
                💡 为什么学完「推理引擎可视化构造」再啃这本黑皮书会势如破竹？
              </div>
              <p className="text-sm text-zinc-200 leading-relaxed">
                {activeBlackBook.whyAfterInference}
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-bold text-zinc-200">
                本卷规划的 5 大交互式可视化沙盒章节：
              </h3>
              {activeBlackBook.plannedChapters.map((ch) => (
                <div
                  key={ch.code}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-zinc-800 font-mono text-xs font-bold text-zinc-200">
                        {ch.code}
                      </span>
                      <span className="text-sm font-bold text-zinc-100">
                        {ch.title}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400">
                      🔗 与推理引擎的呼应：{ch.inferenceLink}
                    </p>
                  </div>
                  <span className="shrink-0 px-3 py-1.5 rounded-lg border border-zinc-700 bg-zinc-950 text-xs font-mono text-amber-300">
                    🎛️ {ch.sandboxName}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-4">
              <button
                onClick={() => selectRoute(INFERENCE_LESSONS[0].id)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                返回先导篇：大模型推理引擎可视化构造
              </button>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
};
export default App;
