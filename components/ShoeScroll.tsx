"use client";

import {
  createContext,
  useContext,
  useRef,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import {
  useScroll,
  useMotionValueEvent,
  useMotionValue,
  type MotionValue,
} from "framer-motion";

const SEQUENCE_PATH = "/sequence";
const FRAME_PREFIX = "ezgif-frame-";
  const FRAME_EXT = "jpg";
const TOTAL_FRAMES = 240;
const LOAD_CONCURRENCY = 6;
// Per-rAF easing toward the scroll target. Smooths touch scrolling, which Lenis doesn't smooth.
const FRAME_LERP = 0.15;

// Vertical offset (in CSS pixels) to push the rendered shoe below the
// fixed waitlist banner + navbar so they never crop the product.
const TOP_OFFSET_PX = 0;
const NAVBAR_HEIGHT = 122; // strip (47px) + navbar (75px)
const HERO_TEXT_HEIGHT = 180; // px for the bottom text container
const EDGE_FADE = 0.06; // fraction of frame size blended into bg; >~0.08 starts washing out the shoe tips

function getFramePath(i: number): string {
  return `${SEQUENCE_PATH}/${FRAME_PREFIX}${String(i + 1).padStart(3, "0")}.${FRAME_EXT}`;
}

// Coarse-to-fine: every 32nd frame first, then 16th, ... so the whole scroll range
// is roughly covered early and the nearest-loaded fallback never lags far behind.
const LOAD_ORDER = (() => {
  const seen = new Set<number>();
  for (let step = 32; step >= 1; step /= 2)
    for (let i = 0; i < TOTAL_FRAMES; i += step) seen.add(i);
  return Array.from(seen);
})();

type ScrollContextValue = {
  scrollProgress: MotionValue<number>;
  scrollYProgress: MotionValue<number>;
};

const ScrollContext = createContext<ScrollContextValue | null>(null);

export function useShoeScroll() {
  const ctx = useContext(ScrollContext);
  if (!ctx) throw new Error("useShoeScroll must be used inside ShoeScroll");
  return ctx;
}

export default function ShoeScroll({
  children,
}: {
  children?: ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const framesRef = useRef<HTMLImageElement[]>(new Array(TOTAL_FRAMES));
  const loadedFramesRef = useRef(new Set<number>());
  const currentFrameRef = useRef(0);
  const rafRef = useRef<number>(0);
  const targetFrameRef = useRef(0);
  const smoothFrameRef = useRef(0);

  const [ready, setReady] = useState(false);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  const scrollProgress = useMotionValue(0);

  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return;
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight - NAVBAR_HEIGHT - HERO_TEXT_HEIGHT;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
  }, []);

  const drawFrame = useCallback((index: number) => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return;

    let targetRenderIndex = Math.min(
      Math.max(0, Math.round(index)),
      TOTAL_FRAMES - 1
    );

    // Fallback strategy: if requested frame isn't loaded, find nearest loaded frame <= index
    if (!loadedFramesRef.current.has(targetRenderIndex)) {
      let fallbackIndex = -1;
      for (let i = targetRenderIndex; i >= 0; i--) {
        if (loadedFramesRef.current.has(i)) {
          fallbackIndex = i;
          break;
        }
      }
      targetRenderIndex = fallbackIndex !== -1 ? fallbackIndex : 0;
    }

    const frames = framesRef.current;
    const img = frames[targetRenderIndex];

    if (!img?.complete || !img.naturalWidth) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const logicalW = canvas.width / dpr;
    const logicalH = canvas.height / dpr;

    const usableH = Math.max(0, logicalH - TOP_OFFSET_PX);
    const scale = Math.min(
      logicalW / img.naturalWidth,
      usableH / img.naturalHeight
    );
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    const x = (logicalW - drawW) / 2;
    const y = TOP_OFFSET_PX + (usableH - drawH) / 2;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, logicalW, logicalH);
    ctx.fillStyle = "#f1f1f1";
    ctx.fillRect(0, 0, logicalW, logicalH);
    ctx.drawImage(img, x, y, drawW, drawH);

    // Feather frame edges into the page bg so the vignetted frame has no visible seam
    const fx = drawW * EDGE_FADE;
    const fy = drawH * EDGE_FADE;
    const edges: [number, number, number, number, number, number, number, number][] = [
      [x, y, x, y + fy, x, y, drawW, fy],
      [x, y + drawH, x, y + drawH - fy, x, y + drawH - fy, drawW, fy],
      [x, y, x + fx, y, x, y, fx, drawH],
      [x + drawW, y, x + drawW - fx, y, x + drawW - fx, y, fx, drawH],
    ];
    for (const [gx0, gy0, gx1, gy1, rx, ry, rw, rh] of edges) {
      const g = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
      g.addColorStop(0, "rgba(241,241,241,1)");
      g.addColorStop(1, "rgba(241,241,241,0)");
      ctx.fillStyle = g;
      ctx.fillRect(rx, ry, rw, rh);
    }

    currentFrameRef.current = Math.min(
      Math.max(0, Math.round(index)),
      TOTAL_FRAMES - 1
    );
  }, []);

  // Load frame 0, show it, then stream the rest coarse-to-fine regardless of scrolling.
  useEffect(() => {
    let alive = true;
    const queue = LOAD_ORDER.slice(1);

    const loadFrame = (i: number) =>
      new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          loadedFramesRef.current.add(i);
          // Replace a fallback frame if this is the one we're sitting on
          if (alive && i === Math.round(targetFrameRef.current)) drawFrame(i);
          resolve();
        };
        img.onerror = () => {
          console.warn(`Failed to load frame ${i}`);
          resolve();
        };
        img.src = getFramePath(i);
        framesRef.current[i] = img;
      });

    const worker = async () => {
      while (alive && queue.length) await loadFrame(queue.shift()!);
    };

    loadFrame(0).then(() => {
      if (!alive) return;
      resizeCanvas();
      drawFrame(0);
      setReady(true);
      for (let w = 0; w < LOAD_CONCURRENCY; w++) worker();
    });

    return () => {
      alive = false;
      cancelAnimationFrame(rafRef.current);
    };
  }, [resizeCanvas, drawFrame]);

  useEffect(() => {
    if (!ready) return;
    const handleResize = () => {
      resizeCanvas();
      drawFrame(currentFrameRef.current);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [ready, resizeCanvas, drawFrame]);

  const tick = useCallback(() => {
    const target = targetFrameRef.current;
    let cur = smoothFrameRef.current + (target - smoothFrameRef.current) * FRAME_LERP;
    if (Math.abs(target - cur) < 0.05) cur = target;
    smoothFrameRef.current = cur;

    if (Math.round(cur) !== currentFrameRef.current) drawFrame(cur);
    rafRef.current = cur === target ? 0 : requestAnimationFrame(tick);
  }, [drawFrame]);

  useMotionValueEvent(scrollYProgress, "change", (progress) => {
    scrollProgress.set(progress);
    targetFrameRef.current = progress * (TOTAL_FRAMES - 1);
    if (ready && !rafRef.current) rafRef.current = requestAnimationFrame(tick);
  });

  return (
    <ScrollContext.Provider value={{ scrollProgress, scrollYProgress }}>
      <div
        ref={containerRef}
        style={{
          position: "relative",
          height: "400vh",
          width: "100%",
        }}
      >
        <div
          style={{
            position: "sticky",
            top: 0,
            height: "100svh", // svh: keeps bottom text above mobile browser toolbar
            width: "100%",
            overflow: "hidden",
            backgroundColor: "#f1f1f1",
          }}
        >
          <canvas
            ref={canvasRef}
            className={`transition-opacity duration-300 ${
              ready ? "opacity-100" : "opacity-0"
            }`}
            style={{
              position: "absolute",
              top: `${NAVBAR_HEIGHT}px`,
              left: 0,
              display: "block",
            }}
            aria-hidden
          />
          {children}
          

        </div>
      </div>
    </ScrollContext.Provider>
  );
}
