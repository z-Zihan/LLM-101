# Agent 和 Skill 有什么区别？

> 所属专题：Skill · 前置：[MCP 和 Skill 有什么区别](./04-MCP和Skill有什么区别.md) · 后续：[AI Coding 是什么](../11-Coding-Agent/01-AI-Coding是什么.md)
>
> 最后核验：2026-12-26

Agent 是围绕目标持续推进任务的运行系统；Skill 是 Agent 可以按需加载的一套任务方法和材料。可以把区别压缩成一句话：Agent 负责“谁在做并继续做”，Skill 负责“做这类任务时采用什么方法”。

## 从季度财报看四种分工

假设要按固定口径整理一份季度报告。谁提供数据，谁决定该不该继续？

![Agent、Skill、Tool、MCP 四层职责分工对比脑图](../../assets/diagrams/10-skill/tool-mcp-skill-agent-map.png)

图中，Agent 安排查询和核对，Skill 给出分析口径，Tool 执行取数，MCP 可以连接到提供工具的服务。图里的 `query_revenue()` 等只是举例用的工具名。是否剔除非经常性损益取决于报告要求。要是任务只要求分析，能发邮件也不代表可以发出去。

这里把工具画成“单一动作”，方便与任务方法区分。工具内部可以执行多步操作，协议也可以用来分发技能文件。

一个 Agent 可以加载多个 Skills，同一个 Skill 也能被不同 Agent 使用。简单任务没有 Skill 也能完成；Skill 的价值是把反复使用的专业方法从临时 Prompt 中抽出，便于维护和验证。

Skill 不是“小 Agent”：它没有自己的持续目标、环境状态和 Agent Loop。Skill 中的脚本也不自带权限，Agent 请求执行时仍受 Host、沙箱和操作系统控制。

## 同一个目标，有没有 Skill 差在哪

再看一个发布说明任务。你希望只列出两个版本之间对用户可见的变化。没有 Skill，也可以在提示里写清版本范围、分类和验收要求。若团队每次发布都沿用同一套规则，可以把它们收进 Skill，今后只需提供本次的版本号和例外。

假设这次查询记录时找不到旧版本。Agent 要判断是名称变了、当前账号无权读取，还是版本确实不存在。没确认范围之前应暂停汇总，不能把最近一周的改动冒充两个版本之间的差异。Skill 可以列出排查步骤，选择工具、读取结果、记录阻塞和决定停止仍由运行系统完成。

## 技能没生效，该从哪里查

先查名称和描述是否出现在本轮能选的清单里。清单里有，还要看是否选中并读了完整说明。两个描述相近的技能可能互相干扰，一次读入多份正文也会占用上下文。可以先明确指定一个技能，用同一份材料重做一次。

如果已经选对，再查版本、所需文件和工具授权。最后核对交付物能否追溯到原始记录。这样可以把“技能没被选中”“输入不可用”和“执行偏离了要求”分开处理。

## 继续学习

- [AI Coding 是什么](../11-Coding-Agent/01-AI-Coding是什么.md)
- [Coding Agent 是什么](../11-Coding-Agent/04-Coding-Agent是什么.md)
- 返回：[知识网络](../../知识网络.md) · [真实问题矩阵](../../真实问题矩阵.md)

## 资料与核验

- [Agent Skills Specification](https://agentskills.io/specification)
- [Anthropic: Building effective agents](https://www.anthropic.com/research/building-effective-agents)
