---
title: "Agent技术追踪"
date: 2026-12-09T19:53:00+08:00
draft: false
slug: agent-technology-tracking
description: "以 Karpathy 的 LLM Wiki 为例，梳理如何发现、核实并验证 Agent 的早期技术线索。"
summary: "从作者原文和早期仓库发现 Agent 新技术，记录证据与成熟度，再把值得跟进的线索变成可验证的小实验。"
categories: [技术笔记]
tags: [Agent, LLM Wiki, 智能运维]
showTableOfContents: true
---

2026 年 4 月 4 日，Karpathy 在 GitHub Gist 发布了 LLM Wiki。他提出让模型把原始资料逐步整理成一套可持续维护、彼此链接的 Markdown 知识库。一个 Gist 已经足以说明技术机制、使用场景和验证方向。对 Agent 工程来说，这正是值得尽早捕捉的信号。 [LLM Wiki 原始文档](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f)

## 从一手材料发现新方向

优先追作者、维护者和工程团队。Gist、设计提案、首个提交、小型演示和工程博客都可能比正式发布更早解释一个思路。看到转载时，顺着链接找到原始材料，记下首次公开日期和本次更新日期。一个旧项目重新上榜，值得写进日报的通常是新版本里真正改变用法的部分。

| 来源 | 重点看什么 |
| --- | --- |
| [Karpathy 的 X](https://x.com/karpathy) 与 [GitHub Gists](https://gist.github.com/karpathy) | 新术语、技术草案和可供尝试的小实验。X 无法访问时，从公开 Gist 和仓库继续追。 |
| [Simon Willison](https://simonwillison.net/) | 实验笔记、工具使用记录、实现细节和踩坑。 |
| [Anthropic Engineering](https://www.anthropic.com/engineering) 与 [OpenAI Developer Blog](https://developers.openai.com/blog) | Agent 架构、上下文、工具调用、评估和部署经验。 |
| [GitHub Trending](https://github.com/trending)、[Hacker News](https://news.ycombinator.com/) 与 [Hugging Face Papers](https://huggingface.co/papers) | 发现候选项目和论文，再去仓库、提交记录、作者原文或论文核实。 |
| [Latent Space](https://latent.space/) 与 [机器之心](https://www.jiqizhixin.com/) | 用访谈和解读补充背景，技术结论回到原始材料。 |

## 用关键词起步，沿着新术语追下去

| 方向 | 起始关键词 |
| --- | --- |
| 架构与编排 | Agent Architecture、Agent Harness、Multi-Agent、Agent Orchestration |
| 上下文、记忆与检索 | Context Engineering、Context Compaction、Agent Memory、LLM Wiki、Agentic RAG、Knowledge Graph |
| 工具与工程实践 | MCP、Agent Skills、Tool Calling、Agentic Engineering、Coding Agent |
| 自我改进与评估 | Self-Evolving Agent、Self-Improving Agent、Agent Benchmark、Agent Evaluation |
| 智能运维 | AIOps Agent、Database Agent |

固定词适合维持覆盖面。发现新词时，先读作者给出的定义和示例，再沿着代码、引用和相关实现看它具体改变了什么。如果只是给已有机制换了名字，可以把它记作同义词。若它改变了状态如何保存、工具何时调用或结果如何验证，就值得单独跟踪。

## 把每条发现写成一张技术卡

一张卡回答五个问题。最早什么时候公开？机制是什么？和我现在的做法相比改变了哪一步？有什么可检查的证据？能在现有 Agent 项目或数据库运维中做什么小实验？成熟度标为**思想草案、早期原型、已有评估或生产案例**，按材料实际能支持的程度填写。作者自报结果要保留适用条件。

### LLM Wiki 示例

**2026-04-04 · Agent 知识管理 · 思想草案**

原始资料保留作为证据，模型在导入新资料时更新 Markdown 条目、索引和关联。这样可以把一部分归纳工作放到导入阶段。工程上还要考虑知识条目如何更新、遇到冲突怎么处理，以及结论如何回溯到原文。 [Karpathy 的原始技术文档](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f)

可以先用少量已脱敏的历史故障复盘试验。让 Agent 维护症状、排查证据、根因和处置结果之间的关联，再让 Wiki 辅助检索和现有检索各回答同一组事先留出的故障问题。对比结论正确率、引用可追溯性和维护成本。遇到信息冲突时，把原始复盘链接留在条目里，方便人工复核。

## 每日发现，周五复核，长期沉淀

- **每日发现。** 用现有技术简报优先收录能核实的 Agent 新线索。一个方向当天没有足够进展，就保留简报本身的数据库运维内容。
- **周五复核。** 从当周线索中挑出最值得跟进的 1–2 项，说明验证到了哪一步，以及下一次要用什么样例和指标验证。早期构想也可以进入复核，只要标明证据。
- **长期沉淀。** 按主题保存精简条目、原始链接、首次发现日期和实验结论。同一技术有新实现或新评估时，更新原条目，保留过去的判断和更新依据。

如果后面把这套流程做成独立项目，可以先参考 agents-radar 的多源采集和 GitHub Actions 日报，再加入原文归并、成熟度标注和实验记录。先跑通少量一手来源，等筛选标准稳定之后再扩大覆盖。 [agents-radar 简体中文说明](https://github.com/duanyytop/agents-radar/blob/master/README.zh.md)
