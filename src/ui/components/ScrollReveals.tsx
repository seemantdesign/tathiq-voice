"use client";

import { useEffect } from "react";

export function ScrollReveals() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cancelled = false;
    let revert: (() => void) | undefined;

    // Loaded separately so GSAP doesn't delay the first paint on slow connections.
    // If it fails to load, the content simply stays visible without the animation.
    Promise.all([import("gsap"), import("gsap/ScrollTrigger")])
      .then(([{ gsap }, { ScrollTrigger }]) => {
        if (cancelled) return;
        gsap.registerPlugin(ScrollTrigger);
        const context = gsap.context(() => {
          // Anything already on screen stays put: hiding it now would make it flash,
          // and the hero must never wait on a script to be readable.
          const offScreen = gsap.utils
            .toArray<HTMLElement>("[data-reveal]")
            .filter((el) => el.getBoundingClientRect().top >= innerHeight);
          gsap.set(offScreen, { opacity: 0, y: 20 });
          ScrollTrigger.batch(offScreen, {
            start: "top 88%",
            once: true,
            onEnter: (elements) =>
              gsap.to(elements, {
                opacity: 1,
                y: 0,
                duration: 0.9,
                ease: "power2.out",
                stagger: 0.08,
                overwrite: true,
              }),
          });
          gsap.to("[data-aura]", {
            yPercent: 12,
            ease: "none",
            scrollTrigger: {
              trigger: "[data-hero]",
              start: "top top",
              end: "bottom top",
              scrub: true,
            },
          });
        });
        revert = () => context.revert();
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
      revert?.();
    };
  }, []);

  return null;
}
