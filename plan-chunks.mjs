// Splits a video into equal chunks on whole frames, for parallel cloud renders.
// Usage: node plan-chunks.mjs <video folder> <chunks> [fps] [end seconds]   ->  prints  matrix=[{"i":0,"start":0,"end":3.9}, ...]
import fs from "node:fs";
import path from "node:path";

const [, , folder, chunksArg, fpsArg, endArg] = process.argv;
const html = fs.readFileSync(path.join(folder, "index.html"), "utf8");
const root = html.match(/<[^>]*data-composition-id="main"[^>]*>/);
const full = Number((root ? root[0] : html).match(/data-duration="([\d.]+)"/)[1]);
const dur = endArg ? Math.min(full, Number(endArg)) : full;
const fps = Number(fpsArg || 30);
const frames = Math.round(dur * fps);
const n = Math.max(1, Math.min(Number(chunksArg || 20), Math.ceil(frames / 60))); // at least 2 s per chunk
const per = Math.ceil(frames / n);
const out = [];
for (let i = 0, f = 0; f < frames; i++, f += per) {
  out.push({ i, start: +(f / fps).toFixed(6), end: +(Math.min(f + per, frames) / fps).toFixed(6) });
}
console.log(`matrix=${JSON.stringify(out)}`);
