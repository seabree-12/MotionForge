import assert from 'node:assert/strict';
import {copyFile,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

const browser=await chromium.launch({
  executablePath:process.env.BELL_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless:true,args:['--enable-webgl'],
});
const isolated=await mkdtemp(join(tmpdir(),'bell-harbor-'));
await copyFile('dist/index.html',join(isolated,'index.html'));
try{
  const context=await browser.newContext({viewport:{width:1440,height:810},deviceScaleFactor:1,offline:true});
  const page=await context.newPage();
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
  await page.goto(pathToFileURL(join(isolated,'index.html')).href);
  await page.waitForFunction(()=>window.harborFrame||document.querySelector('#fallback'));
  assert.deepEqual(errors,[]);
  assert.deepEqual(requests,[]);
  const report=await page.evaluate(()=>window.harborFrame.metadata());
  assert.equal(report.width,1440);
  assert.equal(report.height,810);
  async function capture(){
    return page.evaluate(()=>{
      window.harborFrame.render();
      return document.querySelector('canvas').toDataURL('image/png').split(',')[1];
    });
  }
  const image=await capture();
  assert.ok(image.length>60000,'Frame lacks scene information');
  assert.equal(image,await capture(),'Repeated rendering changed the static frame');
  await writeFile(resolve(process.argv[2]??'bell-crossing-harbor.png'),Buffer.from(image,'base64'));
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>window.harborFrame.metadata().width===390);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  assert.deepEqual(errors,[]);
  assert.deepEqual(requests,[]);
  console.log(JSON.stringify({...report,browser:browser.version(),offline:true,errors,requests,identicalRedraw:true,narrowViewport:390}));
}finally{
  await browser.close();
  await rm(isolated,{force:true,recursive:true});
}
