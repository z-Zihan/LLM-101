# Skill 到底是什么？

> 你现在的位置：[MCP](../09-MCP/01-MCP到底是什么.md) → **Skill** → [Coding Agent](../11-Coding-Agent/04-Coding-Agent是什么.md)
>
> 课程导航：[上一篇：MCP 到底是什么](../09-MCP/01-MCP到底是什么.md) · 第 30 / 32 篇 · [下一篇：Coding Agent 是什么](../11-Coding-Agent/04-Coding-Agent是什么.md)
>
> 最后核验：2026-12-26

“Skill”在不同产品里可能指不同功能。本章使用 Agent Skills 语境：Skill 是可移植的任务能力包，以 `SKILL.md` 描述何时使用、怎样完成和如何验证，还可以附带脚本、参考资料、模板与素材。

它不训练模型参数，也不自动授予新权限。Skill 更像按需加载的做事方法，让 Agent 不必在每次任务里重新摸索流程。

## 一个 Skill 目录里有什么

最简单的周报 Skill 只需要一个文件。下面是 `weekly-report-skill/SKILL.md` 的示意内容，开头两道横线之间是机器能读的字段（YAML），横线之后是给执行者的说明。

```markdown
---
name: weekly-report-skill
description: 把指定一周的工作记录整理成按项目分组的周报草稿
---

先核对日期和来源，区分已完成、进行中和待确认。
分组后逐项附上原记录编号，核对有无遗漏。
只生成草稿，不发送。
```

按 Agent Skills 规范，`name` 要和目录同名，`description` 要说清用途和适用情形。需要固定版式时可以附一份模板，反复做格式检查可以加脚本。换一台机器能不能跑，还取决于有没有对应的工具、路径和权限。

## 为什么要渐进披露

如果每次都把几十套技能的全文交给模型，光是说明书就可能占去一大块[上下文](../02-聊天Token与上下文/07-上下文和上下文窗口是什么.md)。一种按需加载的办法是先列名称和描述，选中后才读操作说明，用到模板、参考资料或脚本时再取相应文件。

![Skill 目录结构与三层渐进披露按需加载 Token 控制机制图](../../assets/diagrams/10-skill/skill-progressive-disclosure.png)

图中的 50 个技能是假设数量。其余 49 个“零占用”仅指没读进它们的**正文**，保留名称和描述仍会占 Token。按需加载也需要预算。模板能统一栏目，无法保证每次都分对类。

## 从两条记录整理一份周报

假设本周只有两条记录，编号 17 写着“已修复导出错误，通过回归测试”，编号 18 写着“审批流程好像处理过”。你问“把本周记录整理成周报”。支持这套格式的应用可以根据描述选中周报技能，也可以让你明确指定。

读完说明后，Agent 仍要通过获准的工具取回原记录。它可以把 17 列为已完成，把 18 放到待确认并询问进展。图中流程提到“剔除含糊项”，这里把它从**已完成**一栏剔除，仍保留原始编号。验收时查两件事就能发现常见错误：编号有没有漏，18 有没有被写成完成。

如果读取记录时被拒绝，脚本就算能排出一份漂亮的空表，也无法证明这周没有进展。此时应说明缺少哪份输入，停在草稿阶段。

## 它通常怎样失效

描述只有“帮助处理文档”，周报和会议纪要两个技能就很难区分。说明假定某个路径存在、某个脚本能联网，换一台机器可能就会失败。模板过期也值得查，生成结果可能排得很整齐，用的却是旧口径。

可以在干净的环境里试三种任务。请它做周报，检查是否选对技能。只请它翻译记录，检查是否误触发。最后不给记录读取权限，看它会不会报告缺少输入。分别记录选了什么、实际读到了什么、最后如何验收，才能知道该改描述、补依赖还是修步骤。

## Skill 与 Prompt、Tool、MCP、Agent

Prompt 是一次模型输入；Skill 是可发现、按需加载的任务包，其中会包含提示说明，但还可包含脚本和材料。Tool 提供可执行能力，Skill 说明怎样组合能力完成任务。

MCP 是 Host 连接 Server 的协议，Skill 可以指导 Agent 使用 MCP Tool，也可以完全不依赖 MCP。Agent 是运行系统，Skill 为它提供方法；没有 Agent 执行与工具权限，Skill 文件不会自己行动。

支持 [Skills over MCP](https://modelcontextprotocol.io/extensions/skills/overview) 扩展的服务端还能分发技能文件。应用取回说明后，仍要检查来源、决定是否启用。详见[工具、提示和技能的三种接法](./03-Tool和Skill有什么区别.md)。

## 如何判断一个 Skill 是否可靠

先检查来源、适用范围和依赖，再阅读脚本会访问哪些文件、网络和凭证。破坏性动作、外部发布和权限变更必须保留确认；Markdown 中的指令也可能诱导 Agent 执行危险操作。

好的 Skill 给出输入、步骤、失败处理和可验证结果，而不是只写“生成高质量内容”。安装数量越多并不越强，重叠、过时或触发描述含糊会增加选择错误。

## 选对技能和做完任务怎样分开测

AS1Bench 把选用技能、判断记忆是否相关、核验结果等局部决策分开测试。套回周报例子，强制指定周报技能后成功了，只能说明这次能照着做。想测能不能自己选对，还得把周报和纪要同时摆出来，不提示该选哪个。

图下方的实验数字来自 Endless-Harness 报告表 2。作者以 DeepSeek-V4.1-Flash 配合标准运行框架为基线，在四个数学、物理和理论计算机科学基准上分别计算相对变化，再取平均。只用技能的配置提升 8.9%，只用上下文管理组件提升 11.6%，两者并用提升 11.8%。其中物理基准预先加载了指定技能，并用时还关闭了管理组件的直接建议功能。

这三组是分别与同一基线比较，不能把前两个增幅相加。在其中的 ArxivMath 上，并用配置和基线的正确率都是 45.28%。换成周报任务，还得用自己的记录检验。

## 从这里继续

- [Prompt 和 Skill 有什么区别](./02-Prompt和Skill有什么区别.md)
- [Tool 和 Skill 有什么区别](./03-Tool和Skill有什么区别.md)
- [MCP 和 Skill 有什么区别](./04-MCP和Skill有什么区别.md)
- 返回：[知识网络](../../知识网络.md) · [真实问题矩阵](../../真实问题矩阵.md)

## 资料与核验

- [Agent Skills Specification](https://agentskills.io/specification)
- [Agent Skills Overview](https://agentskills.io/home)
- [Anthropic: Equipping agents for the real world with Agent Skills](https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills)
- [AS1Bench: Evaluating System-One Decisions Across the Agent Lifecycle](https://arxiv.org/abs/2612.22634)
- [Endless-Harness: Parallel Context Management and On-Demand Skill Routing for Long-Horizon Agents](https://arxiv.org/abs/2612.22220)
