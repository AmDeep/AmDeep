from __future__ import annotations

import sys
import unittest
import xml.etree.ElementTree as ET
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from render_contribution_streak import (  # noqa: E402
    calculate_streaks,
    render_streak_svg,
)


class ContributionStreakTests(unittest.TestCase):
    def test_calculates_current_longest_and_total_public_contributions(self) -> None:
        days = [
            {"date": "2026-12-20", "contributionCount": 1},
            {"date": "2026-12-21", "contributionCount": 2},
            {"date": "2026-12-22", "contributionCount": 1},
            {"date": "2026-12-23", "contributionCount": 0},
            {"date": "2026-12-24", "contributionCount": 3},
        ]
        self.assertEqual(
            calculate_streaks(days, date(2026, 12, 24)),
            {"currentStreak": 1, "longestStreak": 3, "totalContributions": 7},
        )

    def test_current_streak_uses_yesterday_when_today_has_no_activity(self) -> None:
        days = [
            {"date": "2026-12-22", "contributionCount": 2},
            {"date": "2026-12-23", "contributionCount": 1},
            {"date": "2026-12-24", "contributionCount": 0},
        ]
        stats = calculate_streaks(days, date(2026, 12, 24))
        self.assertEqual(stats["currentStreak"], 2)

    def test_rejects_missing_calendar_days_and_negative_values(self) -> None:
        with self.assertRaisesRegex(ValueError, "no contribution-calendar days"):
            calculate_streaks([], date(2026, 12, 24))
        with self.assertRaisesRegex(ValueError, "cannot be negative"):
            calculate_streaks(
                [{"date": "2026-12-24", "contributionCount": -1}],
                date(2026, 12, 24),
            )

    def test_streak_svg_is_accessible_and_has_light_and_dark_palettes(self) -> None:
        stats = {"currentStreak": 5, "longestStreak": 18, "totalContributions": 402}
        for theme in ("light", "dark"):
            with self.subTest(theme=theme):
                svg = render_streak_svg(stats, "2026-12-24T12:00:00Z", theme)
                root = ET.fromstring(svg)
                self.assertEqual(root.attrib["role"], "img")
                self.assertIn("aria-labelledby", root.attrib)
                self.assertIsNotNone(root.find("{http://www.w3.org/2000/svg}title"))
                self.assertIsNotNone(root.find("{http://www.w3.org/2000/svg}desc"))
                text = "".join(root.itertext())
                self.assertIn("5", text)
                self.assertIn("18", text)
                self.assertIn("402", text)
                self.assertIn("Public contributions: 402", text)


if __name__ == "__main__":
    unittest.main()
