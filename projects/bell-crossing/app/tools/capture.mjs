import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const wantVideo = process.argv.includes('--video');
const folder = resolve('dist/evidence');
await mkdir(folder, { recursive: true });
const isolated = await mkdtemp(join(tmpdir(), 'bell-crossing-'));
const html = join(isolated, 'index.html');
await copyFile('dist/index.html', html);
const browser = await chromium.launch({
  executablePath: process.env.BELL_CHROME || chrome,
  headless: true,
  args: ['--enable-webgl'],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, offline: true });
const page = await context.newPage();
const errors = [];
const network = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('request', r => { if (/^https?:/.test(r.url())) network.push(r.url()); });

async function frame(t) {
  const result = await page.evaluate(seconds => window.filmCapture.frameAt(seconds), t);
  assert.equal(result, t);
}
async function png() {
  const dataUrl = await page.evaluate(() => document.querySelector('canvas').toDataURL());
  return Buffer.from(dataUrl.split(',')[1], 'base64');
}
async function mark(name, t) {
  await frame(t);
  await writeFile(join(folder, name + '.png'), await png());
}
function joinExit(child) {
  return new Promise((ok, no) => {
    child.once('error', no);
    child.once('exit', (code, signal) => code === 0 ? ok() : no(new Error('ffmpeg exit ' + code + ' ' + signal)));
  });
}
function push(child, bytes) {
  return new Promise((ok, no) => child.stdin.write(bytes, e => e ? no(e) : ok()));
}

try {
  await page.goto(pathToFileURL(html).href);
  await page.waitForFunction(() => Boolean(window.filmCapture), { timeout: 20000 });
  await page.evaluate(() => window.filmCapture.setCapture(true));
  for (const t of [0, 3.9, 5.4, 6.0, 6.8, 8.7333333, 8.8333333, 8.8666667, 8.9, 8.9333333, 11.5]) {
    await mark('look-' + t.toFixed(3), t);
  }
  await page.evaluate(() => window.filmCapture.setGray(true));
  for (const t of [3.9, 5.4, 6.8, 8.9]) await mark('gray-' + t.toFixed(3), t);
  await page.evaluate(() => window.filmCapture.setGray(false));
  await frame(5.4);
  const same = await png();
  await frame(11.5);
  await frame(0);
  await frame(5.4);
  assert.deepEqual(await png(), same, 'unordered sampling changed the frame');
  await frame(0);
  await page.evaluate(() => window.filmCapture.setCapture(false));
  await page.getByRole('button', { name: '播放' }).click();
  await page.waitForFunction(() => window.filmCapture.status().seconds > .20);
  assert.equal(await page.evaluate(() => window.filmCapture.status().audio), 'running');
  const timing = await page.evaluate(async () => {
    const diffs = [];
    let last = await new Promise(r => requestAnimationFrame(r));
    while (diffs.length < 45 && window.filmCapture.status().running) {
      const now = await new Promise(r => requestAnimationFrame(r));
      diffs.push(now - last);
      last = now;
    }
    diffs.sort((a, b) => a - b);
    return { samples: diffs.length, median: diffs[Math.floor(diffs.length / 2)], p95: diffs[Math.floor(diffs.length * .95)], over50: diffs.filter(n => n > 50).length };
  });
  await page.getByRole('button', { name: '暂停' }).click();
  const paused = await page.evaluate(() => window.filmCapture.status().seconds);
  await page.waitForTimeout(120);
  assert.equal(await page.evaluate(() => window.filmCapture.status().seconds), paused);
  await page.getByRole('button', { name: '静音', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: '取消静音' }).getAttribute('aria-pressed'), 'true');
  await page.locator('#progress').fill('11.92');
  await page.getByRole('button', { name: '播放' }).click();
  await page.getByRole('button', { name: '重播' }).waitFor();
  await page.getByRole('button', { name: '重播' }).click();
  await page.waitForFunction(() => window.filmCapture.status().seconds > .05 && window.filmCapture.status().seconds < 2);
  await page.getByRole('button', { name: '暂停' }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await page.screenshot({ path: join(folder, 'mobile-portrait.png') });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => window.filmCapture.setCapture(true));

  if (wantVideo) {
    const wav = Buffer.from(await page.evaluate(() => window.filmCapture.wav()));
    const wavefile = join(isolated, 'shared.wav');
    await writeFile(wavefile, wav);
    const video = resolve('dist/bell-crossing-sample.mp4');
    const child = spawn('ffmpeg', [
      '-loglevel', 'error', '-y', '-thread_queue_size', '64', '-f', 'image2pipe', '-r', '30',
      '-vcodec', 'png', '-i', 'pipe:0', '-i', wavefile,
      '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', video,
    ], { stdio: ['pipe', 'ignore', 'inherit'] });
    const finished = joinExit(child);
    try {
      for (let i = 0; i < 360; i++) {
        await frame(i / 30);
        await push(child, await png());
        if (i % 60 === 0) console.log('Rendered', i, '/ 360');
      }
      child.stdin.end();
      await finished;
    } catch (e) {
      child.kill();
      await finished.catch(() => {});
      throw e;
    }
    console.log(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,width,height,r_frame_rate,duration,nb_frames', '-of', 'compact', video], { encoding: 'utf8' }));
    execFileSync('ffmpeg', ['-v', 'error', '-i', video, '-f', 'null', '-']);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(network, []);
  console.log(JSON.stringify({ browser: browser.version(), offline: true, network, errors, timing }));
} finally {
  await browser.close();
  await rm(isolated, { recursive: true, force: true });
}
