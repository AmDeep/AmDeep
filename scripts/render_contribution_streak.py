#!/usr/bin/env python3
"""Fetch public contribution-calendar data and render accessible streak cards."""

from __future__ import annotations

import argparse
import html
import json
import os
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


API_URL = "https://api.github.com/graphql"
QUERY = """
query PublicContributionCalendar($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
          }
        }
      }
    }
  }
}
"""
THEMES = {
    "dark": {
        "background": "#101826",
        "panel": "#172438",
        "text": "#F3F6FB",
        "muted": "#A9B8CC",
        "accent": "#55D6BE",
        "secondary": "#82A8FF",
        "border": "#2B3B53",
    },
    "light": {
        "background": "#F4F7FA",
        "panel": "#FFFFFF",
        "text": "#182536",
        "muted": "#526477",
        "accent": "#087E70",
        "secondary": "#3058A5",
        "border": "#CFD9E3",
    },
}


def calculate_streaks(
    contribution_days: list[dict[str, Any]], today: date | None = None
) -> dict[str, int]:
    """Calculate current and longest public contribution streaks for the year."""
    if not contribution_days:
        raise ValueError("GitHub returned no contribution-calendar days.")
    today = today or datetime.now(timezone.utc).date()
    counts: dict[date, int] = {}
    for item in contribution_days:
        try:
            day = date.fromisoformat(str(item["date"]))
            count = int(item["contributionCount"])
        except (KeyError, TypeError, ValueError) as exc:
            raise ValueError("GitHub returned an invalid contribution-calendar day.") from exc
        if count < 0:
            raise ValueError("Contribution counts cannot be negative.")
        if day in counts:
            raise ValueError("GitHub returned duplicate contribution-calendar days.")
        if day <= today:
            counts[day] = count

    if not counts:
        raise ValueError("The contribution calendar contains no days up to today.")

    window_start = today - timedelta(days=364)
    daily_counts = {
        window_start + timedelta(days=offset): counts.get(
            window_start + timedelta(days=offset), 0
        )
        for offset in range(365)
    }
    total = sum(daily_counts.values())
    longest = 0
    run = 0
    for day in sorted(daily_counts):
        if daily_counts[day] > 0:
            run += 1
            longest = max(longest, run)
        else:
            run = 0

    anchor = today if daily_counts.get(today, 0) else today - timedelta(days=1)
    current = 0
    cursor = anchor
    while cursor >= window_start and daily_counts.get(cursor, 0) > 0:
        current += 1
        cursor -= timedelta(days=1)

    return {
        "currentStreak": current,
        "longestStreak": longest,
        "totalContributions": total,
    }


def fetch_public_contribution_days(
    username: str, token: str, now: datetime | None = None
) -> list[dict[str, Any]]:
    """Fetch the last 365 days of public contributions; never fall back to zeros."""
    if not token:
        raise RuntimeError("The workflow token is required to query public contributions.")
    now = (now or datetime.now(timezone.utc)).astimezone(timezone.utc)
    start = (now.date() - timedelta(days=364)).isoformat() + "T00:00:00Z"
    end = now.isoformat(timespec="seconds").replace("+00:00", "Z")
    payload = json.dumps(
        {
            "query": QUERY,
            "variables": {"login": username, "from": start, "to": end},
        }
    ).encode("utf-8")
    request = Request(
        API_URL,
        data=payload,
        headers={
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "User-Agent": "AmDeep-Public-Contribution-Card/1.0",
            "X-GitHub-Api-Version": "2022-11-28",
        },
        method="POST",
    )
    try:
        with urlopen(request, timeout=30) as response:
            result = json.loads(response.read().decode("utf-8"))
    except (HTTPError, URLError, TimeoutError, json.JSONDecodeError) as exc:
        status = getattr(exc, "code", None)
        suffix = f" (HTTP {status})" if status else ""
        raise RuntimeError(
            f"GitHub contribution-calendar request failed{suffix}: {type(exc).__name__}"
        ) from None

    if result.get("errors"):
        raise RuntimeError("GitHub returned an error for the public contribution query.")
    user = result.get("data", {}).get("user")
    if not user:
        raise RuntimeError(f"GitHub did not return a public profile for {username}.")
    calendar = (
        user.get("contributionsCollection", {})
        .get("contributionCalendar")
    )
    if not isinstance(calendar, dict):
        raise RuntimeError("GitHub did not return a contribution calendar.")
    days = [
        day
        for week in calendar.get("weeks", [])
        for day in week.get("contributionDays", [])
    ]
    if not days:
        raise RuntimeError("GitHub returned an empty contribution calendar.")
    return days


def render_streak_svg(
    stats: dict[str, int],
    generated_at: str,
    theme: str = "dark",
) -> str:
    if theme not in THEMES:
        raise ValueError(f"Unsupported contribution-card theme: {theme}")
    palette = THEMES[theme]
    title_id = f"contribution-title-{theme}"
    description_id = f"contribution-description-{theme}"
    generated = html.escape(generated_at)
    cards = [
        ("CURRENT STREAK", "currentStreak", "days", palette["accent"]),
        ("LONGEST STREAK · 365 DAYS", "longestStreak", "days", palette["secondary"]),
        ("PUBLIC CONTRIBUTIONS · 365 DAYS", "totalContributions", "total", palette["accent"]),
    ]
    card_markup = []
    card_width, gap, start_x = 344, 32, 52
    for index, (label, key, unit, color) in enumerate(cards):
        x = start_x + index * (card_width + gap)
        value = max(0, int(stats[key]))
        card_markup.append(
            f'<g><rect x="{x}" y="54" width="{card_width}" height="96" rx="16" fill="{palette["panel"]}" stroke="{palette["border"]}"/>'
            f'<rect x="{x}" y="54" width="4" height="96" rx="2" fill="{color}"/>'
            f'<text x="{x + 22}" y="82" fill="{palette["muted"]}" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="10" font-weight="700" letter-spacing=".8">{html.escape(label)}</text>'
            f'<text x="{x + 22}" y="129" fill="{palette["text"]}" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="34" font-weight="700">{value}</text>'
            f'<text x="{x + 88}" y="128" fill="{color}" font-family="SFMono-Regular,Consolas,monospace" font-size="10">{unit}</text></g>'
        )
    description = (
        f"Public GitHub contribution calendar for the past 365 days. "
        f"Current streak: {stats['currentStreak']} days. "
        f"Longest streak: {stats['longestStreak']} days. "
        f"Public contributions: {stats['totalContributions']}. Updated {generated_at}. "
        "Private contributions are not requested."
    )
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="190" viewBox="0 0 1200 190" role="img" aria-labelledby="{title_id} {description_id}">
  <title id="{title_id}">Public GitHub contribution streak</title>
  <desc id="{description_id}">{html.escape(description)}</desc>
  <rect width="1200" height="190" rx="20" fill="{palette["background"]}"/>
  <text x="52" y="32" fill="{palette["text"]}" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="14" font-weight="700">PUBLIC CONTRIBUTION SUMMARY</text>
  <text x="1148" y="32" fill="{palette["muted"]}" text-anchor="end" font-family="SFMono-Regular,Consolas,monospace" font-size="9">UPDATED {generated}</text>
  {''.join(card_markup)}
  <text x="52" y="174" fill="{palette["muted"]}" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="10">Public calendar only · streaks and totals cover the trailing 365 days</text>
</svg>
"""


def write_streak_svgs(
    stats: dict[str, int], generated_at: str, output_dir: Path
) -> list[Path]:
    output_dir.mkdir(parents=True, exist_ok=True)
    files = [
        output_dir / "contribution-streak.svg",
        output_dir / "contribution-streak-dark.svg",
    ]
    for path, theme in zip(files, ("light", "dark"), strict=True):
        path.write_text(
            render_streak_svg(stats, generated_at, theme),
            encoding="utf-8",
        )
    return files


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--username", default=os.environ.get("PROFILE_USERNAME", "AmDeep"))
    parser.add_argument("--output-dir", type=Path, default=Path("dist"))
    args = parser.parse_args()
    token = os.environ.get("GITHUB_TOKEN", "")
    now = datetime.now(timezone.utc)
    try:
        days = fetch_public_contribution_days(args.username, token, now)
        stats = calculate_streaks(days, now.date())
        files = write_streak_svgs(stats, now.isoformat(timespec="seconds"), args.output_dir)
    except (OSError, RuntimeError, ValueError) as exc:
        print(f"Contribution-card generation failed: {exc}", file=sys.stderr)
        return 1
    print(f"Generated {len(files)} public contribution cards for {args.username}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
