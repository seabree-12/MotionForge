import assert from 'node:assert/strict';
import { copyFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const chrome=process.env.BELL_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const isolated=await mkdtemp(join(tmpdir(),'bell-source-frame-'));
const html=join(isolated,'index.html');
await copyFile('dist/index.html',html);
const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--enable-webgl']});
try{
  const context=await browser.newContext({viewport:{width:1440,height:810},deviceScaleFactor:1,offline:true});
  const page=await context.newPage();
  const errors=[],network=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
  await page.goto(pathToFileURL(html).href);
  await page.waitForFunction(()=>window.shot || document.querySelector('#fallback'));
  assert.deepEqual(errors,[]);
  assert.deepEqual(network,[]);
  const report=await page.evaluate(()=>({
    engine:window.shot.renderer(),size:window.shot.size(),frame:window.shot.frame,meshes:window.shot.meshes,
  }));
  assert.deepEqual(report.size,[1440,810]);
  const screenshot=await page.evaluate(()=>{
    window.shot.draw();
    return document.querySelector('canvas').toDataURL('image/png').split(',')[1];
  });
  assert.ok(screenshot.length>30000);
  const repeat=await page.evaluate(()=>{
    window.shot.draw();
    return document.querySelector('canvas').toDataURL('image/png').split(',')[1];
  });
  assert.equal(repeat,screenshot,'Fixed view changed between consecutive render calls');
  await writeFile(resolve(process.argv[2]??'bell-crossing-source.png'),Buffer.from(screenshot,'base64'));
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>window.shot.size()[0]===390);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  assert.deepEqual(errors,[]);
  assert.deepEqual(network,[]);
  console.log(JSON.stringify({...report,browser:browser.version(),offline:true,network,errors,identicalRedraw:true,narrowViewport:390}));
}finally{
  await browser.close();
  await rm(isolated,{recursive:true,force:true});
}
