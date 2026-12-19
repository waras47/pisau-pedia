"use client";

import { useEffect, useRef, useState } from "react";
import { Instagram } from "lucide-react";

import { getInstagramEmbedUrl, getInstagramPostUrl } from "@/shared/lib/instagram";
import { cn } from "@/shared/lib/utils";

interface InstagramEmbedProps {
  /** Instagram post/reel link; renders nothing if it isn't one. */
  url: string | null | undefined;
  title: string;
  className?: string;
  /** Button text on the fallback card shown when Instagram refuses the embed. */
  fallbackLabel?: string;
}

const INITIAL_HEIGHT = 520;
/** After the frame loads, how long to wait for Instagram's MEASURE message. */
const MEASURE_TIMEOUT_MS = 4000;

/**
 * Instagram's official post embed. The iframe reports its content height via
 * postMessage ({ type: "MEASURE", details: { height } }) — the same signal
 * Instagram's own embed.js uses — so the frame fits the post without
 * loading that script.
 *
 * Instagram sometimes refuses embeds for logged-out visitors (it redirects
 * the frame to its login page with X-Frame-Options: DENY, which the browser
 * shows as "refused to connect"). A real embed always sends MEASURE, so if
 * none arrives shortly after the frame loads, a card linking to the post on
 * Instagram is shown instead of the browser's error page.
 */
export function InstagramEmbed({ url, title, className, fallbackLabel = "Lihat di Instagram" }: InstagramEmbedProps) {
  const src = getInstagramEmbedUrl(url);
  const postUrl = getInstagramPostUrl(url);
  const ref = useRef<HTMLIFrameElement>(null);
  const measured = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [height, setHeight] = useState(INITIAL_HEIGHT);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    measured.current = false;
    setBlocked(false);

    function onMessage(event: MessageEvent) {
      if (event.origin !== "https://www.instagram.com") return;
      if (event.source !== ref.current?.contentWindow) return;
      try {
        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        const next = Number(data?.details?.height);
        if (data?.type === "MEASURE" && next > 0) {
          measured.current = true;
          setBlocked(false);
          setHeight(Math.ceil(next));
        }
      } catch {
        // Not an Instagram measure message.
      }
    }
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [src]);

  function handleLoad() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (!measured.current) setBlocked(true);
    }, MEASURE_TIMEOUT_MS);
  }

  if (!src || !postUrl) return null;

  if (blocked) {
    return (
      <a
        href={postUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${title} — ${fallbackLabel}`}
        className={cn(
          "group flex aspect-[4/5] w-full flex-col items-center justify-center gap-4 overflow-hidden rounded-md border border-border bg-gradient-to-br from-[#feda75] via-[#d62976] to-[#4f5bd5] p-6 text-center text-white",
          className,
        )}
      >
        <Instagram size={40} strokeWidth={1.5} />
        <span className="inline-flex items-center gap-2 border border-white/80 px-4 py-2 font-body text-xs font-medium uppercase tracking-widest2 transition-colors group-hover:bg-white group-hover:text-[#d62976]">
          {fallbackLabel}
        </span>
      </a>
    );
  }

  return (
    <iframe
      ref={ref}
      src={src}
      title={title}
      loading="lazy"
      scrolling="no"
      allow="encrypted-media"
      allowTransparency
      onLoad={handleLoad}
      style={{ height }}
      className={cn("w-full overflow-hidden rounded-md border border-border bg-white", className)}
    />
  );
}
