// "See it in one minute": the demo video on the landing. It shows only when the
// file is in app/public/ at build time; until then nothing renders.
import { existsSync } from "node:fs";
import { join } from "node:path";

/** Drop the video here (and, if there is one, its captions as demo.vtt). */
const VIDEO = "demo.mp4";
const CAPTIONS = "demo.vtt";

export default function DemoVideo() {
  const dir = join(process.cwd(), "public");
  if (!existsSync(join(dir, VIDEO))) return null;
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  const captions = existsSync(join(dir, CAPTIONS));
  return (
    <div className="demo-video">
      <h3>See it in one minute</h3>
      <video controls preload="metadata" playsInline width={1280} height={720}>
        <source src={`${base}/${VIDEO}`} type="video/mp4" />
        {captions && <track kind="captions" src={`${base}/${CAPTIONS}`} srcLang="en" label="English" default />}
        <a href={`${base}/${VIDEO}`}>Download the video</a>
      </video>
    </div>
  );
}
