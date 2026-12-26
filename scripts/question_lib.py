#!/usr/bin/env python3
"""读取 LLM-101 真实问题库使用的受限 YAML 子集。"""

from __future__ import annotations

import re
import unicodedata
from functools import lru_cache
from html import unescape
from pathlib import Path

from knowledge_graph_lib import _value


def _github_slug(title: str) -> str:
    """GitHub 按标题显示文字生成锚点，标点两侧的空格各算一个连字符。"""
    text = re.sub(r"!\[[^\]]*\]\([^)]*\)|<[^>]+>", "", title)
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"(?<!\w)(_+)(.+?)\1(?!\w)", r"\2", text)
    return "".join(
        "-" if char == " " else char
        for char in unescape(text).lower()
        if char in " -" or unicodedata.category(char) in {"Nd", "Nl", "Pc"}
        or unicodedata.category(char)[0] in "LM"
    )


@lru_cache(maxsize=128)
def _answer_sections(source: str) -> dict[str, list[str]]:
    """按课程使用的 ATX 标题建索引。所有级别参与锚点去重，只有二、三级可选。"""
    sections: dict[str, list[str]] = {}
    used = set()
    fence = None
    for line in source.splitlines():
        if fence:
            if fence.fullmatch(line):
                fence = None
            continue
        opening = re.match(r"^ {0,3}(`{3,}|~{3,})", line)
        if opening:
            marker = opening[1]
            fence = re.compile(rf" {{0,3}}{marker[0]}{{{len(marker)},}}[ \t]*")
            continue
        heading = re.match(r"^ {0,3}(#{1,6})[ \t]+(.+)$", line)
        if not heading:
            continue
        title = re.sub(r"[ \t]+#+$", "", heading[2].strip())
        slug = base = _github_slug(title)
        n = 1
        while slug in used:
            slug = f"{base}-{n}"
            n += 1
        used.add(slug)
        if len(heading[1]) in (2, 3):
            sections.setdefault(title, []).append(slug)
    return sections


def answer_url(item: dict, root: Path) -> str:
    """供双向映射检查、知识网络和问题矩阵共同使用。"""
    path = item.get("answer_path")
    title = item.get("answer_section")
    url = "./" + path.replace(" ", "%20") if path else ""
    if title is None or title == "":
        return url
    label = f"问题 {item['id']} 的答案小节 {path} → {title}"
    if not path or not isinstance(title, str):
        raise ValueError(f"{label} 需要有效的答案路径和标题")
    sections = _answer_sections((root / path).read_text(encoding="utf-8"))
    matches = sections.get(title, [])
    if not matches or not matches[0]:
        raise ValueError(f"{label} 未找到有效的二级或三级标题")
    if len(matches) > 1:
        raise ValueError(f"{label} 有多个同名小节")
    return f"{url}#{matches[0]}"


def load_questions(path: Path) -> dict:
    data: dict = {"questions": []}
    section = None
    current = None

    for number, source_line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        line = source_line.rstrip()
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        if not line.startswith(" ") and stripped.endswith(":"):
            section = stripped[:-1]
            current = None
            continue
        if not line.startswith(" ") and ":" in stripped:
            key, raw = stripped.split(":", 1)
            data[key] = _value(raw)
            continue
        if section == "questions":
            if stripped.startswith("- "):
                current = {}
                data[section].append(current)
                item = stripped[2:]
                if item:
                    key, raw = item.split(":", 1)
                    current[key] = _value(raw)
                continue
            if current is not None and ":" in stripped:
                key, raw = stripped.split(":", 1)
                current[key] = _value(raw)
                continue
        raise ValueError(f"{path}:{number}: 无法解析：{source_line}")
    return data
