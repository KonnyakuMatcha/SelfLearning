# SelfLearning · 从大模型推理引擎到计算机“四大黑书”可视化课程

一套**深入浅出、拒绝死记硬背**的交互式计算机底层与 AI Infra 自学课程。

不再孤立地硬啃七八百页的黑皮书，而是**先亲手通过交互沙盒“可视化构造”现代大模型推理引擎（vLLM · SGLang · Strata）**，直面算力屋脊线、显存碎片、前缀复用与三级存储带宽墙，再顺着真实的系统痛点降维攻克 **《深入理解计算机系统 (CSAPP)》《现代操作系统》《计算机网络：自顶向下方法》《编译原理 (龙书)》** 四大基石！

## 课程模块结构

### 🔥 先导实战篇（模块 0 · 已完成全部 6 节交互沙盒）
1. **0.1 地基构造**：自回归两阶段（Prefill vs Decode）、KV Cache 与 Roofline 带宽墙沙盒
2. **0.2 高并发调度器**：Static Batching → Continuous Batching → Chunked Prefill 迭代时间轴模拟器
3. **0.3 vLLM 核心构造**：PagedAttention 逻辑块/页表/物理块映射与 Copy-on-Write 写时复制模拟器
4. **0.4 SGLang 核心构造**：RadixAttention 基数树自动前缀缓存与编译期压缩 FSM 跳跃解码（Jump-Forward）
5. **0.5 Strata 核心构造**：突破单卡显存墙的三级存储分层架构（双同名项目全透视：本地千亿 MoE 引擎 `Niko1221/Strata` vs 云端 SGLang 长文本分层 KV 框架 `Strata`）
6. **0.6 全景总装与黑书桥梁**：PD 分离（Prefill-Decode Disaggregation）与“推理引擎 ↔ 四大黑皮书”全栈交互星图

### 📚 正篇：计算机“四大黑书”交互路线图（20 个核心沙盒持续建设中）
* **第一卷**：《深入理解计算机系统》(CSAPP)
* **第二卷**：《现代操作系统》& OSTEP
* **第三卷**：《计算机网络：自顶向下方法》
* **第四卷**：《编译原理》（龙书）

## 本地运行指南

```bash
npm install
npm run dev
```

构建静态站点（已内置 `.github/workflows/deploy.yml` 支持推送后自动部署至 GitHub Pages）：

```bash
npm run build
```
