import type { FutureBlackBookModule } from '../types/course';

export const BLACK_BOOK_MODULES: FutureBlackBookModule[] = [
  {
    id: 'vol1-csapp',
    volume: '第一卷 · 硬件与系统基石',
    shortName: 'CSAPP',
    title: '《深入理解计算机系统》(CSAPP)',
    originalBook: 'Computer Systems: A Programmer’s Perspective (3rd Edition)',
    accent: 'amber',
    whyAfterInference:
      '在先导篇中你亲眼看到了 FP8/INT4 量化、Roofline 带宽墙以及 Strata 三级存储金字塔的威力。本卷带你潜入芯片内部，亲手拨动浮点数阶码比特、单步追踪 x86-64 汇编栈帧、解剖 CPU 流水线与高速缓存存储器山。',
    plannedChapters: [
      {
        code: '1.1',
        title: '比特的魔术：补码色环与 IEEE 754 / FP8 浮点精度透视',
        sandboxName: 'Bit-Lab 位级透视仪',
        inferenceLink: '直接支撑大模型 FP16/BF16/FP8/INT4 量化原理与数值溢出排查',
      },
      {
        code: '1.2',
        title: '机器的语言：寄存器、函数调用栈帧与缓冲区溢出',
        sandboxName: 'StackFrame Time-Machine 栈帧时光机',
        inferenceLink: '理解 C++/CUDA 算子底层调用开销与 ABI 边界',
      },
      {
        code: '1.3',
        title: '处理器流水线：指令级并行、数据冒险转发与分支预测',
        sandboxName: 'Pipeline 5 级流水线实验室',
        inferenceLink: '呼应 Strata 计算与 DMA 双流重叠的硬件流水线思想',
      },
      {
        code: '1.4',
        title: '局部性之王：组相联 Cache 命中模拟与 3D 存储器山',
        sandboxName: 'Cache & Memory Mountain 模拟器',
        inferenceLink: 'FlashAttention 分块（Tiling）与 Strata Page-first 布局的理论源头',
      },
      {
        code: '1.5',
        title: '拼图与管家：ELF 符号重定位链接与堆内存分配器',
        sandboxName: 'Linker & malloc 空闲链表可视化',
        inferenceLink: '理解 PyTorch C++ 扩展动态加载与显存池碎片管理',
      },
    ],
  },
  {
    id: 'vol2-os',
    volume: '第二卷 · 虚拟化与并发幻象',
    shortName: '操作系统',
    title: '《现代操作系统》& OSTEP 精粹',
    originalBook: 'Modern Operating Systems / Operating Systems: Three Easy Pieces',
    accent: 'emerald',
    whyAfterInference:
      '你已经在 vLLM 中用过了页表与 Copy-on-Write，在 Continuous Batching 中体验了调度预算，在 Strata 中见识了锁页内存与 Direct-I/O。本卷将还原操作系统这三大幻象（虚拟化、并发、持久化）的本源设计。',
    plannedChapters: [
      {
        code: '2.1',
        title: '分身幻象：进程状态机、特权级陷入与内核栈上下文切换',
        sandboxName: 'Context Switch 显微镜',
        inferenceLink: '理解为何推理引擎极力避免频繁系统调用与内核态拷贝',
      },
      {
        code: '2.2',
        title: '时间排班术：RR 时间片、MLFQ 多级反馈队列与公平调度',
        sandboxName: 'Scheduler Arena 调度竞技场',
        inferenceLink: 'Continuous Batching 与 Chunked Prefill 调度的母本',
      },
      {
        code: '2.3',
        title: '空间幻象：TLB、四级页表寻址、缺页中断与 Clock/LRU 置换',
        sandboxName: 'Page Walk & TLB 全链路沙盒',
        inferenceLink: 'vLLM PagedAttention 与 SGLang LRU 叶节点回收的直接原型',
      },
      {
        code: '2.4',
        title: '并发迷宫：指令交错竞态、互斥锁/信号量与死锁环路检测',
        sandboxName: 'Concurrency & Deadlock 实验室',
        inferenceLink: '多线程异步推理引擎与多流事件同步（CUDA Event/Lock）必备基本功',
      },
      {
        code: '2.5',
        title: '断电不丢：Inode 文件系统、Page Cache、Direct-I/O 与日志恢复',
        sandboxName: 'Inode & Journaling 解剖台',
        inferenceLink: '揭示 Strata 为何在 NVMe 层使用 Direct-I/O 绕过系统页缓存',
      },
    ],
  },
  {
    id: 'vol3-network',
    volume: '第三卷 · 跨越不可靠世界的通信',
    shortName: '计算机网络',
    title: '《计算机网络：自顶向下方法》',
    originalBook: 'Computer Networking: A Top-Down Approach (8th Edition)',
    accent: 'sky',
    whyAfterInference:
      '从 OpenAI 流式 SSE API，到 PD 分离架构中跨节点 400Gbps RDMA 零拷贝直传 KV Cache，网络早已成为大规模集群推理的命脉。本卷自顶向下拆解每一层报文套娃与状态机。',
    plannedChapters: [
      {
        code: '3.1',
        title: '应用层全景：协议栈封装套娃、DNS 全球迭代寻址与 HTTP/1.1~QUIC',
        sandboxName: 'Packet Encapsulation & DNS 寻址仪',
        inferenceLink: '掌握大模型 API 流式 SSE 网关与队头阻塞消除',
      },
      {
        code: '3.2',
        title: '造出可靠信道：停等协议、Go-Back-N 与选择重传滑动窗口',
        sandboxName: 'Sliding Window 丢包演练场',
        inferenceLink: '流水线窗口并发传输与在途未确认字节管理直觉',
      },
      {
        code: '3.3',
        title: 'TCP 的灵魂：握手挥手状态机与慢启动/AIMD/BBR 拥塞锯齿',
        sandboxName: 'TCP State & Sawtooth 控制仪',
        inferenceLink: '理解数据中心 RoCEv2 无损网络流控与分布式通信尾延迟',
      },
      {
        code: '3.4',
        title: '全球指路人：CIDR 最长前缀匹配、NAT 穿透与 Dijkstra/DV 路由收敛',
        sandboxName: 'Routing & NAT 拓扑仿真器',
        inferenceLink: '注意：最长前缀匹配同样采用与 SGLang 同源的基数树（Radix/Trie）！',
      },
      {
        code: '3.5',
        title: '最后一跳与内核旁路：ARP、交换机自学习与 RDMA 零拷贝演进',
        sandboxName: 'LAN Switch & Zero-Copy 仿真台',
        inferenceLink: '彻底搞懂 PD 分离中 GPUDirect RDMA 如何绕过内核协议栈',
      },
    ],
  },
  {
    id: 'vol4-compiler',
    volume: '第四卷 · 语言与抽象的炼金术',
    shortName: '编译原理',
    title: '《编译原理》（龙书）',
    originalBook: 'Compilers: Principles, Techniques, and Tools (2nd Edition)',
    accent: 'purple',
    whyAfterInference:
      'SGLang 用压缩有限状态机实现 JSON Jump-Forward，PyTorch 2 / Triton / TVM 用计算图数据流分析实现算子融合（Kernel Fusion）。本卷摒弃枯燥手算填表，用可视化带你跑通从正则到图着色寄存器分配的全管线。',
    plannedChapters: [
      {
        code: '4.1',
        title: '切词机器：正则表达式 → Thompson NFA → 子集构造 DFA → 最小化',
        sandboxName: 'Automaton 自动机变形器',
        inferenceLink: '1:1 对应 SGLang / Outlines 结构化输出的状态机预编译管线',
      },
      {
        code: '4.2',
        title: '理解结构：递归下降 / Pratt 优先级爬山与 LR 移进-归约语法树生长',
        sandboxName: 'Parser Tree 语法树生长仪',
        inferenceLink: '对应 XGrammar 下推自动机支持任意上下文无关文法（CFG）约束解码',
      },
      {
        code: '4.3',
        title: '赋予意义：词法作用域符号表、AST 降级与 SSA (静态单赋值) 构造',
        sandboxName: 'Scope & SSA 控制流透视仪',
        inferenceLink: '现代 AI 编译器（MLIR / Triton / TorchInductor）的统一中间表示基石',
      },
      {
        code: '4.4',
        title: '代码瘦身术：CFG 数据流不动点迭代与常量传播/死代码消除 Pass',
        sandboxName: 'Optimizer Pass 优化流水线',
        inferenceLink: '理解推理图编译中的算子融合（Operator Fusion）与冗余消除',
      },
      {
        code: '4.5',
        title: '落地成硅：活跃变量冲突图与图着色寄存器分配（闭环回 CSAPP！）',
        sandboxName: 'Graph Coloring 图着色分配沙盒',
        inferenceLink: 'CUDA Kernel 调优核心：控制线程寄存器占用防止 Register Spilling 降速',
      },
    ],
  },
];
