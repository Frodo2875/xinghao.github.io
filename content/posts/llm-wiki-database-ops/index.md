---
title: "LLM Wiki 源码拆解：从采集超时到代理心跳"
date: 2026-12-18T11:00:00+08:00
draft: false
slug: llm-wiki-database-ops
description: "从 nashsu/llm_wiki v0.6.13 源码复算关键词、向量、RRF 与一跳扩展，讨论数据库采集告警如何关联历史证据。"
summary: "五张 Wiki 页，三条返回结果。沿着 Rust 源码算一遍，看看一篇没有命中查询词的手册如何进入前三，以及值班时还缺哪些证据。"
series: ["数据库智能运维"]
series_order: 7
categories: [技术笔记]
tags: [LLM Wiki, 智能运维, 数据采集, RAG]
math: true
showTableOfContents: true
build:
  publishResources: false
---

一批数据库实例同时报“采集超时”。翻历史工单，最像的是上个月那次超时复盘。但我更想先知道，**这些实例是不是共用一台采集代理？代理上一次心跳是什么时候？**

假设《代理心跳核验》全文没有“采集超时”里的任何一个字，向量检索也没找到它。它依然能排进前三。原因藏在返回结果前的最后一步：给关联页留位置。

上个月同事已经翻过工单和手册了。换我值班，还得从头找一遍吗？

[Karpathy 的想法](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f)是把上次整理的结果留下来。原件留着备查，另给 LLM 一份写作约定，让它把分散在几份资料里的事实写成相互引用的 Markdown 页面。新资料来了，再对照旧页补证据、标出有出入的地方。这层能接着改、接着用的页面，就是 LLM Wiki。

## 从一份工单到一组可检索的页面

上次写[《Agent 技术追踪》]({{< relref "/posts/agent-technology-tracking" >}})时提到了这个思路。这次顺着下图，读的是 [nashsu/llm_wiki 的 v0.6.13 快照](https://github.com/nashsu/llm_wiki/tree/e08cfce65aad8b76b13546a081c1a8d4422b70c3)，下文行号均指向 `e08cfce`。

{{< wiki-architecture >}}

常见的分块 RAG 会更新工单对应的文本块和索引，提问时再拼接召回的片段。Wiki 还多问一句，**工单改了，哪几页也得跟着改？** Karpathy 提到，小库翻[目录](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f)就能用。下文的关键词检索、可选向量检索、RRF 和图扩展是[这个版本的选择](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/search.rs#L420-L486)。

**下文工单、手册和页面均为构造示例，未实际运行模型。** 假设 DBA 手册和排查 SOP 已经入库，分别整理成 D《代理心跳核验》和 B《采集断点排查》。

> **DBA 手册 §3.2**　代理每 60 秒上报一次心跳。中心连续三个周期没收到，核对代理发送记录和中心接收记录。
>
> **工单 T17**　09:05，代理甲下 20 台实例中有 18 台采集超时。按手册 §3.2 查，中心最后一次收到甲的心跳是 08:59。原因待查。

1. **判断是否重做。** 按来源标识查缓存，核对解析文本的 SHA-256，再检查上次写出的文件是否都在。删掉一张产物页，即使原文没改也会重新处理。反过来，只改了整理规则，原文哈希不会变，回填旧资料时要考虑主动重跑。[缓存判定](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src/lib/ingest-cache.ts#L67-L99)
2. **拆出事实和关系。** `buildAnalysisPrompt` 结合用途、目录和结构约定，让模型辨认实体、已有条目和冲突。长资料超出预算时，先分块分析并滚动汇总。假设可用正文预算为 40,000，目标块长为 $40{,}000\times0.55=22{,}000$，重叠目标为 $22{,}000\times0.08=1{,}760$。这两个数按文本长度计算，实际分界会随段落调整。[分析入口](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src/lib/ingest.ts#L1037-L1083) · [切分与检查点](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src/lib/ingest.ts#L3240-L3280)
3. **把结果写回 Wiki。** 第二阶段生成 `FILE` 块，需要人判断的内容还可以写进 [`REVIEW` 块](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src/lib/ingest.ts#L2599-L2605)。程序校验文件路径，区分待审建议和页面。更正一张工单时，只有这一个来源的页面可替换旧正文，多来源页面则合并并整理 `sources`。这能避免已撤回的故障结论被原样拼回去。[生成](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src/lib/ingest.ts#L1132-L1190) · [路径校验](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src/lib/ingest.ts#L578-L601) · [合并写入](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src/lib/ingest.ts#L2266-L2291)

读 T17 时，模型按[分析提示](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src/lib/ingest.ts#L2434-L2492)对照目录。假设 D 的简介里有“DBA 手册 §3.2”，就有了复用 D 的线索。“18 台告警实例都挂在甲下面”写进复盘 A，排查顺序补到 B。至于甲有没有停，工单没说。

按[生成约定](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src/lib/ingest.ts#L2535-L2588)，本例让模型写一份 T17 摘要，另用两个 `FILE` 块分别写 A 和 B。下面只摘 A 的 Markdown 正文。后面手算也省去 `title`、`sources` 等页头字段，免得重复计分。

```markdown
# 采集超时复盘

09:05，甲下 18/20 台告警。
按 [[d]] 查中心记录。
末次心跳 08:59。
原因待查。原单 T17。
```

B 里只需补一句“多台实例一起断报，先查是否共用代理，再按 `[[d]]` 核对”。**D 里还要补上指回 A、B 的链接吗？** 不用。检索时，Rust [按文件名等别名找到目标，把两个方向都记进邻接表](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/search.rs#L567-L599)。报表页 C 和执行计划页 E 原本就在库里，这次没动。

![工单 T17 经分析后新建复盘 A、补充排查页 B，两页都指向已有的手册页 D。](wiki-ingest.svg)

再来一张 T18，心跳正常，样本却卡在入库前。若模型把这条例外写回 B 的原路径，程序会[合并来源并尝试合并正文](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src/lib/page-merge.ts#L109-L156)。我会核对 B 里有没有留下“心跳正常，继续查入库”这一支。合并失败也可能只留下新正文，`sources` 里有两张单，不代表两条经验都还在。

## 手算一次“采集超时”

从 [Agent 的 `run_wiki_search`](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/agent/tools.rs#L942-L997) 进入 Rust 的 [`search_project_inner`](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/search.rs#L327-L495)。这里显式取 $K=3$，只看这个函数返回的三页。[搜索框](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src/lib/search.ts#L62-L77)传入 20，[Agent 工具未传页数时](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/agent/tools.rs#L651-L659)默认取 5。以下是**构造的五页小样本**，距离是假设值，便于逐项复算。

| 页 | 标题 | 正文线索与链接 |
| :-- | :-- | :-- |
| A | 采集超时复盘 | 指向 `[[d]]` |
| B | 采集断点排查 | 指向 `[[d]]` |
| C | 报表变慢 | 写有“查询超时”，指向 `[[e]]` |
| D | 代理心跳核验 | 核对代理最近一次上报 |
| E | 报表执行计划 | 比较执行计划 |

文件依次叫 `a.md` 到 `e.md`。每个标题在文件首行写一次，格式为 `# 标题`。除表中标题和线索外，其余内容均不命中查询词。双中括号表示 Wiki 链接。

### 第一步：关键词给 A 打了 118 分

[分词函数](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/search.rs#L995-L1027)把超过两个字符的中文词拆成相邻字对，保留非停用单字和整词，最后去重。这次得到八项：

字对有“采集、集超、超时”，单字有“采、集、超、时”，再加上整词“采集超时”。

[`score_file`](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/search.rs#L928-L970) 统计命中了几种词。完整短语还要另外计分。把[权重常量](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/search.rs#L12-L26)代入：

$$
S=200F+50H+20n+5t+b
$$

$F$ 表示不带扩展名的文件名与查询完全相等，$H$ 表示标题与文件名组成的文本含完整短语，成立取 1，否则取 0。$n$ 是完整短语在文件中出现的次数，最多计 10 次。$t,b$ 分别是标题区域和整个文件命中的不同词数。

**首行标题也在文件里。** A 的标题命中八项，文件再次命中八项，完整短语出现一次。文件名为 `a`，没有精确匹配加分。

- A 得 $50+20+5\times8+8=118$。
- B 只命中“采集、采、集”，得 $5\times3+3=18$。
- C 只在正文命中“超时、超、时”，得 3 分。D、E 均未入榜。

### 第二步：向量把 B 推到了第一

写向量时，程序把[页标题、章节路径和块正文](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src/lib/embedding.ts#L353-L362)拼在一起。这里的块服务于检索，与前面为读完长工单所做的切分用途不同。

原始架构图中写了“ANN 余弦相似度”。实际 [LanceDB 调用](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/vectorstore.rs#L618-L668)没有显式指定余弦度量，也不能仅凭这个调用断定启用了近似索引。复算从程序收到的距离 $d_i$ 开始。块分 $s_i$ 越大，距离越小。

$$
s_i=\frac{1}{1+d_i}
$$

每页按块分降序排列。最好的块全额计分，其他命中块合计取 30%，最多补到 1。[按页聚合](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/search.rs#L802-L851)

$$
V=s_1+\min\left(0.3\sum_{i>1}s_i,\ 1-s_1\right)
$$

以 B 为例，两个块的距离分别是 0.25 和 1，换算成块分是 0.80 和 0.50。第二块只贡献 30%，所以 $V_B=0.80+0.30\times0.50=0.95$。

| 页 | 块距离 | 块分 | 页分 |
| :-- | :-- | :-- | --: |
| A | 1 | 0.50 | 0.50 |
| B | 0.25、1 | 0.80、0.50 | 0.95 |
| C | $1/3$ | 0.75 | 0.75 |

假设只有这四个块进入向量结果，向量榜就是 **B、C、A**。这里的 0.95 只用于排序，不能解释成“有 95% 的概率是代理故障”。

### 第三步：两份榜单怎么合并

关键词的 118 分和向量的 0.95 没有共同量纲。[倒数排名融合（RRF）](https://cormack.uwaterloo.ca/cormack/cormacksigir09-rrf.pdf)只看名次。该版本[固定常数为 60](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/search.rs#L497-L539)，名次从 1 开始，缺席的榜单不贡献分数。

$$
R(p)=\sum_{j\,:\,p\in L_j}\frac{1}{60+r_j(p)}
$$

B 在关键词榜排第二，向量榜排第一。把这两个名次代入：

$$
R(B)=\frac{1}{62}+\frac{1}{61}\approx0.032522
$$

| 页 | 关键词榜 | 向量榜 | 融合分 |
| :-- | --: | --: | --: |
| B | 2 | 1 | 0.032522 |
| A | 1 | 3 | 0.032266 |
| C | 3 | 2 | 0.032002 |

A 和 B 各有一个第一名，抵消后只需比较第二名和第三名。B 胜出。若没有向量命中，代码会[跳过融合](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/search.rs#L434-L486)，保留关键词顺序，仍然执行下面的图扩展。

### 第四步：为什么 D 挤掉了 C

程序把 [Wiki 链接和页头的 `related`](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/search.rs#L707-L727) 转成双向邻接关系。从排好序的前 $\min(K,20)$ 页出发，只走一步，排除已经作为起点的页。每个起点给相邻的候选页各投一票，票重是起点名次的倒数。[邻居计分](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/search.rs#L581-L634)

$$
G(x)=\sum_{i\,:\,p_i\leftrightarrow x}\frac{1}{i}
$$

排第一的 B 和排第二的 A 都链接到 D，所以 $G(D)=1+1/2=1.5$。E 只得到 C 的一票，$G(E)=1/3$。

{{< wiki-ranking >}}

**留几个位置？** 设 $v$ 为向量命中页数。$K\ge2$ 时，[预留名额](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/search.rs#L541-L553)按下式向上取整，至少一个，最多 $K-1$ 个。$K=1$ 时不扩展。

$$
q=\left\lceil 0.30K-0.15\min(v,K)\right\rceil
$$

本例 $K=v=3$，所以 $q=\lceil0.45\rceil=1$。前两席保留 B、A，最后一席给 D。**这里先分配名额，再把邻居追加到末尾。** 邻居票数 1.5 和融合分 0.032002 不会放在一起比较。没有合适的邻居时，名额还给原榜。[结果拼装](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/search.rs#L634-L692)

保持向量开启，把图里的返回页数改成 2，A 给 D 投了票，自己却被挤出结果。源码里的 15%～30% 是取整前的比例，此时实际占了一半。[仓库测试](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/search.rs#L2250-L2291)还验证了一个容易误读的情况：没有向量输入，只要补进邻居，模式也能显示为 `hybrid`。判断向量是否命中要看 `vectorHits`。

## 图谱边权怎么计算

原始架构图虚线框里的“四信号加权”用于 [Wiki 图谱边权](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src/lib/wiki-graph.ts#L295-L317)。它衡量两页之间的关联程度。上面给 D 分配名额的 Rust 函数没有调用这套公式。

$$
W=4M+3L+1.5\,\mathrm{AA}+T
$$

$$
\mathrm{AA}=\sum_{z\in N(u)\cap N(v)}
\frac{1}{\ln\max(2,\deg z)}
$$

这里的 $M$ 是共享来源数，$L$ 是两个方向的直链数，$T$ 从[页面类型表](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src/lib/graph-relevance.ts#L33-L46)查出。$\mathrm{AA}$ 是 Adamic–Adar 指数，衡量共同邻居的贡献，度数按[入链数加出链数](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src/lib/graph-relevance.ts#L187-L196)计算。两页都指向一份仅有 2 条边的专用手册，贡献为 $1/\ln 2\approx1.44$；都指向有 100 条边的总目录，只贡献约 0.22。**共同引用越普遍的页面，越难说明两个故障相似。** [计算实现](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src/lib/graph-relevance.ts#L308-L348)

## 智控平台如何用好这三页

回到[统一纳管与采集链路]({{< relref "/posts/数据库智控平台与数据采集" >}})。我会先让 Wiki 帮值班人员决定**下一步查什么**，实时数据仍从现有系统读取。

| 要回答的问题 | 去哪里核对 |
| :-- | :-- |
| 超时集中在哪儿？ | 按告警时刻的 CMDB 关系，将实例映射到代理、机房和业务。比较每台代理下超时实例数与应采实例数。 |
| 为什么要查心跳？ | B 和 A 都引用了 D。打开 D 核实适用版本、检查项及原工单。只拿到关联标题时，先读原页。 |
| 这一次也成立吗？ | 对齐代理心跳、任务执行时间、中心接收时间和入库时间。心跳正常、中心已收、入库滞后时，先查消费积压与写入延迟。 |

举个假设。代理甲下 20 台有 18 台超时，代理乙下 80 台有 2 台超时。全局看只有 **20%**，按代理拆开却是 **90% 和 2.5%**。这时我会优先核查甲的共同链路，同时保留乙的两条例外。单凭这个比例，还不能认定甲宕机。

在智控平台里，我会把 D 写成核验单。手册给口径，SOP 给步骤，工单留下当时的证据和例外。比如“连续三个周期”旁边就附手册版本和 §3.2，B 则注明 SOP 条款和工单号 T17、T18。只在启用周期心跳的代理上用这条规则。换了上报周期，先核对版本，不能把三分钟写死。

假设这次也在 09:05 告警。按代理编号查中心数据库的实时心跳表，末次心跳是 08:59，按手册算已过六个周期。若代理在 09:04 还发过心跳，我会用同一条消息的编号核对中心接收日志。中心收到了，库里却没更新，就先查写入延迟，别急着重启代理。**Wiki 给出查法，监控记录验证条件，根因和处置由值班 DBA 结合两端证据判断。**

这里有个容易漏掉的细节。D 如果是纯图扩展页，[返回摘要](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/search.rs#L678-L689)只说明它是谁的邻居。[Agent 工具](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/agent/tools.rs#L942-L996)会附带路径等信息，[引用上下文](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/agent/context.rs#L218-L263)还有长度限制。**搜到手册、读过手册、现场证据符合手册，是三件不同的事。**

试点时，我会选 20 张已结案的采集工单，隐藏结论，按各自事发前的知识版本回放。固定只取三页，分别比较关键词榜、融合榜和扩展后的结果。前两组从 [图扩展调用前](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/search.rs#L464-L486)截取，只关闭向量仍会补邻居。记录前三页命中 DBA 指定证据的工单数，也记下被关联页挤走的关键证据。比较新增命中和丢失的证据，再决定是否为关联页预留位置。

还有一个工程限制。这个版本每次执行 `wiki.search` 都要[遍历 Wiki 目录](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/search.rs#L350-L413)，最多扫描 [10,000 个 Markdown 文件](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src-tauri/src/commands/search.rs#L20-L26)。我会把高频采样留在时序库，只把脱敏复盘、指标口径和操作手册写进 Wiki。按告警事件生成查询，避免同一代理下的 18 台实例重复检索。

[保存问答](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src/components/chat/chat-message.tsx#L565-L616)会写入 `wiki/queries/`，并更新索引和日志。试点时要把候选问答与正式库隔离，按权限过滤来源。手册改名后，用[结构检查](https://github.com/nashsu/llm_wiki/blob/e08cfce65aad8b76b13546a081c1a8d4422b70c3/src/lib/lint-structural-core.ts#L182-L219)核对引用，再由 DBA 复核内容。否则，下次告警时，失效的手册链接就可能让 D 从前三页里消失。
