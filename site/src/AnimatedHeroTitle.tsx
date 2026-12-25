import { useRef } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import SplitType from "split-type";
import { useReducedMotion } from "motion/react";

export default function AnimatedHeroTitle({ paused = false }: { paused?: boolean }) {
  const scope = useRef<HTMLHeadingElement>(null);
  const reduced = useReducedMotion();

  useGSAP(() => {
    if (!scope.current || reduced || paused) return;
    const visual = scope.current.querySelector<HTMLElement>("[data-title-visual]");
    if (!visual) return;
    const split = new SplitType(visual, { types: "chars" });
    gsap.fromTo(
      split.chars,
      { yPercent: 105, opacity: 0, rotateX: -14 },
      { yPercent: 0, opacity: 1, rotateX: 0, duration: 0.52, stagger: 0.014, ease: "power3.out", delay: 0.08 },
    );
    return () => split.revert();
  }, { scope, dependencies: [paused, reduced], revertOnUpdate: true });

  return (
    <h1 id="hero-title" ref={scope} aria-label="Applied AI and systems engineering">
      <span className="hero-title__accessible">Applied AI &amp; systems engineering.</span>
      <span className="hero-title__visual" data-title-visual aria-hidden="true">
        Applied AI &amp;<br /><span>systems<br />engineering.</span>
      </span>
    </h1>
  );
}
