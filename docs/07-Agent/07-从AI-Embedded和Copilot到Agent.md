# 从 AI Embedded、Copilot 到 Agent

> 你现在的位置：[AI 工具](../06-工具与Function-Calling/02-AI工具到底是什么.md) → **AI Embedded / Copilot / Agent** → [Agent 到底是什么](./01-Agent到底是什么.md)
>
> 所属专题：Agent 产品形态 · 本文是 Optional 扩展阅读

编辑器里已经有了 Copilot，想换一个模型来改代码，是换个选项就行，还是得换整套助手？先分清四样东西，产品叫什么、你选了哪种协作模式、谁在计算、谁有权动手。

AI Embedded、Copilot 和 Agent 更适合看成一条“系统能主动完成多少工作”的连续谱，而不是三个有统一认证标准的产品类别。真正要比较的是上下文、工具、循环、权限、验证和用户控制，而不是按钮上写了什么营销名称。

## 用写邮件看三种协作方式

图中前三种形态可以用写邮件说明。最右边又多了一个问题，谁来决定什么时候开始？

![从 AI Embedded、Copilot、Agent 到主动式智能体的四级自主度演进光谱图](../../assets/diagrams/07-agent/autonomy-evolution-spectrum.png)

底部色条只是示意，长度不代表测量出的比例。系统能独立推进的步骤越多，越要检查工具权限、停止条件和出错后的处理办法。

AI Embedded 是嵌入式 AI：用户选中一句话，点击“改得更礼貌”，系统就处理这段明确输入并返回结果。任务范围小，开始和结束都由用户直接控制。

Copilot 常译作“副驾驶”或“助手”。用户写邮件时，它根据当前草稿补全后文，或者在侧边栏回答“这封信有没有遗漏时间”；用户仍然持续掌舵，逐步接受、修改或拒绝建议。

Agent 则接收“找出本周尚未回复的重要客户，并为每人准备一封草稿”这样的目标。它需要搜索邮件、读取多个线程、维护已处理列表、调用草稿工具，并根据结果决定下一步。系统开始出现多轮状态和行动循环。

如果没有新的用户提问，系统也会在重要客户来信时主动提醒，并判断是否值得准备回复，就有了[主动式智能体](./08-主动式智能体是什么.md)的特征。主动提醒和获准发送仍然是两件事。

## Copilot 不是一种模型

Copilot 通常是产品或功能定位。它背后可能调用不同模型，组合搜索、文件、代码补全和聊天工具，并在不同界面提供不同权限。同一个模型既可以被放进只给建议的补全功能，也可以被 Agent 运行时反复调用。

“换一个模型”只替换生成与判断的一层。Agent Mode 还需要把编辑器上下文、文件工具、终端、计划、确认界面、工具结果和停止条件接到模型上。因此，Visual Studio 或 VS Code 里能否切换提供方，是具体产品和扩展的能力问题，不能从“模型支持 API”直接推出。

以 VS Code 为例，按 2026 年 12 月 26 日查阅的官方文档，可以先看模型选择器里列出了哪些可用模型。自行接入其他提供方，还需要相应的集成、账号或凭证。若要换的是负责读文件、执行命令和管理会话的整套 Agent，就得另查编辑器是否支持对应的运行环境。Visual Studio 和 VS Code 是不同产品，不能照搬彼此的选项。

同样，“用了 Copilot”不能说明它只是自动补全。判断当前模式时，可以依次问：

- 它只处理我明确选中的内容，还是会自己寻找上下文？
- 它只给建议，还是可以修改文件、运行命令和提交表单？
- 一次响应就结束，还是根据工具结果继续多轮行动？
- 谁判断任务完成，谁检查结果，谁承担最终副作用？

答案比产品名更能预测体验与风险。

## 从建议到行动，中间不是一道开关

现实产品可以停在连续谱的任意位置。代码补全会自动读取光标附近上下文，但不自行运行测试；聊天助手可能读取整个仓库，却只输出 Patch 建议；编辑模式能修改多个文件，但每一组变化等待用户接受；Agent Mode 可以编辑、运行测试并根据失败继续修复。

因此“Copilot 和 Agent 有什么区别”没有脱离模式的唯一答案。教学上可把 Copilot 理解为强调人持续掌舵的协作定位，把 Agent 理解为具有目标、状态、工具和循环的系统结构。当某个 Copilot 模式具备后者，它在结构上就是 Agent，只是产品仍保留 Copilot 名称。

自主性也不等于一次授权所有操作。一个 Agent 可以自动完成低风险搜索和草稿，在发送、付款、删除、发布前停下来确认；另一个产品可能只有一次点击，却会立即产生不可逆副作用。风险取决于真实权限和行动，不取决于对话轮数。

## Coding Copilot 为什么容易跨过边界

在集成开发环境（IDE）里补全当前行，只是提供建议。如果系统继续跨文件编辑、运行测试、根据失败结果修复并复测，就形成了 [Coding Agent](../11-Coding-Agent/04-Coding-Agent是什么.md) 的工具循环。

例如项目中的 `.env` 文件常存放服务地址和密钥。读错文件可能让密钥进入模型上下文，写错地址又可能把测试请求发到正式服务。宿主应从文件和命令工具两端限制访问。仅在提示里写“不要打开”或让代码索引忽略它，未必能阻止别的工具读到内容。

## 选择产品形态时从责任出发

高频、边界稳定、结果容易当场看懂的任务，适合嵌入式 AI：翻译选中文本、生成标题、解释一个错误。用户需要边做边判断的任务，适合 Copilot 式协作：写代码、编辑文章、分析表格。步骤会因环境结果变化、又能通过工具验证的任务，才值得使用 Agent。

Agent 不是默认终点。它会增加工具选择错误、上下文成本、等待时间和副作用。若固定工作流已经能可靠完成，就不必为了“更自主”改成开放循环。

产品评估可以记录四类证据：模型生成了什么、宿主允许了什么、工具实际做了什么、最终结果怎样验证。出现失败时，用户应能查看 Diff、撤销变更、取消后续步骤并接管任务。只有一句“完成了”不构成交付证明。

## 接着看系统结构

- Agent 的严格结构：[Agent 到底是什么](./01-Agent到底是什么.md)
- 循环怎样持续：[Agent Loop 是什么](./03-Agent-Loop是什么.md)
- 编程场景：[AI Coding 是什么](../11-Coding-Agent/01-AI-Coding是什么.md) · [Coding Agent 是什么](../11-Coding-Agent/04-Coding-Agent是什么.md)
- 越过用户输入启动的形态：[主动式智能体是什么](./08-主动式智能体是什么.md)
- 工具权限：[代码执行和 Computer Use 有什么风险](../06-工具与Function-Calling/05-代码执行和Computer-Use有什么风险.md)
- 返回全局：[知识网络](../../知识网络.md) · [真实问题矩阵](../../真实问题矩阵.md)

## 资料与核验

- [Visual Studio Code：选择和配置语言模型](https://code.visualstudio.com/docs/copilot/customization/language-models)

- [Anthropic：Building effective agents](https://www.anthropic.com/research/building-effective-agents)
- [OpenAI：A practical guide to building agents](https://cdn.openai.com/business-guides-and-resources/a-practical-guide-to-building-agents.pdf)
- [GitHub Docs：Asking GitHub Copilot questions in your IDE](https://docs.github.com/en/copilot/using-github-copilot/asking-github-copilot-questions-in-your-ide)
- [GitHub Docs：About GitHub Copilot coding agent](https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent)
