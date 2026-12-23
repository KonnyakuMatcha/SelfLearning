export type VisualizerId =
  | 'kv-roofline'
  | 'continuous-batching'
  | 'vllm-paged-attention'
  | 'sglang-radix-fsm'
  | 'strata-three-tier'
  | 'pd-disaggregation';

export interface BlackBookBridge {
  book: 'CSAPP' | '操作系统' | '计算机网络' | '编译原理';
  bookFullTitle: string;
  chapterRef: string;
  connection: string;
  color: 'amber' | 'emerald' | 'sky' | 'purple';
}

export interface CodeAnnotation {
  id: string;
  label: string;
  lines: string;
  explanation: string;
}

export interface CodeSection {
  title: string;
  subtitle: string;
  code: string;
  annotations: CodeAnnotation[];
}

export interface MiniLabQuestion {
  prompt: string;
  scenario: string;
  options: {
    id: string;
    text: string;
    isCorrect: boolean;
    feedback: string;
  }[];
  sandboxTaskTip: string;
}

export interface Lesson {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  engineTag: string;
  readingMinutes: number;
  whyPainPoint: {
    headline: string;
    realWorldAnalogy: string;
    coreBottlenecks: { title: string; detail: string }[];
  };
  visualizerId: VisualizerId;
  deepDive: {
    summary: string;
    keyTakeaways: { title: string; description: string }[];
    codeSection: CodeSection;
  };
  miniLab: MiniLabQuestion;
  blackBookBridges: BlackBookBridge[];
}

export interface FutureBlackBookModule {
  id: string;
  volume: string;
  shortName: 'CSAPP' | '操作系统' | '计算机网络' | '编译原理';
  title: string;
  originalBook: string;
  accent: 'amber' | 'emerald' | 'sky' | 'purple';
  whyAfterInference: string;
  plannedChapters: {
    code: string;
    title: string;
    sandboxName: string;
    inferenceLink: string;
  }[];
}
