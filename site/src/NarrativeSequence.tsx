import { useRef } from "react";
import type { ReactNode } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

export default function NarrativeSequence({
  children,
  active,
}: {
  children: ReactNode;
  active: boolean;
}) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    if (!active || !scope.current) return;
    const steps = Array.from(scope.current.querySelectorAll<HTMLElement>("[data-narrative-step]"));
    if (steps.length === 0) return;
    gsap.registerPlugin(ScrollTrigger);
    gsap.fromTo(
      steps,
      { autoAlpha: 0, y: 18 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.42,
        stagger: 0.12,
        ease: "power2.out",
        scrollTrigger: {
          trigger: scope.current,
          start: "top 82%",
          end: "bottom 55%",
          toggleActions: "play none none reverse",
        },
      },
    );
  }, { scope, dependencies: [active], revertOnUpdate: true });

  return <div className="principle-list" ref={scope}>{children}</div>;
}
