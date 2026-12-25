#!/usr/bin/env python3
"""Generate the profile README and self-hosted SVGs from profile-content.json.

This intentionally uses only the Python standard library to build local Markdown
and SVG. A few small hosted typing, skill-icon, and badge SVGs complement the
self-hosted metrics and contribution visuals without adding runtime dependencies.
"""

from __future__ import annotations

import argparse
import html
import json
import re
import sys
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
CONTENT_PATH = ROOT / "profile-content.json"
SITE_CONFIG_PATH = ROOT / "site" / "site-config.json"
try:
    PAGES_URL = json.loads(SITE_CONFIG_PATH.read_text(encoding="utf-8"))["siteUrl"]
except (OSError, json.JSONDecodeError, KeyError):
    PAGES_URL = "https://amdeep.github.io/AmDeep/"
PAGES_URL = PAGES_URL.rstrip("/") + "/"
TYPING_SVG_URL = (
    "https://readme-typing-svg.demolab.com?font=Fira+Code&size=20&duration=2800"
    "&pause=850&color=55D6BE&center=true&vCenter=true&width=1000"
    "&lines=Applied+AI+%26+systems+engineering;"
    "Research+%E2%86%92+tested+software;"
    "RAG+%C2%B7+Agents+%C2%B7+Data+%C2%B7+Robotics;"
    "Toronto+%C2%B7+Research+engineering"
)
STACK_BADGES = [
    ("https://img.shields.io/badge/Python%20%2B%20PyTorch-Model%20development-3776AB?style=flat-square&logo=python&logoColor=white&labelColor=101826", "Python and PyTorch model development"),
    ("https://img.shields.io/badge/Rust%20%2F%20C%2B%2B%20%2F%20Julia-Systems%20%26%20simulation-DEA584?style=flat-square&logo=rust&logoColor=white&labelColor=101826", "Rust, C++, and Julia for systems and simulation"),
    ("https://img.shields.io/badge/TypeScript%20%2F%20React-Interactive%20web-3178C6?style=flat-square&logo=react&logoColor=white&labelColor=101826", "TypeScript and React interactive web"),
    ("https://img.shields.io/badge/Docker%20%2F%20Linux-Deployment-2496ED?style=flat-square&logo=docker&logoColor=white&labelColor=101826", "Docker and Linux deployment"),
    ("https://img.shields.io/badge/RAG-Retrieval%20systems-55D6BE?style=flat-square&labelColor=101826", "RAG retrieval systems"),
    ("https://img.shields.io/badge/ROS_2-Robotics-82A8FF?style=flat-square&labelColor=101826", "ROS 2 robotics"),
]
CONTRIBUTION_ASSET_BASE = "https://raw.githubusercontent.com/AmDeep/AmDeep/output"
BACKGROUND = "#101826"
PANEL = "#172438"
PANEL_ALT = "#1D2C42"
TEXT = "#F3F6FB"
MUTED = "#A9B8CC"
GRID = "#2B3B53"
ACCENT = "#55D6BE"


def esc(value: Any) -> str:
    """Escape text and attributes for safe SVG/HTML output."""
    return html.escape(str(value), quote=True)


def load_content(path: Path = CONTENT_PATH) -> dict[str, Any]:
    content = json.loads(path.read_text(encoding="utf-8"))
    validate_content(content)
    return content


def validate_content(content: dict[str, Any]) -> None:
    required = (
        "name",
        "username",
        "headline",
        "subheadline",
        "intro",
        "career",
        "education",
        "projects",
        "research",
    )
    missing = [key for key in required if not content.get(key)]
    if missing:
        raise ValueError(f"Missing required profile fields: {', '.join(missing)}")
    research = content["research"]
    for key in (
        "summary",
        "publications",
        "milestone",
        "additional_milestones",
        "portfolio_archive_projects",
        "timeline_url",
        "scholar_url",
    ):
        if not research.get(key):
            raise ValueError(f"Research profile is missing {key}.")
    if not research["publications"]:
        raise ValueError("At least one selected publication is required.")
    research_links = list(research["publications"]) + [research["milestone"]]
    for link in research_links:
        if not link.get("label") or not link.get("url", "").startswith("https://"):
            raise ValueError("Research publications and milestones need labeled HTTPS links.")
    for key in ("timeline_url", "scholar_url"):
        if not research[key].startswith("https://"):
            raise ValueError(f"Research {key} must use HTTPS.")
    if len(content["career"]) < 11:
        raise ValueError("The public career record is incomplete; expected 11 source-linked roles.")
    for role in content["career"]:
        for key in ("organization", "role", "dates", "summary", "source_url", "source_label"):
            if not role.get(key):
                raise ValueError(f"Career role is missing {key}: {role.get('organization', 'unknown')}")
        for key in ("source_url", "secondary_url"):
            if role.get(key) and not role[key].startswith("https://"):
                raise ValueError(f"Career source links must use HTTPS: {role['organization']}")
    if not content["education"]:
        raise ValueError("At least one education record is required.")
    for education in content["education"]:
        for key in ("degree", "institution", "note", "source_url"):
            if not education.get(key):
                raise ValueError(f"Education record is missing {key}.")
        if not education["source_url"].startswith("https://"):
            raise ValueError("Education source links must use HTTPS.")
    for publication in research["publications"]:
        for key in (
            "title",
            "short_title",
            "label",
            "year",
            "kind",
            "authors",
            "record_label",
            "summary",
            "doi_url",
        ):
            if not publication.get(key):
                raise ValueError(f"Publication record is missing {key}.")
        for key in ("url", "doi_url"):
            if not publication[key].startswith("https://"):
                raise ValueError("Publication links must use HTTPS.")
    milestone_records = [research["milestone"], *research["additional_milestones"]]
    for milestone in milestone_records:
        if not milestone.get("label") or not milestone.get("detail"):
            raise ValueError("Every project milestone needs a label and evidence-based summary.")
        if not milestone.get("url", "").startswith("https://"):
            raise ValueError("Milestone source links must use HTTPS.")
    for project in research["portfolio_archive_projects"]:
        if not project.get("title") or not project.get("detail"):
            raise ValueError("Earlier project listings need a title and source description.")
        if not project.get("url", "").startswith("https://"):
            raise ValueError("Earlier portfolio links must use HTTPS.")
    projects = content["projects"]
    if not projects:
        raise ValueError("At least one featured project is required.")
    ids: set[str] = set()
    repos: set[str] = set()
    for project in projects:
        project_id = project.get("id", "")
        if not re.fullmatch(r"[a-z0-9-]+", project_id):
            raise ValueError(f"Invalid project id: {project_id!r}")
        if project_id in ids or project.get("repo") in repos:
            raise ValueError(f"Duplicate project id or repository: {project_id}")
        if not project.get("url", "").startswith(
            f"https://github.com/{content['username']}/"
        ):
            raise ValueError(f"Project URL is outside the profile owner: {project_id}")
        for key in ("name", "scope", "maturity", "summary", "evidence"):
            if not project.get(key):
                raise ValueError(f"Project {project_id} is missing {key}.")
        ids.add(project_id)
        repos.add(project["repo"])
    if not any(project.get("featured") for project in projects):
        raise ValueError("At least one project must be featured.")


def svg_shell(title: str, description: str, body: str, width: int, height: int) -> str:
    title_id = "svg-title"
    desc_id = "svg-description"
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" aria-labelledby="{title_id} {desc_id}">
  <title id="{title_id}">{esc(title)}</title>
  <desc id="{desc_id}">{esc(description)}</desc>
  <style>
    .sans{{font-family:Inter,'Segoe UI',Arial,sans-serif}}
    .mono{{font-family:'SFMono-Regular',Consolas,monospace}}
    .signal{{opacity:.8;transform-box:fill-box;transform-origin:center;animation:signal-beat 2.4s ease-in-out infinite}}
    .pulse{{opacity:.72;transform-box:fill-box;transform-origin:center;animation:signal-beat 3.2s ease-in-out infinite}}
    .card-accent{{opacity:.9;animation:accent-glow 4s ease-in-out infinite}}
    .orbit-ring{{transform-box:fill-box;transform-origin:center;animation:orbit 28s linear infinite}}
    .orbit-ring--reverse{{animation-direction:reverse;animation-duration:38s}}
    .float-node{{transform-box:fill-box;transform-origin:center;animation:float 4.4s ease-in-out infinite}}
    .float-node--late{{animation-delay:-2.2s}}
    .flow-trace{{stroke-dasharray:8 12;animation:trace-flow 5.5s linear infinite}}
    .map-sweep{{transform-box:fill-box;transform-origin:center;animation:map-sweep 7s ease-in-out infinite}}
    @keyframes signal-beat{{0%,100%{{opacity:.32;transform:scale(.82)}}50%{{opacity:1;transform:scale(1.34)}}}}
    @keyframes orbit{{to{{transform:rotate(360deg)}}}}
    @keyframes float{{0%,100%{{transform:translateY(0)}}50%{{transform:translateY(-6px)}}}}
    @keyframes trace-flow{{to{{stroke-dashoffset:-80}}}}
    @keyframes accent-glow{{0%,100%{{opacity:.45}}50%{{opacity:1}}}}
    @keyframes map-sweep{{0%,100%{{opacity:.12;transform:translateX(-18px)}}50%{{opacity:.44;transform:translateX(18px)}}}}
    @media (prefers-reduced-motion: reduce){{.signal,.pulse,.card-accent,.orbit-ring,.float-node,.flow-trace,.map-sweep{{animation:none!important}}}}
  </style>
  {body}
</svg>
"""


def render_hero(content: dict[str, Any]) -> str:
    body = f"""
  <defs>
    <linearGradient id="hero-wash" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#101B30"/>
      <stop offset=".53" stop-color="#15243A"/>
      <stop offset="1" stop-color="#102D36"/>
    </linearGradient>
    <radialGradient id="hero-glow">
      <stop offset="0" stop-color="#55D6BE" stop-opacity=".2"/>
      <stop offset="1" stop-color="#55D6BE" stop-opacity="0"/>
    </radialGradient>
    <pattern id="hero-grid" width="36" height="36" patternUnits="userSpaceOnUse">
      <path d="M36 0H0V36" fill="none" stroke="{GRID}" stroke-opacity=".42"/>
    </pattern>
  </defs>
  <rect width="1200" height="390" rx="28" fill="url(#hero-wash)"/>
  <rect width="1200" height="390" rx="28" fill="url(#hero-grid)"/>
  <ellipse cx="937" cy="190" rx="255" ry="210" fill="url(#hero-glow)"/>
  <path d="M654 0V390" stroke="#58718D" stroke-opacity=".28"/>
  <text x="64" y="67" class="mono" font-size="13" fill="{ACCENT}" letter-spacing="2">AMDEEP SINGH · TORONTO</text>
  <text x="64" y="131" class="sans" font-size="34" font-weight="760" fill="{TEXT}">{esc(content['headline'])}</text>
  <text x="66" y="178" class="sans" font-size="19" fill="#C4D1E2">{esc(content['subheadline'])}</text>
  <text x="66" y="224" class="sans" font-size="15" fill="{MUTED}">I build inspectable systems across AI, chemical</text>
  <text x="66" y="247" class="sans" font-size="15" fill="{MUTED}">engineering, research, robotics, and edge computing.</text>
  <g class="mono" font-size="10" letter-spacing=".7">
    <rect x="64" y="292" width="143" height="32" rx="16" fill="#142D3A" stroke="#28675F"/>
    <text x="135" y="312" text-anchor="middle" fill="#8EEBDA">EVIDENCE-LED</text>
    <rect x="218" y="292" width="140" height="32" rx="16" fill="#19283F" stroke="#3C5A8C"/>
    <text x="288" y="312" text-anchor="middle" fill="#B7C9FF">SYSTEMS THINKING</text>
    <rect x="369" y="292" width="144" height="32" rx="16" fill="#30263E" stroke="#6D4C7E"/>
    <text x="441" y="312" text-anchor="middle" fill="#E3B7F3">RESEARCH → BUILD</text>
  </g>
  <g class="orbit-ring" fill="none" stroke="#A2B8D3" stroke-opacity=".28">
    <ellipse cx="927" cy="196" rx="208" ry="96" stroke-dasharray="2 9"/>
    <ellipse cx="927" cy="196" rx="164" ry="136" stroke-dasharray="5 12"/>
  </g>
  <circle cx="927" cy="196" r="102" fill="#101B2A" stroke="#54728C" stroke-opacity=".62"/>
  <circle cx="927" cy="196" r="86" fill="none" stroke="#55D6BE" stroke-opacity=".22" stroke-dasharray="1 8"/>
  <circle class="pulse" cx="927" cy="196" r="58" fill="#55D6BE" opacity=".09"/>
  <circle cx="927" cy="196" r="46" fill="#152A35" stroke="#55D6BE" stroke-opacity=".76"/>
  <text x="927" y="191" class="mono" font-size="11" fill="#E9FAF7" text-anchor="middle">MODEL</text>
  <text x="927" y="209" class="mono" font-size="11" fill="#8EEBDA" text-anchor="middle">→ SYSTEM</text>
  <path class="flow-trace" d="M927 94C1030 82 1100 138 1094 200C1088 266 1024 306 927 298" fill="none" stroke="#55D6BE" stroke-width="3" stroke-linecap="round"/>
  <path class="flow-trace" d="M927 298C830 306 766 266 760 200C754 138 824 82 927 94" fill="none" stroke="#8EADFF" stroke-width="2" stroke-linecap="round" opacity=".72"/>
  <g class="float-node">
    <circle cx="927" cy="72" r="21" fill="#142A3A" stroke="#55D6BE" stroke-width="1.5"/>
    <circle class="signal" cx="927" cy="72" r="5" fill="#80F1D9"/>
    <text x="927" y="43" class="mono" font-size="10" fill="#C2D6E9" text-anchor="middle">APPLIED AI</text>
  </g>
  <g class="float-node float-node--late">
    <circle cx="1097" cy="196" r="21" fill="#22253D" stroke="#8EADFF" stroke-width="1.5"/>
    <circle class="signal" cx="1097" cy="196" r="5" fill="#A9BEFF"/>
    <text x="1127" y="200" class="mono" font-size="9" fill="#C2D6E9">ROBOTICS</text>
  </g>
  <g class="float-node">
    <circle cx="927" cy="320" r="21" fill="#30263B" stroke="#D69BFF" stroke-width="1.5"/>
    <circle class="signal" cx="927" cy="320" r="5" fill="#E4B9FF"/>
    <text x="927" y="360" class="mono" font-size="10" fill="#C2D6E9" text-anchor="middle">RESEARCH</text>
  </g>
  <g class="float-node float-node--late">
    <circle cx="757" cy="196" r="21" fill="#342B22" stroke="#FFB86B" stroke-width="1.5"/>
    <circle class="signal" cx="757" cy="196" r="5" fill="#FFD29E"/>
    <text x="726" y="200" class="mono" font-size="9" fill="#C2D6E9" text-anchor="end">CHEM / BIO</text>
  </g>
  <rect class="map-sweep" x="681" y="16" width="480" height="360" rx="25" fill="none" stroke="#83DCCB" stroke-opacity=".18"/>
  <text x="1140" y="367" class="mono" font-size="8" fill="#91A8BF" text-anchor="end">RETRIEVAL · CHEMISTRY · ROBOTICS · BIO</text>
"""
    return svg_shell(
        f"{content['name']} — {content['headline']}",
        "Animated system map linking applied AI, chemical and biological engineering, robotics, and research. The README links to the full interactive portfolio.",
        body,
        1200,
        390,
    )


def render_evidence(content: dict[str, Any]) -> str:
    metrics = content["evidence_metrics"]
    width, height = 1200, 270
    card_width, gap, left = 344, 24, 56
    cards = []
    for index, metric in enumerate(metrics):
        x = left + index * (card_width + gap)
        cards.append(
            f"""
  <g>
    <rect x="{x}" y="64" width="{card_width}" height="152" rx="18" fill="{PANEL}" stroke="{GRID}"/>
    <rect class="card-accent" x="{x}" y="64" width="5" height="152" rx="3" fill="{ACCENT}"/>
    <text x="{x + 24}" y="104" class="mono" font-size="12" fill="{MUTED}" letter-spacing="1">{esc(metric['label'])}</text>
    <text x="{x + 24}" y="166" class="sans" font-size="48" font-weight="750" fill="{TEXT}">{esc(metric['value'])}</text>
    <text x="{x + 24}" y="194" class="sans" font-size="14" fill="{MUTED}">{esc(metric['note'])}</text>
  </g>"""
        )
    body = f"""
  <rect width="{width}" height="{height}" rx="22" fill="{BACKGROUND}"/>
  <text x="56" y="38" class="sans" font-size="16" font-weight="700" fill="{TEXT}">PROJECT SCOPE, NOT VANITY METRICS</text>
  {''.join(cards)}
  <text x="56" y="248" class="sans" font-size="12" fill="{MUTED}">Counts describe the documented contents of these repositories, not deployment volume or user impact.</text>
"""
    return svg_shell(
        "Project scope evidence",
        "Documented project counts: 12 agent labs, 15 retrieval projects, and a 12-stage inference portfolio. These are repository scope counts, not deployment metrics.",
        body,
        width,
        height,
    )


def render_research_svg(content: dict[str, Any]) -> str:
    publications = content["research"]["publications"]
    width, height = 1200, 430
    card_width, card_height = 532, 156
    left, top, column_gap, row_gap = 52, 72, 32, 24
    colors = ["#55D6BE", "#82A8FF", "#FFB86B", "#D69BFF"]
    cards = []
    for index, publication in enumerate(publications):
        column = index % 2
        row = index // 2
        x = left + column * (card_width + column_gap)
        y = top + row * (card_height + row_gap)
        color = colors[index % len(colors)]
        cards.append(
            f"""
  <g>
    <rect x="{x}" y="{y}" width="{card_width}" height="{card_height}" rx="18" fill="{PANEL}" stroke="{GRID}"/>
    <rect x="{x}" y="{y}" width="5" height="{card_height}" rx="3" fill="{color}"/>
    <circle class="pulse" cx="{x + card_width - 24}" cy="{y + 24}" r="5" fill="{color}"/>
    <text x="{x + 22}" y="{y + 30}" class="mono" font-size="11" fill="{color}" letter-spacing="1">{esc(publication['year'])} · {esc(publication['kind'].upper())}</text>
    <text x="{x + 22}" y="{y + 67}" class="sans" font-size="19" font-weight="700" fill="{TEXT}">{esc(publication['short_title'])}</text>
    <text x="{x + 22}" y="{y + 98}" class="sans" font-size="13" fill="{MUTED}">{esc(publication['label'])}</text>
    <text x="{x + 22}" y="{y + 128}" class="sans" font-size="12" fill="{MUTED}">{esc(publication['authors'])}</text>
  </g>"""
        )
    body = f"""
  <defs>
    <linearGradient id="research-wash" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#17283E"/>
      <stop offset="1" stop-color="#101826"/>
    </linearGradient>
  </defs>
  <rect width="{width}" height="{height}" rx="22" fill="url(#research-wash)"/>
  <text x="52" y="38" class="mono" font-size="12" fill="{ACCENT}" letter-spacing="1.5">RESEARCH · FOUR PRIMARY RECORDS</text>
  {''.join(cards)}
  <text x="52" y="416" class="sans" font-size="11" fill="{MUTED}">Preprints are identified as preprints; select a text link in the README for each source.</text>
"""
    descriptions = "; ".join(
        f"{publication['title']} ({publication['label']}, {publication['kind']})"
        for publication in publications
    )
    return svg_shell(
        "Selected research and publications",
        descriptions,
        body,
        width,
        height,
    )


def render_experience_map(content: dict[str, Any]) -> str:
    lanes = [
        ("01", "APPLIED AI", "Agents · retrieval · inference", "#55D6BE"),
        ("02", "CHEM & BIO", "Cheminformatics · biomanufacturing", "#FFB86B"),
        ("03", "ROBOTICS", "ROS 2 · vision · edge systems", "#82A8FF"),
        ("04", "RESEARCH & PRODUCT", "Publications · teaching · product", "#D69BFF"),
    ]
    width, height = 1200, 330
    card_width, card_height, gap, left = 262, 172, 24, 48
    cards = []
    for index, (number, title, detail, color) in enumerate(lanes):
        x = left + index * (card_width + gap)
        cards.append(
            f"""
  <g>
    <rect x="{x}" y="92" width="{card_width}" height="{card_height}" rx="20" fill="{PANEL}" stroke="{GRID}"/>
    <rect class="card-accent" x="{x}" y="92" width="{card_width}" height="4" rx="2" fill="{color}"/>
    <circle cx="{x + card_width - 30}" cy="123" r="18" fill="{color}" fill-opacity=".1" stroke="{color}" stroke-opacity=".55"/>
    <text x="{x + card_width - 30}" y="127" class="mono" font-size="10" fill="{color}" text-anchor="middle">{number}</text>
    <text x="{x + 22}" y="142" class="mono" font-size="10" fill="{color}" letter-spacing="1">{esc(title)}</text>
    <text x="{x + 22}" y="177" class="sans" font-size="16" font-weight="700" fill="{TEXT}">{esc(detail.split(' · ')[0])}</text>
    <text x="{x + 22}" y="202" class="sans" font-size="13" fill="{MUTED}">{esc(' · '.join(detail.split(' · ')[1:]))}</text>
    <path d="M{x + 22} 226H{x + card_width - 22}" stroke="{GRID}" stroke-width="1"/>
    <circle class="pulse" cx="{x + 24}" cy="247" r="4" fill="{color}"/>
    <text x="{x + 38}" y="251" class="mono" font-size="9" fill="#AFC1D4">SOURCE-LINKED WORK</text>
  </g>"""
        )
    body = f"""
  <defs>
    <linearGradient id="map-wash" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#101826"/>
      <stop offset="1" stop-color="#142337"/>
    </linearGradient>
  </defs>
  <rect width="{width}" height="{height}" rx="24" fill="url(#map-wash)"/>
  <text x="48" y="38" class="mono" font-size="12" fill="{ACCENT}" letter-spacing="1.6">ONE PROFILE · FOUR CONNECTED LANES</text>
  <text x="48" y="63" class="sans" font-size="14" fill="{MUTED}">A visual index of the work represented across roles, research, and public projects.</text>
  <path class="flow-trace" d="M85 80H1110" stroke="{ACCENT}" stroke-width="2" fill="none" opacity=".68"/>
  <circle class="signal" cx="85" cy="80" r="4" fill="#9CF5E4"/>
  {''.join(cards)}
  <text x="1150" y="306" class="mono" font-size="9" fill="#8297AC" text-anchor="end">SELECT A LINK IN THE README TO EXPLORE EACH AREA</text>
"""
    return svg_shell(
        f"{content['name']} — connected work areas",
        "Four source-linked areas represented in the profile: applied AI, chemical and biological engineering, robotics, and research and product work.",
        body,
        width,
        height,
    )


def render_approach(content: dict[str, Any]) -> str:
    nodes = [
        ("01", "Context", "retrieval · state · constraints", "#82A8FF"),
        ("02", "Proposal", "structured model output", "#D69BFF"),
        ("03", "Validation", "schema · policy · limits", "#55D6BE"),
        ("04", "Evidence", "tests · replay · measured results", "#FFB86B"),
    ]
    boxes = []
    for index, (number, title, subtitle, color) in enumerate(nodes):
        x = 50 + index * 286
        boxes.append(
            f"""
  <g>
    <rect x="{x}" y="80" width="246" height="124" rx="16" fill="{PANEL}" stroke="{GRID}"/>
    <text x="{x + 20}" y="110" class="mono" font-size="12" fill="{color}">{number}</text>
    <text x="{x + 20}" y="146" class="sans" font-size="22" font-weight="700" fill="{TEXT}">{esc(title)}</text>
    <text x="{x + 20}" y="176" class="sans" font-size="13" fill="{MUTED}">{esc(subtitle)}</text>
  </g>"""
        )
        if index < len(nodes) - 1:
            boxes.append(
                f'<path d="M{x + 250} 142H{x + 278}" stroke="{color}" stroke-width="2" marker-end="url(#arrow)"/>'
            )
    body = f"""
  <defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0L8 4L0 8" fill="none" stroke="{ACCENT}" stroke-width="1.5"/></marker></defs>
  <rect width="1200" height="270" rx="22" fill="{BACKGROUND}"/>
  <text x="50" y="42" class="sans" font-size="16" font-weight="700" fill="{TEXT}">HOW I DESIGN SYSTEMS</text>
  <text x="50" y="62" class="sans" font-size="12" fill="{MUTED}">A pattern visible across the selected agent, retrieval, inference, and robotics work.</text>
  {''.join(boxes)}
  <text x="50" y="242" class="mono" font-size="12" fill="{MUTED}">Model output is a proposal; deterministic checks decide what may proceed.</text>
"""
    return svg_shell(
        "Engineering approach",
        "A four-stage pattern across selected repositories: gather context, produce a structured proposal, validate it, and verify behavior with tests or replay.",
        body,
        1200,
        270,
    )


def render_project_card(project: dict[str, Any]) -> str:
    body = f"""
  <defs><linearGradient id="card" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{PANEL}"/><stop offset="1" stop-color="{BACKGROUND}"/></linearGradient></defs>
  <rect width="1100" height="220" rx="20" fill="url(#card)" stroke="{GRID}"/>
  <rect x="0" y="0" width="7" height="220" rx="4" fill="{esc(project['color'])}"/>
  <text x="36" y="47" class="mono" font-size="13" fill="{esc(project['color'])}" letter-spacing="1">{esc(project['scope'].upper())}</text>
  <text x="36" y="91" class="sans" font-size="29" font-weight="720" fill="{TEXT}">{esc(project['name'])}</text>
  <text x="36" y="130" class="sans" font-size="16" fill="{MUTED}">{esc(project['summary'])}</text>
  <text x="36" y="161" class="sans" font-size="14" fill="{TEXT}">{esc(project['evidence'])}</text>
  <text x="36" y="196" class="mono" font-size="12" fill="#8395AD">github.com/AmDeep/{esc(project['repo'])}</text>
  <circle class="pulse" cx="1044" cy="44" r="8" fill="{esc(project['color'])}" opacity=".8"/>
"""
    return svg_shell(
        project["name"],
        f"{project['scope']}. {project['summary']} Evidence: {project['evidence']}",
        body,
        1100,
        220,
    )


def html_link(url: str, label: str) -> str:
    return f'<a href="{esc(url)}">{esc(label)}</a>'


def project_page_url(project: dict[str, Any]) -> str:
    return f"{PAGES_URL}projects/{project['id']}/"


def readme_project_cell(project: dict[str, Any]) -> str:
    image = f"profile/project-{project['id']}.svg"
    return (
        '<td width="50%" valign="top">'
        f'<a href="{esc(project["url"])}"><img src="{image}" alt="{esc(project["name"])}: {esc(project["scope"])}. {esc(project["summary"])}" width="100%"/></a>'
        f'<p><strong>{html_link(project["url"], project["name"])}</strong><br/>'
        f'{esc(project["summary"])}<br/><em>Project maturity:</em> {esc(project["maturity"])}<br/>'
        f'<em>Evidence:</em> {esc(project["evidence"])}<br/>'
        f'{html_link(project_page_url(project), "Project deep dive")}</p>'
        "</td>"
    )


def render_career_block(content: dict[str, Any]) -> str:
    career = content["career"]
    current = [role for role in career if "Present" in role["dates"]]
    current_links = " · ".join(
        html_link(
            role["source_url"],
            f"{role['organization']} — {role['role']}",
        )
        for role in current
    )
    role_rows = []
    for role in career:
        organization = html_link(role["source_url"], role["organization"])
        source = html_link(role["source_url"], role["source_label"])
        secondary = ""
        if role.get("secondary_url"):
            secondary = f" · {html_link(role['secondary_url'], role['secondary_label'])}"
        role_rows.append(
            f"- **{esc(role['role'])}** — {organization} · {esc(role['dates'])}. "
            f"{esc(role['summary'])} ({source}{secondary})"
        )
    education_rows = "\n".join(
        f"- **{esc(item['degree'])}**, {html_link(item['source_url'], item['institution'])} — {esc(item['note'])}"
        for item in content["education"]
    )
    return f"""## Career

**Current public role listings:** {current_links}

Role titles and dates follow the linked public profile; overlapping entries are shown as listed, not as a claim that each role was full-time. Nurovo’s team page does not give a date range.

<details>
<summary>Full source-linked career history · {len(career)} role listings</summary>

{chr(10).join(role_rows)}

</details>

### Education

{education_rows}
"""


def render_publications_block(content: dict[str, Any]) -> str:
    research = content["research"]
    publication_rows = []
    for publication in research["publications"]:
        publication_rows.append(
            f"- **{esc(publication['title'])}** — *{esc(publication['label'])}* · "
            f"{esc(publication['kind'])}. {esc(publication['authors'])}. "
            f"{html_link(publication['url'], publication['record_label'])} · "
            f"{html_link(publication['doi_url'], 'DOI')}"
        )
    archive_rows = "\n".join(
        f"- **{esc(project['title'])}** — {esc(project['detail'])} "
        f"({html_link(project['url'], 'earlier portfolio')})"
        for project in research["portfolio_archive_projects"]
    )
    milestone_rows = []
    milestone = research["milestone"]
    milestone_rows.append(
        f"- **{html_link(milestone['url'], milestone['label'])}:** {esc(milestone['detail'])}"
    )
    for milestone in research["additional_milestones"]:
        milestone_rows.append(
            f"- **{html_link(milestone['url'], milestone['label'])}:** "
            f"{esc(milestone['detail'])} _({esc(milestone['source_note'])})_"
        )
    return f"""## Publications

<p align="center"><img src="profile/research.svg" alt="Four source-verified research records: one Data article, two clearly labeled arXiv preprints, and one Journal of Physics: Conference Series paper." width="100%"/></p>

{esc(research['summary'])}

{chr(10).join(publication_rows)}

Only these four records were matched to publisher or repository pages in this review; Google Scholar may list additional entries. <a href="{esc(research['scholar_url'])}">Open the full Google Scholar profile</a>.

<p><a href="{esc(research['timeline_url'])}"><strong>Explore the interactive profile archive →</strong></a></p>

## Projects & recognition

{chr(10).join(milestone_rows)}

<details>
<summary>Earlier portfolio project listings · no award claims included</summary>

{archive_rows}

</details>
"""


def render_readme(content: dict[str, Any], metrics_version: str = "bootstrap") -> str:
    featured = [project for project in content["projects"] if project.get("featured")]
    supporting = [project for project in content["projects"] if not project.get("featured")]
    career_block = render_career_block(content)
    publications_block = render_publications_block(content)
    rows = []
    for start in range(0, len(featured), 2):
        pair = featured[start : start + 2]
        cells = [readme_project_cell(project) for project in pair]
        if len(cells) == 1:
            cells.append("<td width=\"50%\"></td>")
        rows.append("<tr>" + "".join(cells) + "</tr>")
    featured_table = "<table>\n" + "\n".join(rows) + "\n</table>"
    supporting_block = ""
    if supporting:
        cards = "\n\n".join(
            f'<a href="{esc(project["url"])}"><img src="profile/project-{project["id"]}.svg" alt="{esc(project["name"])}: {esc(project["scope"])}. {esc(project["summary"])}" width="100%"/></a>\n\n'
            f'**{html_link(project["url"], project["name"])}** — {esc(project["summary"])} '
            f'**Evidence:** {esc(project["evidence"])} · {html_link(project_page_url(project), "Project deep dive")}'
            for project in supporting
        )
        supporting_block = (
            "\n<details>\n"
            "<summary>More robotics and edge projects</summary>\n\n"
            f"{cards}\n"
            "</details>\n"
        )
    links = " · ".join(html_link(link["url"], link["label"]) for link in content["links"])
    principles = "\n".join(f"- {esc(item)}" for item in content["principles"])
    metrics_url = f"profile/metrics.svg?v={esc(metrics_version)}"
    metrics_light_url = f"profile/metrics-light.svg?v={esc(metrics_version)}"
    languages_url = f"profile/languages.svg?v={esc(metrics_version)}"
    languages_light_url = f"profile/languages-light.svg?v={esc(metrics_version)}"
    streak_light_url = f"{CONTRIBUTION_ASSET_BASE}/contribution-streak.svg?v={esc(metrics_version)}"
    streak_dark_url = f"{CONTRIBUTION_ASSET_BASE}/contribution-streak-dark.svg?v={esc(metrics_version)}"
    snake_light_url = f"{CONTRIBUTION_ASSET_BASE}/github-contribution-grid-snake.svg?v={esc(metrics_version)}"
    snake_dark_url = f"{CONTRIBUTION_ASSET_BASE}/github-contribution-grid-snake-dark.svg?v={esc(metrics_version)}"
    badge_row = " ".join(
        f'<img src="{esc(url)}" alt="{esc(alt)}"/>'
        for url, alt in STACK_BADGES
    )
    return f"""# {esc(content['name'])}

<!-- Header: custom animated SVG, followed by the lightweight typing SVG. -->
<p align="center"><img src="profile/hero.svg" alt="{esc(content['name'])}, {esc(content['headline'])} working across applied AI, software systems, data engineering, research, and robotics in {esc(content['location'])}." width="100%"/></p>

<p align="center"><img src="{esc(TYPING_SVG_URL)}" alt="Cycling profile headline: Applied AI and systems engineering; research to tested software; RAG, agents, data, and robotics; Toronto, research engineering." width="100%"/></p>

## About

{esc(content['intro'])}

**{esc(content['location'])} · {esc(content['subheadline'])}**

## Skills & tools

<p align="center">{badge_row}</p>

## Live validation

[![Profile validation](https://github.com/AmDeep/AmDeep/actions/workflows/validate-profile.yml/badge.svg?branch=main)](https://github.com/AmDeep/AmDeep/actions/workflows/validate-profile.yml)
[![Portfolio refresh and Pages deploy](https://github.com/AmDeep/AmDeep/actions/workflows/refresh-profile.yml/badge.svg?branch=main)](https://github.com/AmDeep/AmDeep/actions/workflows/refresh-profile.yml)

## Live repository signals

<!-- These self-hosted charts use public repository metadata only. -->
<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="{metrics_url}"/>
  <source media="(prefers-color-scheme: light)" srcset="{metrics_light_url}"/>
  <img src="{metrics_url}" alt="Owned public repository count, total stars, primary language count, repositories pushed within 30 days, and a 12-month chart grouped by each repository's latest push date." width="100%"/>
</picture></p>

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="{languages_url}"/>
  <source media="(prefers-color-scheme: light)" srcset="{languages_light_url}"/>
  <img src="{languages_url}" alt="Top primary programming languages by repository count. This counts repositories, not lines of code." width="560"/>
</picture></p>

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="{esc(streak_dark_url)}"/>
  <source media="(prefers-color-scheme: light)" srcset="{esc(streak_light_url)}"/>
  <img src="{esc(streak_dark_url)}" alt="Public GitHub contribution summary showing the current streak, longest streak in the past year, and contribution total for the past year." width="100%"/>
</picture></p>

<sub>Repository metrics cover owned public non-fork repositories and refresh about every five minutes; GitHub may delay scheduled runs. Monthly bars group each repository by its latest push date, not commit volume. Language counts use one primary-language label per repository. Contribution cards use public data only; private contribution data is not requested.</sub>

## Contribution activity

<p align="center"><picture>
  <source media="(prefers-color-scheme: dark)" srcset="{esc(snake_dark_url)}"/>
  <source media="(prefers-color-scheme: light)" srcset="{esc(snake_light_url)}"/>
  <img src="{esc(snake_dark_url)}" alt="Animated visualization of AmDeep's public GitHub contribution calendar, refreshed daily. It shows public contribution days, not repository push counts." width="100%"/>
</picture></p>

## Interactive portfolio

The portfolio provides searchable project and repository explorers with category, maturity, and documented-tool filters; comparison of up to three projects; interactive system walkthroughs; source-linked case studies; and dedicated static pages for curated projects. The repository map supports deterministic force layout, drag, pan, zoom, multi-select, connected-project isolation, shortest documented paths, and SVG/PNG export. Timeline, charts, and recruiter paths link back to source-backed records and the relevant interactive demonstration.

The local labs expose their limits: retrieval uses keyword and hashed-token scoring rather than an embedding model; agent steps are deterministic browser fixtures; signal and evaluation data are synthetic; and the arm scene is an illustrative kinematics visualization, not a hardware or dynamics test. No external model or physical system is called from these demos. Motion settings can be paused or reduced, honor the operating-system reduced-motion preference, and are suspended when the page is hidden.

<p align="center"><a href="{PAGES_URL}"><strong>Open the interactive portfolio dashboard →</strong></a></p>
<p align="center"><a href="{PAGES_URL}"><img src="profile/experience-map.svg" alt="Animated visual index connecting applied AI, chemical and biological engineering, robotics, and research/product work. Open the interactive portfolio to explore." width="100%"/></a></p>

<p align="center"><a href="PROFILE_SETUP.md">Refresh the contribution graph or change themes</a></p>

<p align="center"><a href="#selected-work">Selected work</a> · <a href="#career">Career</a> · <a href="#publications">Publications</a> · <a href="#how-i-work">How I work</a></p>

## Selected work

{featured_table}
{supporting_block}
<p align="center"><img src="profile/evidence.svg" alt="Documented portfolio scope: 12 agent labs, 15 retrieval projects, and a 12-stage inference portfolio; these are repository scope counts, not deployment metrics." width="100%"/></p>

{career_block}

{publications_block}

<p align="center"><sub>Interactive companion: React · Motion · Recharts · Lucide · Three.js (the low-power WebGL arm scene loads on demand). The README uses GitHub-native Markdown, expandable sections, and self-hosted SVG.</sub></p>

## How I work

<p align="center"><img src="profile/approach.svg" alt="Engineering approach: gather context, produce a structured proposal, validate it, then verify with tests or replay." width="100%"/></p>

{principles}

## Areas of focus

**Applied AI:** agent systems · retrieval-augmented generation · inference and serving<br/>
**Software and data:** backend and product engineering · data pipelines · cloud and deployment work<br/>
**Research and advanced engineering:** machine-learning evaluation · robotics/physical AI · chemical engineering · biomanufacturing · cheminformatics

The repositories are portfolio projects and reference implementations. Their READMEs describe setup, tests, assumptions, and limitations; no live deployment or business-impact claim is implied.

## Looking for

{esc(content['open_to'])}

## Contact & profiles

{links}

---

<sub>Project visuals are generated from `profile-content.json`. Repository metrics use public GitHub metadata; the contribution graph uses public contributions only. No visitor counter or third-party stats widget is used.</sub>
"""


def render_all(
    content: dict[str, Any], metrics_version: str | None = None
) -> dict[str, str]:
    validate_content(content)
    if metrics_version is None:
        data_path = ROOT / "site" / "src" / "data" / "profile.json"
        if data_path.exists():
            try:
                data = json.loads(data_path.read_text(encoding="utf-8"))
                metrics_version = re.sub(r"[^0-9TZ]", "", data.get("generatedAt", ""))
            except (OSError, json.JSONDecodeError):
                metrics_version = ""
        metrics_version = metrics_version or "bootstrap"
    outputs = {
        "README.md": render_readme(content, metrics_version),
        "profile/hero.svg": render_hero(content),
        "profile/evidence.svg": render_evidence(content),
        "profile/research.svg": render_research_svg(content),
        "profile/experience-map.svg": render_experience_map(content),
        "profile/approach.svg": render_approach(content),
    }
    for project in content["projects"]:
        outputs[f"profile/project-{project['id']}.svg"] = render_project_card(project)
    return outputs


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check",
        action="store_true",
        help="fail if generated README or SVGs differ from the checked-in versions",
    )
    parser.add_argument(
        "--metrics-version",
        help="override the metrics SVG cache-busting version used in README output",
    )
    args = parser.parse_args()
    try:
        outputs = render_all(load_content(), args.metrics_version)
    except (OSError, json.JSONDecodeError, ValueError) as exc:
        print(f"Profile generation failed: {exc}", file=sys.stderr)
        return 1
    stale = []
    for relative_path, text in outputs.items():
        target = ROOT / relative_path
        if args.check:
            if not target.exists() or target.read_text(encoding="utf-8") != text:
                stale.append(relative_path)
        else:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(text, encoding="utf-8")
    if stale:
        print("Generated files are out of date: " + ", ".join(stale), file=sys.stderr)
        print("Run: python scripts/build_profile.py", file=sys.stderr)
        return 1
    if args.check:
        print(f"Profile output is current ({len(outputs)} generated files checked).")
    else:
        print(f"Generated {len(outputs)} profile files.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
