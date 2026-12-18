"use client";
import { useRef, useState } from "react";

interface Props { stories: { main: string; volunteering: string; teaching: string; talent: string } }
type Key = keyof Props["stories"];

const TITLES: Record<Key, string> = {
  main: "Watch youth stories", volunteering: "Volunteering testimonial", teaching: "Teaching testimonial", talent: "Talent testimonial",
};

function embed(url: string): { kind: "iframe" | "video" | "link"; src: string } {
  try {
    const u = new URL(url);
    const h = u.hostname.replace(/^www\./, "");
    if (h === "youtu.be") return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}?rel=0` };
    if (h.endsWith("youtube.com")) {
      const id = u.searchParams.get("v") || u.pathname.split("/").filter(Boolean).pop();
      if (id) return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${id}?rel=0` };
    }
    if (h === "vimeo.com") return { kind: "iframe", src: `https://player.vimeo.com/video/${u.pathname.split("/").filter(Boolean).pop()}` };
    if (/\.(mp4|webm|ogg)$/i.test(u.pathname)) return { kind: "video", src: url };
  } catch { /* fall through */ }
  return { kind: "link", src: url };
}

export default function Stories({ stories }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [key, setKey] = useState<Key>("main");
  const open = (k: Key) => { setKey(k); ref.current?.showModal(); };
  const close = () => ref.current?.close();
  const url = stories[key];
  const e = url ? embed(url) : null;

  return (
    <>
      <div className="lp-media">
        <button type="button" className="lp-vid" onClick={() => open("main")} aria-label="Watch youth stories">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/video.jpg" alt="" width={242} height={205} />
        </button>
        <div className="lp-tbs">
          {([["volunteering", "Volunteering", "testimonial", 1], ["teaching", "Teaching", "testimonial", 2], ["talent", "Talent", "testimonial", 3]] as const).map(([k, a, b, n]) => (
            <button type="button" className="lp-tb" key={k} onClick={() => open(k)} aria-label={`${a} ${b}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/assets/tbtn-${n}.png`} alt="" width={176} height={63} />
              <span aria-hidden="true"><i style={{ fontStyle: "normal" }}>{a}<br />{b}</i></span>
            </button>
          ))}
        </div>
      </div>
      <dialog ref={ref} className="lp-dialog" aria-labelledby="story-title" onClick={(ev) => { if (ev.target === ref.current) close(); }}>
        <div className="lp-dialog-in">
          <h3 id="story-title">{TITLES[key]}</h3>
          {e?.kind === "iframe" && <iframe className="frame16" src={e.src} title={TITLES[key]} allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />}
          {e?.kind === "video" && <video className="frame16" src={e.src} controls playsInline />}
          {e?.kind === "link" && <div className="soon"><p><a href={e.src} target="_blank" rel="noopener noreferrer">Open the video in a new tab</a></p></div>}
          {!e && <div className="soon"><p>This story is on its way. Check back soon to hear from young people across Algeria.</p></div>}
          <button type="button" className="close" onClick={close}>Close</button>
        </div>
      </dialog>
    </>
  );
}
