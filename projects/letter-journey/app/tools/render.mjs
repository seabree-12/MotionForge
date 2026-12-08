import { spawn } from 'node:child_process';
import { access, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const html = new URL('../dist/index.html', import.meta.url);

function integerOption(value, name) {
  const number = Number(value);
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(number)) {
    throw new Error(`--${name} 必须是正整数。`);
  }
  return number;
}

function renderOptions() {
  const { values } = parseArgs({
    options: {
      width: { type: 'string', default: '1280' },
      height: { type: 'string', default: '720' },
      fps: { type: 'string', default: '30' },
    },
  });
  const width = integerOption(values.width, 'width');
  const height = integerOption(values.height, 'height');
  const fps = integerOption(values.fps, 'fps');
  if (width % 2 || height % 2) {
    throw new Error('H.264 导出的宽度和高度需要是偶数。');
  }
  return { width, height, fps };
}

async function* frames(page, count, fps) {
  for (let index = 0; index < count; index++) {
    const png = await page.evaluate((time) => window.filmCapture.frameAt(time), index / fps);
    yield Buffer.from(png, 'base64');
    if ((index + 1) % (fps * 5) === 0 || index + 1 === count) {
      console.log(`已渲染 ${index + 1}/${count} 帧`);
    }
  }
}

async function encode(page, fps, duration, audioPath, videoPath) {
  const ffmpeg = spawn(process.env.FFMPEG_PATH || 'ffmpeg', [
    '-hide_banner', '-loglevel', 'warning', '-nostdin',
    '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', 'pipe:0',
    '-i', audioPath, '-map', '0:v:0', '-map', '1:a:0', '-t', String(duration),
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18',
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', videoPath,
  ], { stdio: ['pipe', 'ignore', 'inherit'] });

  const finished = new Promise((resolve, reject) => {
    ffmpeg.once('error', reject);
    ffmpeg.once('close', (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg 编码失败（${signal ?? code}）。`));
    });
  });

  try {
    const count = Math.ceil(duration * fps);
    await Promise.all([pipeline(frames(page, count, fps), ffmpeg.stdin), finished]);
  } catch (error) {
    ffmpeg.kill();
    await finished.catch(() => {});
    throw error;
  }
}

async function render() {
  const { width, height, fps } = renderOptions();
  try {
    await access(html);
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error('找不到 dist/index.html，请先构建网页。');
    throw error;
  }

  const tempDir = await mkdtemp(join(dist, '.video-'));
  let browser;
  try {
    const launch = process.env.CHROME_PATH
      ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' };
    browser = await chromium.launch(launch);
    const page = await browser.newPage({
      offline: true,
      viewport: { width, height },
      reducedMotion: 'no-preference',
    });
    html.hash = 'capture';
    await page.goto(html.href);
    await page.waitForFunction(() => window.filmCapture, undefined, { timeout: 20_000 });
    const duration = await page.evaluate(({ width, height }) => {
      window.filmCapture.resize(width, height);
      return window.filmCapture.duration;
    }, { width, height });
    if (!Number.isFinite(duration) || duration <= 0) throw new Error('无效的影片时长。');

    const audio = await page.evaluate(() => window.filmCapture.renderAudio());
    const audioPath = join(tempDir, 'score.wav');
    const videoPath = join(tempDir, 'film.mp4');
    await writeFile(audioPath, Buffer.from(audio, 'base64'));
    await encode(page, fps, duration, audioPath, videoPath);
    const output = join(dist, 'letter-journey.mp4');
    await rename(videoPath, output);
    console.log(`已导出 ${output}`);
  } finally {
    try {
      await browser?.close();
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  }
}

render().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
