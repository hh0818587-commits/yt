import express from "express";
import cors from "cors";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const execFileAsync = promisify(execFile);
const app = express();
app.use(cors({ origin: "https://hh0818587-commits.github.io" }));

const Q = {
  "2160p": "bestvideo[height<=2160]+bestaudio/best[height<=2160]",
  "1440p": "bestvideo[height<=1440]+bestaudio/best[height<=1440]",
  "1080p": "bestvideo[height<=1080]+bestaudio/best[height<=1080]",
  "720p": "bestvideo[height<=720]+bestaudio/best[height<=720]",
  "480p": "bestvideo[height<=480]+bestaudio/best[height<=480]",
  "360p": "bestvideo[height<=360]+bestaudio/best[height<=360]",
  "audio": "bestaudio/best"
};

app.get("/clip", async (req, res) => {
  const id = String(req.query.videoId || "").trim();
  const start = Math.max(0, Number(req.query.start) || 0);
  const end = Math.max(start + 1, Number(req.query.end) || start + 15);
  const q = String(req.query.quality || "720p");
  if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) return res.status(400).json({ error: "Invalid videoId" });

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "clip-"));
  const audio = q === "audio";
  const raw = path.join(dir, audio ? "raw.m4a" : "raw.mp4");
  const out = path.join(dir, audio ? "clip.mp3" : "clip.mp4");

  try {
    await execFileAsync("yt-dlp", ["-f", Q[q] || Q["720p"], "--merge-output-format", audio ? "m4a" : "mp4", "-o", raw, `https://www.youtube.com/watch?v=${id}`]);
    const dur = Math.min(180, end - start);
    const args = audio
      ? ["-ss", String(start), "-t", String(dur), "-i", raw, "-q:a", "2", out]
      : ["-ss", String(start), "-t", String(dur), "-i", raw, "-c:v", "libx264", "-preset", "veryfast", "-c:a", "aac", "-movflags", "+faststart", out];
    await execFileAsync("ffmpeg", args);
    res.download(out, `${id}_${start}-${end}_${q}.${audio ? "mp3" : "mp4"}`, () => fs.rmSync(dir, { recursive: true, force: true }));
  } catch (e) {
    fs.rmSync(dir, { recursive: true, force: true });
    res.status(500).json({ error: "Processing failed", details: e.message });
  }
});

app.listen(process.env.PORT || 3000);
