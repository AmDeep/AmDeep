from __future__ import annotations

import html
import re
import sys
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from scripts.build_profile import (  # noqa: E402
    esc,
    load_content,
    render_all,
    validate_content,
)


class ProfileBuilderTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.content = load_content(ROOT / "profile-content.json")
        cls.outputs = render_all(cls.content)

    def test_profile_content_has_unique_project_ids_and_links(self) -> None:
        validate_content(self.content)
        self.assertEqual(len(self.content["projects"]), 10)
        self.assertEqual(len(self.content["career"]), 11)
        self.assertEqual(len(self.content["education"]), 3)
        self.assertEqual(
            len({project["id"] for project in self.content["projects"]}),
            len(self.content["projects"]),
        )

    def test_each_svg_is_well_formed_and_accessible(self) -> None:
        svg_outputs = {
            name: value for name, value in self.outputs.items() if name.endswith(".svg")
        }
        self.assertGreaterEqual(len(svg_outputs), 8)
        for name, text in svg_outputs.items():
            with self.subTest(asset=name):
                root = ET.fromstring(text)
                self.assertEqual(root.tag, "{http://www.w3.org/2000/svg}svg")
                self.assertEqual(root.attrib.get("role"), "img")
                self.assertIn("aria-labelledby", root.attrib)
                self.assertIsNotNone(root.find("{http://www.w3.org/2000/svg}title"))
                self.assertIsNotNone(root.find("{http://www.w3.org/2000/svg}desc"))
        metrics_path = ROOT / "profile" / "metrics.svg"
        self.assertTrue(metrics_path.is_file())
        metrics_root = ET.parse(metrics_path).getroot()
        self.assertEqual(metrics_root.attrib.get("role"), "img")

    def test_readme_has_no_empty_states_or_third_party_stats_widgets(self) -> None:
        readme = self.outputs["README.md"].lower()
        forbidden = (
            "waiting for the first data refresh",
            "github-readme-stats",
            "streak-stats",
            "github-readme-activity-graph",
            "komarev",
            "profile views",
        )
        for text in forbidden:
            with self.subTest(text=text):
                self.assertNotIn(text, readme)

    def test_github_profile_uses_native_interaction_and_visual_index(self) -> None:
        readme = self.outputs["README.md"]
        self.assertIn("<details>", readme)
        self.assertIn('href="https://amdeep.github.io/AmDeep/"', readme)
        self.assertIn("profile/experience-map.svg", readme)
        self.assertIn("profile/hero.svg", readme)
        self.assertIn("profile/research.svg", readme)
        self.assertIn("readme-typing-svg.demolab.com", readme)
        self.assertIn("img.shields.io/badge/Python", readme)
        self.assertIn("img.shields.io/badge/Rust", readme)
        self.assertIn("Applied+AI+%26+systems+engineering", readme)
        self.assertIn("validate-profile.yml/badge.svg", readme)
        self.assertIn("refresh-profile.yml/badge.svg", readme)
        self.assertIn("mailto:amardeeps5201@gmail.com", readme)
        self.assertIn("https://amdeep.github.io/AmDeep/resume.pdf", readme)
        self.assertIn("profile/languages.svg", readme)
        self.assertIn("profile/metrics-light.svg", readme)
        self.assertIn("profile/languages-light.svg", readme)
        self.assertIn("contribution-streak-dark.svg", readme)
        self.assertIn("github-contribution-grid-snake-dark.svg", readme)
        self.assertIn("prefers-color-scheme: light", readme)
        self.assertIn("shields.io/badge/ROS_2-Robotics", readme)
        self.assertIn("public contribution days", readme.lower())
        self.assertIn('href="PROFILE_SETUP.md"', readme)
        self.assertIn("refresh about every five minutes", readme)
        order = [
            'src="profile/hero.svg"',
            "readme-typing-svg.demolab.com",
            "## About",
            "## Skills & tools",
            "## Live repository signals",
            "## Contribution activity",
            "## Interactive portfolio",
            "## Selected work",
            "## Contact & profiles",
        ]
        self.assertEqual([readme.index(marker) for marker in order], sorted(readme.index(marker) for marker in order))
        self.assertIn("comparison of up to three projects", readme)
        self.assertIn("reduced-motion settings", readme)

        hero = self.outputs["profile/hero.svg"]
        experience_map = self.outputs["profile/experience-map.svg"]
        for marker in ("orbit-ring", "flow-trace", "float-node", "prefers-reduced-motion"):
            with self.subTest(marker=marker):
                self.assertIn(marker, hero)
        self.assertIn("flow-trace", experience_map)
        self.assertIn("RESEARCH &amp; PRODUCT", experience_map)

    def test_contribution_graph_workflow_is_scheduled_and_manual(self) -> None:
        workflow = ROOT / ".github" / "workflows" / "update-contribution-graph.yml"
        self.assertTrue(workflow.is_file())
        text = workflow.read_text(encoding="utf-8")
        self.assertIn("workflow_dispatch:", text)
        self.assertIn("schedule:", text)
        self.assertIn("github_user_name: AmDeep", text)
        self.assertIn("snk-dist/github-contribution-grid-snake.svg", text)
        self.assertIn("streak-dist", text)
        self.assertIn("publish-dist", text)
        self.assertIn("publish_branch: output", text)
        self.assertIn("contents: write", text)
        self.assertIn("scripts/render_contribution_streak.py", text)

    def test_profile_setup_explains_permissions_and_manual_refresh(self) -> None:
        guide = ROOT / "PROFILE_SETUP.md"
        self.assertTrue(guide.is_file())
        text = guide.read_text(encoding="utf-8").lower()
        self.assertIn("run the contribution workflow manually", text)
        self.assertIn("does not require a personal access token", text)
        self.assertIn("contents: write", text)
        self.assertIn("github-light", text)
        self.assertIn("github actions are enabled", text)
        self.assertIn("capsule-render and scribesvg", text)
        self.assertIn("github pet, git bonsai, repoverse, devquest, cortex, and gitskins", text)

    def test_all_readme_svg_references_are_generated(self) -> None:
        readme = self.outputs["README.md"]
        self.assertNotIn(
            "raw.githubusercontent.com/AmDeep/AmDeep/main/profile/",
            readme,
        )
        referenced = re.findall(
            r'<img src="(?:\./)?profile/([^"? ]+\.svg)(?:\?v=[^"]+)?',
            readme,
        )
        self.assertGreaterEqual(len(referenced), 8)
        for filename in referenced:
            with self.subTest(asset=filename):
                self.assertTrue(
                    f"profile/{filename}" in self.outputs
                    or (ROOT / "profile" / filename).is_file()
                )
        for filename in ("metrics-light.svg", "languages-light.svg"):
            with self.subTest(theme_asset=filename):
                self.assertTrue((ROOT / "profile" / filename).is_file())

    def test_all_projects_are_linked_from_readme(self) -> None:
        readme = self.outputs["README.md"]
        for project in self.content["projects"]:
            with self.subTest(project=project["repo"]):
                self.assertIn(project["url"], readme)
                self.assertIn(f"profile/project-{project['id']}.svg", self.outputs)

    def test_readme_includes_source_linked_research_and_timeline(self) -> None:
        readme = self.outputs["README.md"]
        research = self.content["research"]
        self.assertIn("## Career", readme)
        self.assertIn("## Publications", readme)
        self.assertIn("## Projects & recognition", readme)
        self.assertIn("profile/research.svg", readme)
        self.assertIn("Full source-linked career history · 11 role listings", readme)
        for role in self.content["career"]:
            with self.subTest(role=role["organization"]):
                self.assertIn(role["organization"], readme)
                self.assertIn(html.escape(role["role"], quote=True), readme)
        for publication in research["publications"]:
            with self.subTest(publication=publication["label"]):
                self.assertIn(publication["url"], readme)
                self.assertIn(publication["label"], readme)
                self.assertIn(publication["title"], readme)
        self.assertIn(research["milestone"]["url"], readme)
        self.assertIn(research["timeline_url"], readme)
        self.assertIn(html.escape(research["scholar_url"], quote=True), readme)
        self.assertIn("no award claims included", readme)

    def test_long_running_svg_motion_is_disabled_or_respects_reduced_motion(self) -> None:
        for name, text in self.outputs.items():
            if name.endswith(".svg"):
                with self.subTest(asset=name):
                    if "animation:" in text or "@keyframes" in text:
                        self.assertIn("prefers-reduced-motion: reduce", text)

    def test_text_escaping_prevents_malformed_svg(self) -> None:
        self.assertEqual(esc("R&D <AI>"), "R&amp;D &lt;AI&gt;")
        altered = dict(self.content)
        altered["name"] = "R&D <AI>"
        outputs = render_all(altered)
        ET.fromstring(outputs["profile/hero.svg"])
        self.assertIn("R&amp;D &lt;AI&gt;", outputs["profile/hero.svg"])

    def test_project_counts_are_qualified_as_scope_not_impact(self) -> None:
        evidence = self.outputs["profile/evidence.svg"]
        self.assertIn("PROJECT SCOPE, NOT VANITY METRICS", evidence)
        self.assertIn("not deployment volume or user impact", evidence)

    def test_project_maturity_is_visible_for_every_featured_project(self) -> None:
        readme = self.outputs["README.md"]
        for project in self.content["projects"]:
            with self.subTest(project=project["id"]):
                self.assertTrue(project["maturity"])
                self.assertIn(f"Project maturity:</em> {project['maturity']}", readme)


if __name__ == "__main__":
    unittest.main()
