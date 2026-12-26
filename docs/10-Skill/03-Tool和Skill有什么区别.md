# Tool 和 Skill 有什么区别？

> 所属专题：Skill · 前置：[Prompt 和 Skill 有什么区别](./02-Prompt和Skill有什么区别.md) · 后续：[MCP 和 Skill 有什么区别](./04-MCP和Skill有什么区别.md)
>
> 最后核验：2026-12-26

Tool 提供可执行能力，Skill 提供完成一类任务的方法与配套材料。一个让程序读取文件，另一个告诉 Agent 应该读哪些文件、按什么顺序处理、怎样检查完成质量。

## 做正式报告需要两层能力

文档 Agent 可能拥有文件读取和文档渲染 Tool，同时加载“制作正式报告” Skill。Skill 规定先读模板、核对数据、生成文档、渲染检查并修复排版；Tools 负责真实读写与渲染。

例如，渲染工具返回“报告已生成”，只能证明这一步产出了文件。表格有没有被切到两页，仍要打开结果检查。一个工具内部也可能做很多步。它与技能的分工要看实际提供的是可调用的操作，还是指导任务的工作方法。

## Skill 里的脚本是不是 Tool

脚本是可执行文件，但只有执行环境通过命令或工具运行它时才产生操作。Skill 文本不能自行获得文件、网络和凭证权限。

Agent 请求执行脚本后，Host 仍要检查来源、参数和副作用。一个 Skill 可以指导多个 Tool 协作，也可以只提供写作规范而完全不用外部 Tool；Tool 也能被直接调用，不要求配套 Skill。

## Skill 能否直接暴露成 MCP Tool 或 Prompt

仅把一个技能目录放到服务端，客户端不会凭空多出工具或提示。以报告为例，接入方有三种不同需求。

- **要一个操作**。服务端可以把报告渲染脚本包装成 MCP Tool。客户端交入正文和模板编号，拿到文件或错误。使用者未必能读到原来的流程说明。
- **要一段提示**。服务端可以把“核对报告”做成 MCP Prompt，按用户选择的报告类型生成检查要求。取到消息时还没有渲染文件。
- **要分发技能本身**。双方都支持 Skills over MCP 扩展时，客户端先确认服务端声明了这项扩展和资源能力。想看看有哪些技能，用 `skills/list` 列出条目。已知某个技能的资源标识符（URI），也可以用 `skills/get` 单独取这一条。列表里已有的条目无需再取一次。

第三种接法属于可选扩展。两个服务都可能提供名叫“核对报告”的技能，宿主要把服务来源和 URI 一起记下。用到说明或模板时，再通过 `resources/read` 按需读取 `SKILL.md` 或配套文件。宿主还得核对内容、按要求取得批准。读到文件不会自动激活技能，也不代表有权执行脚本。

## 两层安全要分别审查

Tool 要审查输入、权限和现实副作用；Skill 要审查来源、说明与脚本。组合后还要防止恶意或过时 Skill 诱导 Agent 误用高权限 Tool。

**Tool 能做什么，Skill 教怎样做。** 两者都不能绕过 Host、沙箱和操作系统授权。

## 需求到底缺的是哪一层

假设每天要备份笔记。已经有读取和写入工具，却经常漏掉副本校验，就可以在技能里规定命名、去重、完成后重新打开副本核对。如果工具根本无法写入目标盘，得先分清是缺少写入能力，还是目标盘未获授权。权限不足时应停止写入并说明需要什么权限，不能按技能里的指示擅自换到其他位置存放私人笔记。

若工具只叫 `process_data`，连输入格式、输出和副作用也没写，就该先修它的说明。否则换一个不加载这份技能的应用，还会遇到同样的困惑。

## 继续学习

- [MCP 和 Skill 有什么区别](./04-MCP和Skill有什么区别.md)
- [Agent 和 Skill 有什么区别](./05-Agent和Skill有什么区别.md)
- 返回：[知识网络](../../知识网络.md) · [真实问题矩阵](../../真实问题矩阵.md)

## 资料与核验

- [Agent Skills Specification](https://agentskills.io/specification)
- [MCP Specification: Tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
- [MCP Specification: Prompts](https://modelcontextprotocol.io/specification/2026-07-28/server/prompts)
- [Skills over MCP 官方扩展](https://modelcontextprotocol.io/extensions/skills/overview)
