import type { Lesson } from '../types/course';

export const INFERENCE_LESSONS: Lesson[] = [
  {
    id: '01-kv-roofline',
    number: '0.1',
    title: '地基构造：自回归两阶段、KV Cache 与 Roofline 带宽墙',
    subtitle: '为什么大模型“读题”靠算力、“吐字”却卡在显存搬运？',
    engineTag: '推理基石 · Foundation',
    readingMinutes: 10,
    whyPainPoint: {
      headline: '50 行 PyTorch 就能跑通大模型，为什么离“工业级推理引擎”差了 100 倍性能？',
      realWorldAnalogy:
        '想象一位教授批改续写长文章：如果每写下一个字，都要把前面已经写好的几千字从头重读并重新做一遍语法笔记（无 KV Cache），写到后面就会慢如蜗牛；而当你把之前每个字的笔记存进档案柜（KV Cache），写新字虽然不用重算旧笔记了，但每写 1 个字教授都要把几十公斤重的《大辞典》（模型权重）从书架搬到桌上翻一遍——搬书的时间远远超过了思考的时间！',
      coreBottlenecks: [
        {
          title: '痛点 1：无缓存自回归的 O(N²) 重复计算灾难',
          detail:
            '因果注意力（Causal Mask）决定了前 t 个词的 Key 和 Value 向量永远不会受未来新词影响。如果不缓存，生成第 N 个词时前 N-1 个词的线性投影被白白重算了 N-1 次。',
        },
        {
          title: '痛点 2：Prefill 与 Decode 截然相反的硬件性格',
          detail:
            'Prefill（预填充）一次性并行输入上千个 Prompt Token，是大矩阵乘大矩阵（GEMM），算力吃满（Compute-Bound）；Decode（解码）每次只喂入最新生成的 1 个 Token，变成向量乘大矩阵（GEMV），99% 时间 GPU 都在干等显存把几十 GB 权重搬进计算单元（Memory-Bandwidth-Bound）。',
        },
        {
          title: '痛点 3：空间换时间的反噬 —— KV Cache 显存巨兽',
          detail:
            '为了爬上 Roofline 斜坡，我们必须增大并发 Batch Size 让多条请求共享一次权重搬运；但 Batch 一大、上下文一长，KV Cache 占用的显存甚至远远超过模型权重本身！',
        },
      ],
    },
    visualizerId: 'kv-roofline',
    deepDive: {
      summary:
        '几乎所有现代推理引擎（vLLM、SGLang、TensorRT-LLM、Strata）的设计起点，都是在 Roofline 屋脊线与显存容量墙之间走钢丝。理解下面这 30 行最小带 KV Cache 的 PyTorch 推理骨架，就拿到了拆解后续一切高级引擎的钥匙。',
      keyTakeaways: [
        {
          title: 'KV Cache 单 Token 显存公式',
          description:
            '每 Token KV 字节数 = 2 (K和V) × 层数 L × KV头数 H_kv × 头维度 D × 精度字节(FP16=2)。以 Llama-3-8B (GQA 8头) 为例约为 128 KB/Token；32K 上下文单并发就要吃掉 4 GB 显存！',
        },
        {
          title: '算术强度拐点（Ridge Point）',
          description:
            '以 NVIDIA H100 为例，BF16 算力约 989 TFLOPS，HBM3 显存带宽 3.35 TB/s，相除得拐点约 295 FLOPs/Byte。Decode 在 Batch=1 时算术强度仅 ~1-2 FLOPs/Byte，不到硬件算力潜能的 1%！',
        },
        {
          title: 'GQA / MLA 的本质也是救带宽',
          description:
            'Grouped-Query Attention (GQA) 和 DeepSeek 的 Multi-Head Latent Attention (MLA) 大幅压缩 KV 头维度，本质都是为了减轻 Decode 阶段读取 KV Cache 的显存带宽压力与容量占用。',
        },
      ],
      codeSection: {
        title: '最小推理引擎原型：两阶段 Prefill + KV Cache 增量 Decode',
        subtitle: 'Python / PyTorch 风格核心骨架（点击胶囊高亮逐段逻辑）',
        code: `class MinimalInferenceEngine:
    def __init__(self, model_layers):
        self.layers = model_layers

    @torch.inference_mode()
    def generate(self, prompt_ids: torch.Tensor, max_new_tokens: int):
        # 1. 初始化每层的 KV Cache 容器: List[(K_cache, V_cache)]
        kv_caches = [None] * len(self.layers)

        # 2. 【Prefill 阶段】并行处理完整 Prompt: shape [B, S_prompt]
        # 大矩阵乘大矩阵 (GEMM)，算术强度高 -> Compute-Bound!
        logits = self.forward_step(prompt_ids, kv_caches, is_prefill=True)
        next_token = logits[:, -1:].argmax(dim=-1)  # 采样出首个生成词 (TTFT)
        generated = [next_token]

        # 3. 【Decode 阶段】每次仅喂入最新 1 个词: shape [B, 1]
        # 窄向量乘庞大权重 + 读全量历史 KV -> Memory-Bandwidth-Bound!
        for _ in range(max_new_tokens - 1):
            logits = self.forward_step(next_token, kv_caches, is_prefill=False)
            next_token = logits[:, -1:].argmax(dim=-1)
            generated.append(next_token)
        return torch.cat(generated, dim=-1)

    def forward_step(self, x_ids, kv_caches, is_prefill: bool):
        h = embed_tokens(x_ids)
        for i, layer in enumerate(self.layers):
            q, k_new, v_new = layer.qkv_proj(h)  # 仅为本步输入 Token 计算 Q/K/V!
            if kv_caches[i] is None:
                k_all, v_all = k_new, v_new
            else:
                # 朴素拼接 torch.cat 会反复申请连续大显存并拷贝 —— 这正是 vLLM 要革掉的命！
                k_prev, v_prev = kv_caches[i]
                k_all = torch.cat([k_prev, k_new], dim=1)
                v_all = torch.cat([v_prev, v_new], dim=1)
            kv_caches[i] = (k_all, v_all)
            h = layer.attention_and_mlp(q, k_all, v_all, causal=is_prefill)
        return lm_head(h)`,
        annotations: [
          {
            id: 'prefill',
            label: '① Prefill 并行预填充',
            lines: '10-14',
            explanation:
              '一次性把整个 Prompt 序列送入 GPU。此时输入激活矩阵行数很大，每次从 HBM 读取权重矩阵都能做上千次乘加运算，充分榨干 Tensor Core，决定首字延迟（TTFT）。',
          },
          {
            id: 'decode',
            label: '② Decode 增量单步循环',
            lines: '16-22',
            explanation:
              '自回归依赖决定了必须算出第 t 个词才能算第 t+1 个词。输入序列长度缩水为 1，每步耗时决定了吐字流畅度（TPOT / ITL）。',
          },
          {
            id: 'torch-cat-flaw',
            label: '③ 朴素 torch.cat 的致命隐患',
            lines: '30-34',
            explanation:
              '每吐一个词都调用 torch.cat 会不断分配新连续显存并全量搬移旧 KV；若改为预分配 max_seq_len 大张量，又会导致 70% 预留空间闲置浪费——直接引出第 0.3 课 vLLM 的 PagedAttention！',
          },
        ],
      },
    },
    miniLab: {
      prompt: '突破 Decode 阶段的显存带宽瓶颈',
      sandboxTaskTip:
        '在上方沙盒中切换「关闭/开启 KV Cache」跑完 5 步观察红色废算格点；然后拖动「并发 Batch Size」滑块从 1 拉到 128，观察橙色圆点如何爬上屋脊线斜坡。',
      scenario:
        '你在 H100 上部署了一个 8B 模型，单用户（Batch=1）测试时发现 GPU 算力利用率（MFU）只有不到 2%，但显存带宽已经跑满 3.3 TB/s。在不损失精度的前提下，推理引擎最核心的提升总吞吐手段是什么？',
      options: [
        {
          id: 'a',
          text: '关闭 KV Cache，让每次 Decode 都重算整个序列把算力喂饱',
          isCorrect: false,
          feedback:
            '虽然关闭 KV Cache 会让 GPU 算力看似“忙起来”，但算的全是毫无价值的冗余历史投影，生成速度反而会随长度呈平方级暴跌！',
        },
        {
          id: 'b',
          text: '通过高并发批处理（Batching）把数十个用户的 Decode 拼在一起共享一次模型权重读取',
          isCorrect: true,
          feedback:
            '完全正确！模型权重是所有用户共享的（只读）。搬一次几十 GB 的权重同时为 64 个请求各算 1 个词，线性层的算术强度直接翻 64 倍，成功沿 Roofline 斜坡爬向算力屋脊！',
        },
        {
          id: 'c',
          text: '换一颗主频更高的服务器 CPU',
          isCorrect: false,
          feedback:
            '瓶颈在于 GPU HBM 显存到 GPU SRAM/Tensor Core 之间的片上访存带宽墙，升级主机 CPU 无法提高 GPU 显存带宽。',
        },
      ],
    },
    blackBookBridges: [
      {
        book: 'CSAPP',
        bookFullTitle: '《深入理解计算机系统》',
        chapterRef: '第 6 章 · 存储器层次结构与存储器山',
        connection:
          'GPU 的 HBM（高带宽显存）与片上 SRAM（Shared Memory / 寄存器）正是 CSAPP 存储器金字塔在加速器上的翻版，FlashAttention 与批处理本质都是在极致压榨时间/空间局部性。',
        color: 'amber',
      },
    ],
  },
  {
    id: '02-continuous-batching',
    number: '0.2',
    title: '高并发调度器：Continuous Batching 与 Chunked Prefill',
    subtitle: '消灭 [PAD] 陪跑气泡，并防止长文本插队卡死实时对话流',
    engineTag: '调度核心 · Orca / vLLM V1',
    readingMinutes: 12,
    whyPainPoint: {
      headline: '既然第 0.1 课证明必须靠大 Batch 提吞吐，为什么直接把多条请求拼成矩阵会一团糟？',
      realWorldAnalogy:
        '传统静态批处理（Static Batching）就像一辆“必须全车乘客同时上下车”的大巴：哪怕你只坐 1 站，也得在车上傻坐到最后一位去终点站的乘客下车（全员陪跑），站台外的新乘客只能吹冷风。而 Continuous Batching 改成了旋转门随到随上、到站即下；但若突然挤上来一个推着 10 箱超大行李（8K 长 Prompt）的乘客堵住旋转门验票（整块 Prefill），旋转门里的所有人又会被瞬间卡停——这就需要把 10 箱行李分批夹带过门（Chunked Prefill）！',
      coreBottlenecks: [
        {
          title: '瓶颈 1：生成长度不可预知导致的 [PAD] 算力黑洞',
          detail:
            '请求 A 回答“是的”只用 2 个词，请求 B 写万字长文用 2000 个词。静态 Batch 强行对齐最长序列，短请求结束后留下的槽位全在空算无效 Padding。',
        },
        {
          title: '瓶颈 2：朴素 Continuous Batching 的“Prefill 霸屏毛刺”',
          detail:
            'Orca 提出的迭代级调度允许每吐 1 个词就增删请求；但如果直接让新来的超长 Prompt 独占一轮做完整 Prefill（耗时数百毫秒），同批次正在流式输出的其它用户会明显感到打字机“顿住了一下”（Inter-Token Latency 飙升）。',
        },
      ],
    },
    visualizerId: 'continuous-batching',
    deepDive: {
      summary:
        '现代推理引擎（vLLM V1 / SGLang）已经演进到“无区分统一 Token 预算调度（Unified Token-Budget Scheduling）”：不再硬性把某一步划分为纯 Prefill 步或纯 Decode 步，而是将所有请求的待算 Token 拍平为一维无 Padding 的 Ragged Tensor（参差张量），每轮设定固定 Token 总预算（如 2048 Tokens），优先塞入所有在途请求的 1 个 Decode Token，剩余预算切给排队中的长 Prompt 分块（Chunk）搭车执行！',
      keyTakeaways: [
        {
          title: 'Iteration-Level Scheduling（迭代级调度）',
          description:
            '调度的最小粒度从“整次请求”缩小到“单次前向传播（1 个 Step）”。任何序列一旦采样出 <EOS> 或达到 max_tokens，下一毫秒立刻释放显存并补入新请求。',
        },
        {
          title: 'Ragged Tensor（扁平化无 Padding 张量）',
          description:
            '不再构造 [Batch, MaxSeqLen, Hidden] 的三维带洞矩阵，而是将本轮所有要算的 Token 拼成紧凑二维矩阵 [TotalTokens, Hidden]，配合 cu_seqlens 偏移数组让 FlashAttention 精准切分各自边界。',
        },
        {
          title: 'Piggybacking（Decode 搭车 Prefill）互利共赢',
          description:
            'Chunked Prefill 把长 Prompt 切块与 Decode 混跑：Prefill 块帮 Decode 提高了线性层算术强度（只读一遍权重同时算了 Prefill 块和所有 Decode 词），同时分块大小受控保证了每步耗时稳定在 ~30ms 内！',
        },
      ],
      codeSection: {
        title: '现代统一调度器：Continuous Batching + Chunked Prefill 核心循环',
        subtitle: 'vLLM V1 风格 Token-Budget 混合批次构造逻辑',
        code: `class UnifiedChunkedScheduler:
    def __init__(self, token_budget: int = 2048):
        self.token_budget = token_budget  # 单轮迭代最大计算 Token 预算 (控制单步延迟上限)
        self.waiting_queue = deque()      # 待处理或分块未完的请求
        self.running_decode = []          # 正在自回归吐字的活跃请求

    def schedule_step(self):
        scheduled_tokens = []   # 拍平的一维输入 Ragged Token 列表
        seq_meta = []           # 记录每段归属请求与起止偏移 (cu_seqlens)
        budget = self.token_budget

        # 1. 优先保障所有活跃 Decode 请求各推进 1 个 Token (防止流式卡顿!)
        still_running = []
        for req in self.running_decode:
            if req.is_finished():
                req.free_kv_blocks()      # 迭代级即刻退场，零 [PAD] 浪费！
                continue
            still_running.append(req)
            scheduled_tokens.append(req.last_token_id)
            seq_meta.append((req, 1))
            budget -= 1
        self.running_decode = still_running

        # 2. 用剩余的 Token 预算做 Chunked Prefill (将超长 Prompt 切片搭车!)
        while self.waiting_queue and budget > 0:
            req = self.waiting_queue[0]
            remaining_prompt = req.prompt_len - req.num_computed_tokens
            chunk_size = min(remaining_prompt, budget)  # 按剩余预算切块!

            chunk_ids = req.prompt_ids[req.num_computed_tokens : req.num_computed_tokens + chunk_size]
            scheduled_tokens.extend(chunk_ids)
            seq_meta.append((req, chunk_size))
            req.num_computed_tokens += chunk_size
            budget -= chunk_size

            # 当最后一块 Prompt 算完，下轮无缝晋升为 Decode 队列
            if req.num_computed_tokens == req.prompt_len:
                self.waiting_queue.popleft()
                self.running_decode.append(req)

        return torch.tensor(scheduled_tokens), seq_meta`,
        annotations: [
          {
            id: 'early-exit',
            label: '① 即刻退场消灭 [PAD]',
            lines: '14-17',
            explanation:
              '每轮迭代开头检查序列是否生成 <EOS>。一旦结束当场回收 KV 块并剔除出批次，绝不陪跑长请求半步。',
          },
          {
            id: 'decode-priority',
            label: '② Decode 1-Token 保底优先',
            lines: '12-22',
            explanation:
              '每个正在流式输出的请求每轮只占 1 个 Token 预算，优先把它们装入本轮批次，确保前端用户看到的打字流永不断流。',
          },
          {
            id: 'chunk-slice',
            label: '③ 预算驱动的 Chunked Prefill',
            lines: '25-39',
            explanation:
              '若来了一个 8192 词的长文档请求，而剩余预算只有 1900，调度器只切前 1900 个词进本轮混合 Batch，分 5 轮平滑消化，把原本 240ms 的长毛刺削平为每次 ~35ms！',
          },
        ],
      },
    },
    miniLab: {
      prompt: '消除混合负载下的流式吐字卡顿（ITL 毛刺）',
      sandboxTaskTip:
        '在上方沙盒中点击第 4 列（Iter 4），依次切换「① Static Batching」、「② Continuous Batching」与「③ Chunked Prefill」，对比第 4 步 Req B 与 Req C 的状态与右上角 Max ITL 指标。',
      scenario:
        '你的在线代码助手接入了 Continuous Batching 后吞吐翻了 3 倍，但用户投诉：每隔几秒打字机就会突然“卡住不动 0.5 秒”然后再继续蹦字。监控显示每当有人上传完整代码文件提问时就会触发卡顿。应该开启哪项机制彻底根治？',
      options: [
        {
          id: 'a',
          text: '退回 Static Batching，禁止中途插入新请求',
          isCorrect: false,
          feedback:
            '退回静态批处理会导致大量 [PAD] 空转和新用户漫长排队，吞吐量会直接暴跌回解放前。',
        },
        {
          id: 'b',
          text: '开启 Chunked Prefill 并限制单轮迭代的 max_num_batched_tokens 预算',
          isCorrect: true,
          feedback:
            '精准命中！限制单轮总计算 Token 预算（如 2048）并将大文件的长 Prompt 分块，与在线用户的 Decode Token 合并进同一个 Ragged Batch 执行，既喂饱了 GPU，又将单步延迟死死锁在几十毫秒以内！',
        },
        {
          id: 'c',
          text: '把所有用户的 max_tokens 上限砍到 32',
          isCorrect: false,
          feedback:
            '卡顿毛刺来自新到达请求的超长输入（Prefill），而非输出长度上限。',
        },
      ],
    },
    blackBookBridges: [
      {
        book: '操作系统',
        bookFullTitle: '《现代操作系统》/ OSTEP',
        chapterRef: 'CPU 进程调度 · 时间片轮转 (RR) 与多级反馈队列 (MLFQ)',
        connection:
          'Chunked Prefill 的 Token 预算本质就是操作系统的“时间片（Time Quantum）”——防止长 CPU 突发任务饿死交互式 I/O 任务，在周转时间（吞吐）与响应延迟（ITL）之间取得最优平衡！',
        color: 'emerald',
      },
    ],
  },
  {
    id: '03-vllm-paged-attention',
    number: '0.3',
    title: 'vLLM 核心构造：PagedAttention 如何用“虚拟内存”消灭显存碎片',
    subtitle: '向操作系统取经：把连续显存打碎成固定页块，并发吞吐瞬间翻 2~4 倍',
    engineTag: 'vLLM 核心 · SOSP 2023',
    readingMinutes: 14,
    whyPainPoint: {
      headline: '明明模型只占 16GB，80GB 的 A100 为什么跑几十个并发就报 CUDA Out of Memory？',
      realWorldAnalogy:
        '传统引擎给 KV Cache 分配显存就像“包整排电影院座位”：每位客人进门不知道他会带几个朋友来，影院只能按上限给每人预留一整排 20 个连座（内部碎片浪费）；等中间几排客人离场、新来一个大团需要更长连座时，虽然全场空座加起来有一百多个，却凑不出连续的一长排（外部碎片浪费）！vLLM 的 PagedAttention 则像现代选座系统——以 4 座小包厢（Block）为单位，不管散落在影院哪个角落，发一张座位映射卡（Block Table）就能全部串起来！',
      coreBottlenecks: [
        {
          title: '顽疾 1：预留空洞（Reservation Waste）与内部碎片',
          detail:
            '请求声明 max_tokens=2048，实际只生成了 80 个词就结束了，此前预留的 1968 个槽位在请求存活期间完全无法被其他请求借用。vLLM 论文实测传统系统有效 KV 显存利用率仅 20.4% ~ 38.2%！',
        },
        {
          title: '顽疾 2：外部碎片（External Fragmentation）',
          detail:
            '不同长度的连续显存块频繁申请释放后，显存池被切成无数无法容纳新长序列的零散缝隙。',
        },
        {
          title: '顽疾 3：并行采样 / Beam Search 无法零拷贝共享前缀',
          detail:
            '让模型对同一长 Prompt 同时采样 4 条候选回答（n=4）时，连续显存布局迫使长 Prompt 的 KV 被一模一样复制 4 份。',
        },
      ],
    },
    visualizerId: 'vllm-paged-attention',
    deepDive: {
      summary:
        'UC Berkeley 团队在开发 vLLM 时灵光一现：几十年前操作系统早就用“虚拟内存分页（Virtual Memory Paging）”完美解决过物理内存碎片问题了！vLLM 将整个剩余 GPU 显存预先切分为大小完全相同的小页块（Physical KV Blocks，默认每块存 16 个 Token），用一张轻量级页表（Block Table）把每个请求逻辑上连续的 Token 映射到物理上任意散落的显存块，并修改 Attention CUDA Kernel 按页表间接寻址读取 K/V。',
      keyTakeaways: [
        {
          title: '接近 0 碎片（< 4% 尾部浪费）',
          description:
            '因为所有物理块大小一模一样，任何空闲块都能分配给任何请求，外部碎片彻底归零！唯一的内部碎片只存在于每条序列的“最后一个未填满块”，平均仅浪费半个块（8 个 Token）。',
        },
        {
          title: '引用计数与 Copy-on-Write（写时复制）',
          description:
            '当使用 Parallel Sampling 或 Beam Search 分叉出多条序列时，vLLM 只需复制页表数组并将共享物理块的 ref_count 加 1；只有当两条分支向同一个未满末尾块写入不同新词时，才分配 1 个新块做局部拷贝——与 Linux fork() 如出一辙！',
        },
        {
          title: '显存满时的优雅抢占（Swap vs Recompute）',
          description:
            '当所有序列同时变长耗尽物理块时，vLLM 可像操作系统换页一样，按页粒度将低优先级请求的块换出（Swap）到锁页 CPU 内存，或者直接丢弃并在恢复时快速重算 Prefill。',
        },
      ],
      codeSection: {
        title: 'vLLM 核心机制：BlockAllocator、页表 COW 与 PagedAttention 寻址',
        subtitle: '浓缩还原 vLLM 块管理器与分页注意力计算全流程',
        code: `class BlockAllocator:
    def __init__(self, num_blocks: int, block_size: int = 16):
        self.block_size = block_size
        self.free_blocks = list(range(num_blocks))  # 空闲物理块 ID 栈
        self.ref_counts = [0] * num_blocks          # 物理块引用计数表

    def allocate(self) -> int:
        block_id = self.free_blocks.pop()
        self.ref_counts[block_id] = 1
        return block_id

    def fork_block_table(self, src_table: list[int]) -> list[int]:
        # 零拷贝 Fork：仅复制页表索引，所有物理块引用计数 +1！
        for bid in src_table:
            self.ref_counts[bid] += 1
        return list(src_table)

def append_token_slot(seq_table: list[int], seq_len: int, allocator: BlockAllocator, kv_pool):
    offset = seq_len % allocator.block_size
    if offset == 0:
        # 上一块刚填满 -> 按需申请一个全新的非连续物理块！
        seq_table.append(allocator.allocate())
    else:
        last_phys = seq_table[-1]
        if allocator.ref_counts[last_phys] > 1:
            # 触发 Copy-on-Write (写时复制)！仅拷贝最后一个分叉块
            allocator.ref_counts[last_phys] -= 1
            new_phys = allocator.allocate()
            kv_pool[new_phys].copy_(kv_pool[last_phys])
            seq_table[-1] = new_phys
    return seq_table[-1], offset  # 返回精确物理写入坐标 (phys_block_id, slot_offset)

def paged_attention_decode(q_vec, block_table: list[int], seq_len: int, k_pool, v_pool, B=16):
    # Attention Kernel 不再要求连续张量，而是顺着 block_table 跨物理页收集 K/V！
    scores, v_chunks = [], []
    for logical_idx, phys_id in enumerate(block_table):
        valid = min(B, seq_len - logical_idx * B)
        k_blk = k_pool[phys_id, :valid]   # 间接寻址物理页 #phys_id
        v_blk = v_pool[phys_id, :valid]
        scores.append(q_vec @ k_blk.T)
        v_chunks.append(v_blk)
    attn_weights = torch.softmax(torch.cat(scores, dim=-1) / (q_vec.shape[-1] ** 0.5), dim=-1)
    return attn_weights @ torch.cat(v_chunks, dim=0)`,
        annotations: [
          {
            id: 'fork-zero-copy',
            label: '① 零拷贝页表 Fork',
            lines: '12-16',
            explanation:
              '不论前缀有 4K 还是 32K Token，Fork 出新采样分支只需拷贝几十个整数的页表列表并把 ref_counts 加 1，耗时微秒级且 0 额外显存！',
          },
          {
            id: 'cow-trigger',
            label: '② 写时复制 (Copy-on-Write)',
            lines: '24-30',
            explanation:
              '当向 ref_count > 1 的共享末尾块追加差异 Token 时，原块留给兄弟分支，自己单独申请 1 个新物理页拷走前几个槽位再写入新词，绝不污染兄弟分支的数据。',
          },
          {
            id: 'paged-kernel',
            label: '③ PagedAttention 间接寻址内核',
            lines: '33-43',
            explanation:
              '真实 CUDA Kernel 中每个 Thread Block 负责读取 block_table 映射的散落物理块并在线累加 Softmax（Online Softmax），无需真正在显存里拼出连续张量。',
          },
        ],
      },
    },
    miniLab: {
      prompt: '推演 PagedAttention 下的 Fork 与 Copy-on-Write 显存账本',
      sandboxTaskTip:
        '在上方沙盒依次点击「Fork 并行采样」观察紫色 ref=2 共享块，再点击「分支写入差异词 (触发 COW!)」观察究竟复制了几个块！也可以点击右上角切换到「对比：传统连续预分配」查看满屏空洞。',
      scenario:
        '假设 Block Size = 16 Tokens。一条包含 50 个 Token 的 Prompt 完成 Prefill 后（占用 4 个物理块：16+16+16+2），你发起了 2 路并行采样（Fork 成序列 A 和序列 B），随后 A 和 B 各自生成了第 1 个不同的回答词。此时 A 和 B 总共占用了多少个物理块？',
      options: [
        {
          id: 'a',
          text: '8 个物理块（两条序列各自完整独占 4 个块）',
          isCorrect: false,
          feedback:
            '那是没有页共享时的翻倍开销！前 3 个已填满的块（共 48 个 Prompt Token）内容完全一致且只读，根本不需要复制。',
        },
        {
          id: 'b',
          text: '5 个物理块（前 3 个满块 ref=2 共享，仅第 4 个未满块触发写时复制分裂为 2 个块）',
          isCorrect: true,
          feedback:
            '算得太准了！前 48 个词所在的 3 个满块保持 ref=2 零拷贝共享；第 4 个块原本存了末尾 2 个 Prompt 词，当第 2 条分支写入不同生成词时触发 COW 申请第 5 个块，直接省下了 37.5% 显存！',
        },
        {
          id: 'c',
          text: '4 个物理块（两条分支直接往同一个块里覆盖写）',
          isCorrect: false,
          feedback:
            '如果共用同一个物理块写入各自不同的第 51 个词，就会互相踩踏覆盖对方的 KV 向量，这就是必须有 Copy-on-Write 的原因！',
        },
      ],
    },
    blackBookBridges: [
      {
        book: '操作系统',
        bookFullTitle: '《操作系统概念》/《现代操作系统》',
        chapterRef: '虚拟内存分页 · 页表转换 · Linux fork() 写时复制 (COW)',
        connection:
          'vLLM 几乎是把操作系统教材里的“进程虚拟地址空间 -> 页表 -> 物理页帧”原封不动搬进了 GPU 显存控制器里。学完这个沙盒再去读操作系统页表章节，你会秒懂每一个设计细节！',
        color: 'emerald',
      },
    ],
  },
  {
    id: '04-sglang-radix-fsm',
    number: '0.4',
    title: 'SGLang 核心构造：RadixAttention 前缀树与压缩 FSM 跳跃解码',
    subtitle: '为 Agent、多轮对话与结构化 JSON 输出而生的第二代协同引擎',
    engineTag: 'SGLang 核心 · NeurIPS 2024',
    readingMinutes: 14,
    whyPainPoint: {
      headline: 'vLLM 解决了单次请求内的显存利用率，但在多轮 Agent 工具循环与强制 JSON 输出下还有什么巨大浪费？',
      realWorldAnalogy:
        '在现代 AI Coding Agent（如反复携带整个代码库上下文连续调 20 次工具）场景下，如果每次请求跑完就把草稿纸扔进碎纸机，下一轮带着 95% 相同的历史记录回来又要重抄一遍，简直是暴殄天物！SGLang 把所有请求用过的 KV 草稿按“目录树（Radix Tree）”永久留存在显存空闲区，随来随查；同时当要求模型填一张格式死板的 JSON 表格时，SGLang 用编译原理把固定的表头框线编译成快捷通道，不用大模型一个字母一个引号地慢慢蹦，直接“一键跳格”填到真正需要思考的空格处！',
      coreBottlenecks: [
        {
          title: '场景痛点 1：跨请求、多轮、树状分支的动态前缀复用',
          detail:
            'System Prompt 复用、多轮聊天历史追加、RAG 同文档多问、Tree-of-Thoughts 树搜索，本质构成了一棵不断生长分叉的前缀树。如何在显存未满时尽可能保留历史 KV，显存吃紧时按 LRU 从树叶安全回收？',
        },
        {
          title: '场景痛点 2：结构化输出（JSON / 语法约束）逐 Token 解码太慢',
          detail:
            '传统 Guided Decoding 每步都要根据正则计算全词表（128K Token）掩码，且即便遇到完全确定的 `{"status": "` 也要老老实实跑 5 遍百亿参数大模型前向传播！',
        },
      ],
    },
    visualizerId: 'sglang-radix-fsm',
    deepDive: {
      summary:
        '同出 UC Berkeley / LMSYS 团队的 SGLang 抓住了大模型从“单轮聊天”走向“复杂程序化 Agent（Structured Generation Language）”的浪潮，祭出了两大杀手锏：运行时层的 RadixAttention（结合缓存感知排序调度）与编译层的 Compressed Finite State Machine（压缩有限状态机 / XGrammar）。',
      keyTakeaways: [
        {
          title: 'RadixAttention（基数树 KV 缓存）',
          description:
            '与普通 Trie 每边只存 1 个字符不同，Radix Tree（压缩前缀树）每条边直接存储一整段 Token 序列及其对应的 Paged 物理块指针列表。新请求到来时 O(L) 前缀匹配，中间分叉时自动剖分边（Split Edge），显存不足时优先驱逐 ref_count == 0 的最冷叶子节点。',
        },
        {
          title: 'Cache-Aware Scheduling（缓存感知请求重排）',
          description:
            '如果按纯先来先服务（FCFS）交替执行不同文档的请求，Radix Tree 会频繁换入换出（缓存颠簸）；SGLang 按前缀树深度优先聚合共享相同前缀的等待请求集中批处理，让缓存命中率最大化！',
        },
        {
          title: 'Compressed FSM & Jump-Forward（单路径压缩跳跃）',
          description:
            '把 JSON Schema 转为正则再编译为最小化 DFA（确定有限自动机）。凡是自动机中连续只有唯一合法字符转移的链条（Singular Path），直接合并成一条“超边”，解码到此处时跳过 LLM Decode，一次性拼上对应 Token 转入小批量 Prefill 更新 KV！',
        },
      ],
      codeSection: {
        title: 'SGLang 双核伪代码：RadixCache 树匹配驱逐 & 压缩 FSM Jump-Forward',
        subtitle: '直观理解基数树节点分裂、LRU 剪枝与编译期状态机快进',
        code: `class RadixCache:
    def match_prefix(self, token_ids: list[int]):
        node, matched_kv_blocks, idx = self.root, [], 0
        while idx < len(token_ids):
            first_tok = token_ids[idx]
            if first_tok not in node.children:
                break
            child = node.children[first_tok]
            common_len = shared_prefix_len(child.key_tokens, token_ids[idx:])
            if common_len < len(child.key_tokens):
                # 部分匹配 -> 动态剖分边 (Split Node)，复用前半段 KV！
                child = self._split_node(child, common_len)
                matched_kv_blocks.extend(child.kv_blocks)
                idx += common_len
                break
            matched_kv_blocks.extend(child.kv_blocks)
            child.last_access = now()  # 刷新沿途命中节点的 LRU 时间戳
            node, idx = child, idx + common_len
        return node, matched_kv_blocks, token_ids[idx:]  # 仅对未命中的后缀跑 Prefill!

    def evict_lru_leaves(self, needed_blocks: int):
        # 将所有 ref_count == 0 的叶子节点放入最小堆，按 last_access 从最老叶子向上安全剪枝
        leaves = [n for n in self.all_leaves() if n.lock_ref == 0]
        heapify_by_last_access(leaves)
        while self.free_blocks < needed_blocks and leaves:
            victim = heappop(leaves)
            self.release_physical_blocks(victim.kv_blocks)
            parent = victim.unlink_from_parent()
            if parent.is_leaf() and parent.lock_ref == 0:
                heappush(leaves, parent)

def decode_with_compressed_fsm(llm, fsm, state, context_ids):
    if fsm.has_compressed_jump_edge(state):
        # 编译原理发威：唯一确定路径无需调 LLM，直接快进一串固定字节并转回 Prefill 补 KV！
        const_tokens, next_state = fsm.get_jump_tokens(state)
        llm.prefill_append(const_tokens)
        return const_tokens, next_state
    # 真正存在分支不确定性的状态：才调用大模型 + 合法词表掩码采样
    logits = llm.decode_one_step()
    logits[~fsm.allowed_vocab_mask[state]] = -float('inf')
    tok = sample(logits)
    return [tok], fsm. step(state, tok)`,
        annotations: [
          {
            id: 'radix-split',
            label: '① 基数树匹配与动态裂变',
            lines: '9-15',
            explanation:
              '若树里存着 [System + DocA]，新请求是 [System + DocB]，匹配到 System 结尾处发现分歧，当场将原长边一分为二，上半截 [System] 成为共享父节点，零浪费复用！',
          },
          {
            id: 'lru-leaf-evict',
            label: '② 引用锁保护的叶子 LRU 驱逐',
            lines: '21-30',
            explanation:
              '正在被活跃请求使用的节点 lock_ref > 0 绝不可驱逐；驱逐永远从 lock_ref == 0 的最冷树叶开始，若叶子的父节点因此变成新叶子才继续纳入候选堆，保护高频公共树干。',
          },
          {
            id: 'fsm-jump',
            label: '③ 压缩 DFA 状态机 Jump-Forward',
            lines: '33-37',
            explanation:
              '面对 {"user_name": " 这类由 Schema 100% 决定的文本，直接从预编译 DFA 超边拿到 Token 序列一步追加，比逐个 Token 跑大模型 Decode 快数倍！',
          },
        ],
      },
    },
    miniLab: {
      prompt: '最大化 RadixAttention 的多请求缓存命中率',
      sandboxTaskTip:
        '在上方沙盒中先点击「发送第 2 轮 Agent 追问」观察 94% 算力节省，再点击「插入同 System 新文档分支」与「模拟显存满 · LRU 驱逐叶子」观察剪枝顺序；随后切换到「核心二：压缩 FSM」开关 Jump-Forward 对比模型调用次数。',
      scenario:
        '显存池容量只够同时缓存 1 份大型代码库（Doc_A 或 Doc_B）。此时等待队列里按到达顺序排着 4 个请求：[Req1(Doc_A), Req2(Doc_B), Req3(Doc_A), Req4(Doc_B)]。SGLang 的缓存感知调度器（Cache-Aware Scheduler）会如何处理？',
      options: [
        {
          id: 'a',
          text: '严格按先来后到 1 → 2 → 3 → 4 执行，保证绝对公平',
          isCorrect: false,
          feedback:
            '按 A → B → A → B 交替执行会发生经典的“缓存颠簸（Cache Thrashing）”：算 Req2 时把 Doc_A 踢了，算 Req3 时又要把 Doc_A 重新算一遍并把 Doc_B 踢了，长文档命中率跌至 0%！',
        },
        {
          id: 'b',
          text: '按前缀树匹配聚合重排为 [Req1(Doc_A), Req3(Doc_A)] → [Req2(Doc_B), Req4(Doc_B)] 执行',
          isCorrect: true,
          feedback:
            '完全正确！先让同享 Doc_A 的 Req1 和 Req3 连续跑完（Req3 直接 100% 复用 Doc_A 的 Radix 节点），再换入 Doc_B 连续跑完 Req2 和 Req4，整体 Prefill 计算量直接砍半！',
        },
        {
          id: 'c',
          text: '彻底关闭 LRU 驱逐，显存满了就直接拒绝后续所有新请求',
          isCorrect: false,
          feedback:
            '缓存是用来加速而非阻塞新业务的，通过 lock_ref == 0 安全回收冷叶子正是 RadixCache 能长期稳定运行的关键。',
        },
      ],
    },
    blackBookBridges: [
      {
        book: '编译原理',
        bookFullTitle: '《编译原理》（龙书）',
        chapterRef: '第 3 章 · 词法分析、正则表达式转 NFA/DFA 与状态最小化',
        connection:
          'SGLang 的 Jump-Forward 与 XGrammar 约束解码，就是把龙书里的 Thompson 构造、子集构造、Hopcroft DFA 最小化以及下推自动机（PDA）搬到了大模型 Logits 采样器前面！',
        color: 'purple',
      },
      {
        book: '操作系统',
        bookFullTitle: '《现代操作系统》',
        chapterRef: '页面置换算法 (LRU) 与文件系统目录树缓存 (dentry / Page Cache)',
        connection:
          'RadixCache 在显存里管理前缀KV块的方式，与 Linux 内核用 Radix Tree / XArray 管理文件页缓存与 LRU 回收的哲学如出一辙。',
        color: 'emerald',
      },
    ],
  },
  {
    id: '05-strata-three-tier',
    number: '0.5',
    title: 'Strata 核心构造：突破显存墙的三级存储分层架构（双同名项目全解）',
    subtitle: '当单卡显存彻底装不下时：无论是百亿 MoE 权重还是百万长文 KV，向“三级岩层”要空间！',
    engineTag: 'Strata 双视角 · 3-Tier Memory',
    readingMinutes: 15,
    whyPainPoint: {
      headline: '为什么推理圈同时出现了两个叫“Strata”的热门技术？它们到底谁是推理引擎、各自解决什么绝境？',
      realWorldAnalogy:
        '英文单词 Strata 意为“地质岩层 / 层级”。当 GPU 寸土寸金的显存（书桌）再也摆不下时，人类只剩一条路——把主机内存 DRAM（书柜）和 NVMe SSD（地下档案库）串成“三级存储岩层”。有趣的是，占满书桌的有两类东西：① 消费级玩家想在 16GB 游戏卡上跑 125B 超大混合专家模型（书本身太重！）——催生了开源本地 C++ 推理引擎 Niko1221/Strata；② 云端大厂跑百万字超长上下文服务（读者的草稿笔记 KV Cache 太多！）——催生了构建在 SGLang 之上的顶会分层缓存系统 Strata！',
      coreBottlenecks: [
        {
          title: '本地绝境（Niko1221/Strata 要破的墙）：静态按层卸载被 PCIe 总线卡死',
          detail:
            '125B 模型 INT4 权重也要 ~65GB。传统工具把前 20 层放显卡、后 60 层放内存，结果每吐 1 个词都要老老实实把内存里几十 GB 的层跨 PCIe 搬一遍，速度跌到个位数 tok/s！但 MoE 模型每个词其实只激活不到 8% 的专家！',
        },
        {
          title: '云端绝境（SGLang-Strata 要破的墙）：Paged 碎页跨层拷贝带宽暴跌 80%',
          detail:
            '云端把几十 GB 长上下文 KV 卸载到 CPU/SSD 时，如果沿用 GPU 的 Layer-first 分页布局，取回 1 个页要跨 64 层发起 64 次几 KB 的细碎 DMA，PCIe/SSD 带宽根本喂不饱，且慢速加载会严重阻塞 GPU 计算产生大气泡！',
        },
      ],
    },
    visualizerId: 'strata-three-tier',
    deepDive: {
      summary:
        '把两个 Strata 放在一起对比学习，你会瞬间打通计算机体系结构中最精华的“多级存储局部性 + 异构数据布局 + 异步 DMA 掩盖延迟”三大内功心法：一个对稀疏激活的 MoE 专家权重做三级缓存，一个对长上下文 KV 页做三级缓存与布局转置！',
      keyTakeaways: [
        {
          title: 'Niko1221/Strata（独立本地推理引擎）：动态热点专家缓存 + 异步 DMA',
          description:
            '利用自然语言强烈的话题局部性（写代码时反复命中同一批编程专家），将常驻 Attention 与高频 Hot Experts 留驻 Tier-1 VRAM，温专家放 Tier-2 锁页内存（Pinned RAM），冷专家留 Tier-3 NVMe Direct-I/O；并在算第 L 层时利用路由预测异步 DMA 预取后续温专家，配合投机解码在单张消费卡跑出 50~90+ tok/s！',
        },
        {
          title: 'OSDI Strata（基于 SGLang 的分层 KV 框架）：异构内存布局解耦 + GPU 辅助 I/O',
          description:
            'GPU 端维持逐层计算最高效的 Layer-first 布局，而在 CPU DRAM 与 SSD 端转置为 Page-first 布局（同一页的所有层紧挨成 MB 级连续大块），并启动专门的 GPU I/O CUDA Kernel 并发搬运与在线转置，消除碎页带宽浪费！',
        },
        {
          title: 'Cache-Aware Delay-Hit 调度（隐藏加载延迟）',
          description:
            '云端 Strata 调度器精确估算每个请求从 DRAM 或 SSD 拉回 KV 的耗时，先调度已在 HBM 命中的请求上 GPU 计算，让慢速 I/O 在后台与计算完全重叠（Overlapping），将长文本 TTFT 降低最高达 5 倍！',
        },
      ],
      codeSection: {
        title: '双剑合璧伪代码：本地 MoE 动态三级专家调度 vs 云端分层 KV 布局转置',
        subtitle: '对比两大 Strata 如何用异步流水线与空间局部性征服 PCIe 带宽墙',
        code: `# =====================================================================
# 视角 A: 本地独立推理引擎 (Niko1221/Strata) —— 3-Tier MoE 动态热点专家流水线
# =====================================================================
class LocalStrataMoEEngine:
    def forward_moe_layer(self, layer_idx: int, hidden_states, next_layer_hint):
        # 1. 计算与通信重叠：在算当前层的同时，利用异步 DMA 流后台预取下一层可能命中的温专家！
        with torch.cuda.stream(self.dma_prefetch_stream):
            for exp_id in next_layer_hint:
                if self.tier_map[layer_idx + 1, exp_id] == "TIER2_PINNED_RAM":
                    self.promote_warm_to_vram_async(layer_idx + 1, exp_id)

        # 2. MoE Router 选出当前 Token 激活的 Top-K 稀疏专家 (例如 128 选 8)
        top_k_experts, routing_weights = self.routers[layer_idx](hidden_states)
        out = torch.zeros_like(hidden_states)
        for exp_id, w in zip(top_k_experts, routing_weights):
            expert_weights = self.ensure_in_vram(layer_idx, exp_id)  # ~85%+ 直接命中 Tier-1 VRAM!
            self.freq_tracker.record_hit(layer_idx, exp_id)          # 更新热度用于后台升降级
            out += w * run_quantized_expert_mlp(hidden_states, expert_weights)
        return out

# =====================================================================
# 视角 B: 云端分层缓存系统 (Strata on SGLang) —— 异构布局转换 & GPU-Assisted I/O
# =====================================================================
class ServerStrataHierarchicalKV:
    def offload_page_to_host(self, page_id: int, gpu_kv_layers: list[torch.Tensor]):
        # GPU HBM 是 Layer-first: 64 个独立层张量，每层里该页只有 16KB 碎块
        # 写入 Host DRAM / NVMe 前，聚合转置为 Page-first 连续大块 (64 * 16KB = 1MB 连续内存!)
        contiguous_host_page = self.pinned_host_pool[page_id]  # shape: [NumLayers, PageTokens, Dim]
        gpu_assisted_gather_io_kernel(src_layers=gpu_kv_layers, page_id=page_id, dst=contiguous_host_page)

    def reload_pages_overlapped(self, req_a_hbm_ready, req_b_ssd_pages):
        # 缓存感知重叠调度：一边在计算流跑已命中的 Req-A，一边在 I/O Kernel 满带宽拉回 Req-B 的连续大页！
        launch_io_stream(lambda: gpu_assisted_scatter_io_kernel(req_b_ssd_pages, self.gpu_kv_layers))
        compute_prefill_on_main_stream(req_a_hbm_ready)  # 完美掩盖 Req-B 的 PCIe/SSD 加载气泡！`,
        annotations: [
          {
            id: 'local-moe-dma',
            label: '① 本地 Strata：异步 DMA 预取重叠',
            lines: '6-11',
            explanation:
              '独立 CUDA Stream 绑定 PCIe DMA 引擎搬运 Pinned RAM（锁页内存）中的温专家，不占用主计算流的 SM 算力，把跨总线延迟藏在当前层的矩阵乘背后。',
          },
          {
            id: 'local-moe-locality',
            label: '② 本地 Strata：稀疏路由热点缓存',
            lines: '13-19',
            explanation:
              'MoE 虽然总参数上千亿，但单 Token 仅走极少数专家路径且话题具有时间局部性，动态缓存让小显存避免每步全量换层。',
          },
          {
            id: 'server-layout-transpose',
            label: '③ 云端 Strata：Layer-first ↔ Page-first 解耦',
            lines: '25-30',
            explanation:
              '一举消灭“分页导致跨层碎片 I/O”的死结：主机和 SSD 按整页全层连续打包存储，单次大块读取吃满 PCIe 与 NVMe 顺序带宽！',
          },
          {
            id: 'server-overlap-sched',
            label: '④ 云端 Strata：缓存感知计算/加载交织',
            lines: '32-36',
            explanation:
              '调度器知道哪些请求的数据还在 DRAM/SSD 路上，先让已在 HBM 的任务跑计算，彻底消灭 GPU 空等 I/O 的气泡。',
          },
        ],
      },
    },
    miniLab: {
      prompt: '辨析三级存储推理架构中的性能杀手',
      sandboxTaskTip:
        '在上方沙盒顶部分别体验「视角一：本地 Niko1221/Strata」（切换写代码/写古诗，并开关异步 DMA）和「视角二：云端 SGLang-Strata」（开关 GPU-Assisted I/O 观察 PCIe 带宽从 19% 飙至 91%）！',
      scenario:
        '无论是云端 Strata 从 CPU/SSD 拉回超长上下文 KV Cache，还是本地 Strata 从主机内存拉取千亿 MoE 温专家权重，为什么它们都极力避免使用普通的操作系统分页内存（Pageable Memory）做同步小块拷贝？',
      options: [
        {
          id: 'a',
          text: '因为小碎块拷贝喂不饱 PCIe/NVMe 带宽，且未锁页内存无法由 DMA 直接异步搬运、同步停等还会让 GPU 算力空转产生巨大气泡',
          isCorrect: true,
          feedback:
            '一针见血！硬件 DMA 引擎要求物理地址固定（Pinned Memory / Direct-I/O），且只有大块连续传输（如 Page-first 聚合）加上“计算流与传输流双流并行重叠”，才能打破 PCIe 带宽与延迟墙！',
        },
        {
          id: 'b',
          text: '因为主机 DDR5 内存保存浮点数会丢失精度',
          isCorrect: false,
          feedback:
            '存储介质不会改变二进制比特的值，瓶颈完全在于总线传输带宽利用率与同步阻塞延迟。',
        },
        {
          id: 'c',
          text: '因为 NVMe SSD 不支持读取超过 4KB 的文件',
          isCorrect: false,
          feedback:
            '恰恰相反，NVMe SSD 最擅长大块连续并发 Direct-I/O 读取（可达 7~14 GB/s），最怕细碎随机小 I/O！',
        },
      ],
    },
    blackBookBridges: [
      {
        book: 'CSAPP',
        bookFullTitle: '《深入理解计算机系统》',
        chapterRef: '第 6 章 · 存储器层次结构、空间局部性与总线 DMA 传输',
        connection:
          'Strata 的三级存储（VRAM -> DRAM -> NVMe）和 Page-first 空间局部性重排，就是 CSAPP 第 6 章存储器金字塔在 AI 时代最教科书级的工业实战！',
        color: 'amber',
      },
      {
        book: '操作系统',
        bookFullTitle: '《现代操作系统》',
        chapterRef: 'I/O 子系统 · 锁页内存 (Pinned Memory)、DMA 与 Direct-I/O',
        connection:
          '为什么必须绕过 OS Page Cache 用 Direct-I/O 读冷专家？为什么 DMA 必须锁住虚拟页禁止换出？操作系统 I/O 章节给出了全部底层答案。',
        color: 'emerald',
      },
    ],
  },
  {
    id: '06-pd-disaggregation',
    number: '0.6',
    title: '全景总装与黑书桥梁：PD 分离架构与四大黑皮书星图',
    subtitle: '把推理引擎拆成跨网协作的两大集群，并开启你的四大黑书进阶之旅',
    engineTag: '现代总装 · Disaggregated Serving',
    readingMinutes: 10,
    whyPainPoint: {
      headline: '既然 Prefill 渴求算力、Decode 渴求显存带宽，强行把它们绑在同一台机器上是不是终极妥协？',
      realWorldAnalogy:
        '就像一家既接“千人宴会备菜（Prefill 大批量高算力）”又接“吧台精致单杯调酒（Decode 低延迟高响应）”的餐厅：如果挤在同一个后厨，宴会大锅一开火，吧台客人的酒就半天上不来（尽管用了 Chunked Prefill 缓解，仍会互相争抢算力与并行配置）。现代超大规模推理集群干脆拆成“中央备菜厨房（Prefill 集群）”和“前厅调酒吧台（Decode 集群）”，备好的半成品（KV Cache）通过超高速气动管道（400G/800G RDMA 网络）瞬间直达吧台！',
      coreBottlenecks: [
        {
          title: '混部架构的硬件与并行度冲突',
          detail:
            'Prefill 最适合较小的 Batch + 较高的 Tensor Parallelism（快速压低 TTFT）；而 Decode（尤其是大 MoE）最适合超大 Batch + 大规模 Expert Parallelism（摊薄权重带宽）。混部在同一实例上导致两边都无法达到最优性价比。',
        },
        {
          title: '拆开后的新挑战：高速跨机 KV Cache 传输网络',
          detail:
            '一段 16K 上下文产生的 KV Cache 可达上百 MB 甚至数 GB。如果走传统 TCP/IP 内核协议栈多次拷贝，传输耗时比重新算一遍还慢！必须依赖 GPUDirect RDMA 零拷贝按层流式传输。',
        },
      ],
    },
    visualizerId: 'pd-disaggregation',
    deepDive: {
      summary:
        '走完这 6 节课，你已经亲手在脑海里组装出了一台集 vLLM（PagedAttention + Chunked Prefill）、SGLang（RadixAttention + 压缩 FSM）、Strata（三级分层存储与异步 I/O）以及 PD 分离（跨节点 RDMA 流式协同）于一体的现代最前沿推理引擎！回望整条链路，你会惊讶地发现：没有任何一个“AI 魔法”是凭空变出来的，它们全都是计算机四大黑皮书经典原理在 GPU 时代的华丽重现。',
      keyTakeaways: [
        {
          title: '按层流式传输（Layer-wise KV Streaming）',
          description:
            'Prefill 节点不必等全部 64 层都算完才发网络包——第 0 层一算完，网卡 RDMA 引擎立刻在后台把第 0 层的 KV 页直射进 Decode 节点的物理显存块，等最后一层算完时，98% 的 KV 已经跨网传完了！',
        },
        {
          title: '全局前缀感知路由（如 Mooncake / SGLang Router / Dynamo）',
          description:
            '网关层维护分布式 KV 缓存目录（类似分布式 RadixTree + Strata 多级存储池），把新请求优先路由到已持有最长公共前缀缓存的节点。',
        },
        {
          title: '带着问题去读“四大黑书”：降维打击般的学习体验',
          description:
            '现在当你翻开《CSAPP》《操作系统》《计算机网络》《编译原理》时，书里的页表、Cache 行、DMA、滑动窗口、拥塞控制与 DFA 状态机，再也不是枯燥的考试名词，而是你刚刚亲手调教过的百亿大模型引擎零件！',
        },
      ],
      codeSection: {
        title: 'PD 分离协调器：按层异步 RDMA 直传 KV 页流水线',
        subtitle: '连接 Prefill 实例、高速 RDMA 网络与 Decode Paged 显存池',
        code: `class DisaggregatedPrefillWorker:
    def run_prefill_and_stream_kv(self, req, decode_node_addr, remote_phys_blocks: list[int]):
        h = embed_tokens(req.prompt_ids)
        rdma_handles = []

        for layer_idx, layer in enumerate(self.layers):
            # 1. 在 Prefill 专用算力卡上完成第 layer_idx 层的 GEMM 与 Attention
            h, k_layer, v_layer = layer.forward_prefill(h)

            # 2. 算完一层立刻发起非阻塞 GPUDirect RDMA Write (绕过双方 CPU 与内核协议栈！)
            # 直接将本层 KV 写入远端 Decode 节点已分配好的非连续 Paged 物理块地址！
            handle = self.rdma_nic.ibgda_write_async(
                local_tensors=(k_layer, v_layer),
                remote_addr=decode_node_addr,
                remote_layer=layer_idx,
                remote_block_table=remote_phys_blocks,
            )
            rdma_handles.append(handle)

        first_token = sample(lm_head(h[:, -1:]))
        # 3. 等待最后一层微小传输收尾，通知 Decode 节点接棒进入大 Batch 流式吐字！
        wait_all(rdma_handles)
        rpc_notify_decode_ready(decode_node_addr, req.id, first_token)`,
        annotations: [
          {
            id: 'layerwise-rdma',
            label: '① 边算边传隐藏网络耗时',
            lines: '6-18',
            explanation:
              '第 0 层算完瞬间网卡就开始后台跨网搬运，与第 1..63 层的 GPU 计算完全并行，实现近似零额外开销的跨机状态交接！',
          },
          {
            id: 'zero-copy-paged',
            label: '② GPUDirect RDMA 直写远端分页池',
            lines: '12-17',
            explanation:
              '不经过主机内存拷贝、不走传统内核 TCP 分段组装，网卡直接通过 PCIe P2P 读取本地显存并按远端 Block Table 散列写入目标显存块。',
          },
          {
            id: 'handover',
            label: '③ 首字交接与集群解耦',
            lines: '20-23',
            explanation:
              'Prefill 节点交出首个生成词后即刻抽身迎接下一个重算力请求，后续上千步带宽受限的自回归吐字全部交由高批次 Decode 集群稳稳托住。',
          },
        ],
      },
    },
    miniLab: {
      prompt: '检验全栈贯通：推理引擎与四大黑书的灵魂映射',
      sandboxTaskTip:
        '在上方沙盒先拖动「跨节点互联带宽」滑块从 400Gbps 拉低到 25Gbps 观察网络如何成为新瓶颈；然后逐一点亮下方 5 组「推理引擎 ↔ 四大黑皮书」星图卡片！',
      scenario:
        '回顾整个先导篇，以下哪一组“现代推理引擎核心技术 → 计算机黑皮书经典原理”的对应关系是【完全准确】的？',
      options: [
        {
          id: 'a',
          text: 'vLLM PagedAttention → 操作系统虚拟内存页表与写时复制；SGLang 压缩 FSM → 编译原理正则转最小化 DFA；Strata 三级卸载 → CSAPP 存储器层次结构与异步 DMA；PD 分离 KV 直传 → 计算机网络零拷贝高吞吐传输',
          isCorrect: true,
          feedback:
            '满分通关！你已经彻底看穿了前沿 AI Infra 与计算机四大底层基石之间的血脉联系。带着这张全景地图进入接下来的四大黑皮书模块，每一章都会有豁然开朗的通透感！',
        },
        {
          id: 'b',
          text: 'PagedAttention 来自编译原理词法分析，而压缩 FSM 来自计算机网络 ARP 协议',
          isCorrect: false,
          feedback:
            '正好张冠李戴啦：PagedAttention 源自操作系统的分页虚拟内存，而压缩 FSM（有限状态机）源自编译原理龙书的自动机理论。',
        },
        {
          id: 'c',
          text: '有了大模型推理框架后，传统计算机四大黑皮书里的底层原理已经过时不再被使用了',
          isCorrect: false,
          feedback:
            '恰恰相反！越到算力与显存逼近物理极限的前沿系统，胜负手越取决于对体系结构、操作系统、网络和编译原理这四大基石的极致运用。',
        },
      ],
    },
    blackBookBridges: [
      {
        book: '计算机网络',
        bookFullTitle: '《计算机网络：自顶向下方法》',
        chapterRef: '可靠传输、拥塞控制与数据中心高性能网络 (RDMA / RoCEv2)',
        connection:
          '跨机百万 Token KV 块与分布式专家并行（EP All-to-All）对微秒级延迟、零丢包流控与拥塞控制提出了极致苛刻的要求。',
        color: 'sky',
      },
      {
        book: 'CSAPP',
        bookFullTitle: '《深入理解计算机系统》',
        chapterRef: '全书贯通 · 从比特、指令、存储器山到系统级 I/O 与网络通信',
        connection:
          '先导篇圆满收束，下一站即可无缝开启第一本黑皮书《CSAPP》的深度可视化之旅！',
        color: 'amber',
      },
    ],
  },
];
