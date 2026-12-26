#!/usr/bin/env python3
"""从真实问题库.yml生成面向读者的真实问题矩阵.md。"""

from __future__ import annotations

from collections import Counter
from pathlib import Path

from build_knowledge_graph import page_title
from knowledge_graph_lib import load_graph
from question_lib import answer_url, load_questions


ROOT = Path(__file__).resolve().parents[1]

DIFFICULTY_ORDER = ["beginner", "intermediate", "advanced"]
DIFFICULTY_LABELS = {"beginner": "入门", "intermediate": "进阶", "advanced": "高阶"}
PRIORITY_ORDER = {"high": 0, "medium": 1, "low": 2}
PRIORITY_LABELS = {"high": "高", "medium": "中", "low": "低"}
STATUS_LABELS = {"answered": "已回答", "needs_rewrite": "待 V3 重写", "planned": "已规划"}


def concept_cells(item: dict, by_concept: dict) -> str:
    return "、".join(
        f"[{by_concept[cid]['name']}](./{by_concept[cid]['path']})" for cid in item["concepts"]
    )


def question_table(items: list[dict], by_concept: dict) -> list[str]:
    lines = [
        "| 真实问题 | 涉及概念 | 优先级 | 状态 | 答案页面 |",
        "|---|---|---|---|---|",
    ]
    for item in items:
        url = answer_url(item, ROOT)
        answer = f"[查看回答]({url})" if url else "—"
        lines.append(
            f"| {item['question']} | {concept_cells(item, by_concept)} | "
            f"{PRIORITY_LABELS[item['priority']]} | {STATUS_LABELS[item['status']]} | {answer} |"
        )
    return lines


def main() -> None:
    graph = load_graph(ROOT / "知识网络.yml")
    question_data = load_questions(ROOT / "真实问题库.yml")
    by_concept = {item["id"]: item for item in graph["concepts"]}
    questions = question_data["questions"]
    status_counts = Counter(item["status"] for item in questions)
    grouped: dict[str, list[dict]] = {}
    for item in questions:
        if item.get("answer_path"):
            grouped.setdefault(item["answer_path"], []).append(item)

    by_difficulty: dict[str, list[dict]] = {
        level: [q for q in questions if q["difficulty"] == level] for level in DIFFICULTY_ORDER
    }

    lines = [
        "# LLM-101 真实问题矩阵",
        "",
        "> 本页由 [`真实问题库.yml`](./真实问题库.yml) 自动生成，请勿手工编辑。",
        "> 重新生成：`python3 scripts/build_question_matrix.py`",
        "",
        f"当前收录 **{len(questions)}** 个真实问题，涉及 **{len(grouped)}** 篇答案文章。"
        f"已回答 {status_counts['answered']} 个，待重写 {status_counts['needs_rewrite']} 个，"
        f"规划中 {status_counts['planned']} 个。",
        "",
        "点「查看回答」可进入对应小节或文章开头。技术依据见各篇正文和文末资料。",
        "",
        f"**目录**：[入门问题](#入门问题)（{len(by_difficulty['beginner'])}）· "
        f"[进阶问题](#进阶问题)（{len(by_difficulty['intermediate'])}）· "
        f"[高阶问题](#高阶问题)（{len(by_difficulty['advanced'])}）· "
        "[按答案页面查找](#按答案页面查找)",
        "",
    ]

    section_intro = {
        "beginner": "适合刚接触 AI、想弄清基本概念的读者。",
        "intermediate": "已经有基础直觉，想弄清边界、机制和工程取舍时从这里找。",
        "advanced": "涉及研究方法和工程判断，建议先读对应的概念讲解。",
    }
    for level in DIFFICULTY_ORDER:
        items = sorted(
            by_difficulty[level],
            key=lambda q: PRIORITY_ORDER.get(q["priority"], 9),
        )
        label = DIFFICULTY_LABELS[level]
        lines.extend(
            [
                f"## {label}问题",
                "",
                f"{label}共 {len(items)} 个。{section_intro[level]}",
                "",
            ]
        )
        lines.extend(question_table(items, by_concept))
        lines.append("")

    lines.extend(
        [
            "## 按答案页面查找",
            "",
            "同一篇文章只列一次。找到篇名后，点问题即可阅读相应解答。",
            "",
        ]
    )
    for path, items in grouped.items():
        title = page_title(path)
        lines.extend([f"### {title}", ""])
        for item in items:
            lines.append(f"- [{item['question']}]({answer_url(item, ROOT)})")
        lines.append("")

    (ROOT / "真实问题矩阵.md").write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    main()
