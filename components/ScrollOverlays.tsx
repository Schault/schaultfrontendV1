"use client";

import { useTransform, motion } from "framer-motion";
import { useShoeScroll } from "./ShoeScroll";

export default function ScrollOverlays() {
  const { scrollProgress } = useShoeScroll();

  const headline1Opacity = useTransform(scrollProgress, [0, 0.08, 0.25], [1, 1, 0]);
  const headline2Opacity = useTransform(
    scrollProgress,
    [0.25, 0.35, 0.55, 0.65],
    [0, 1, 1, 0]
  );
  const headline3Opacity = useTransform(
    scrollProgress,
    [0.65, 0.75, 0.95, 1],
    [0, 1, 1, 0]
  );

  return (
    <>
      <motion.div
        className="scroll-overlay-text absolute left-0 bottom-0 z-10 flex flex-col items-center justify-center px-6 text-center md:px-12"
        style={{
          opacity: headline1Opacity,
          height: "180px",
          width: "100%",
        }}
      >
        <h1 className="font-lejour text-[12vw] leading-none tracking-[0.17em] text-black md:text-5xl lg:text-6xl">
          SCHAULT
        </h1>
        <p className="mt-3 max-w-md font-inter text-xs text-black/70 md:text-sm lg:text-base">
          Switch your style
        </p>
      </motion.div>

      <motion.div
        className="scroll-overlay-text absolute inset-x-0 bottom-0 z-10 flex h-[180px] items-center justify-center px-6 text-center md:top-0 md:h-auto md:max-w-md md:justify-start md:px-12 md:text-left lg:px-24"
        style={{ opacity: headline2Opacity }}
      >
        <div>
          <h2 className="font-inter text-3xl tracking-wide text-black md:text-4xl lg:text-5xl">
            Breathable Upper.
          </h2>
          <p className="mt-3 font-inter text-sm text-black/70 md:text-base lg:text-lg">
            Separates in seconds. Wash it, swap it, style it differently.
          </p>
        </div>
      </motion.div>

      <motion.div
        className="scroll-overlay-text absolute inset-x-0 bottom-0 z-10 flex h-[180px] items-center justify-center px-6 text-center md:top-0 md:left-auto md:h-auto md:max-w-md md:px-12 md:text-right lg:px-24"
        style={{ opacity: headline3Opacity }}
      >
        <div className="md:ml-auto">
          <h2 className="font-inter text-3xl tracking-wide text-black md:text-4xl lg:text-5xl">
            Durable Grip Sole.
          </h2>
          <p className="mt-3 font-inter text-sm text-black/70 md:text-base lg:text-lg">
            PU-casted with customized tread. Built to last longer,
            independently.
          </p>
        </div>
      </motion.div>
    </>
  );
}
