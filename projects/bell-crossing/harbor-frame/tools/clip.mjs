import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,copyFile,mkdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

const video=process.argv.includes('--video');
const exe=process.env.BELL_CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const out=resolve('dist-clip');
const isolated=await mkdtemp(join(tmpdir(),'tide-clip-'));
await copyFile(join(out,'index.html'),join(isolated,'index.html'));
await mkdir(join(out,'evidence'),{recursive:true});
const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-webgl']});
try{
  const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,offline:true});
  const page=await context.newPage();
  const errors=[],requests=[];
  page.on('pageerror',error=>errors.push(String(error)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
  await page.goto(pathToFileURL(join(isolated,'index.html')).href);
  await page.waitForFunction(()=>window.clipCapture||document.querySelector('#fallback'));
  assert.deepEqual(errors,[]);
  await page.evaluate(()=>window.clipCapture.useCapture(true));
  const {cues,duration}=await page.evaluate(()=>({cues:window.clipCapture.cues,duration:window.clipCapture.duration}));
  async function snapshot(t){
    return page.evaluate(s=>window.clipCapture.frameAt(s),t);
  }
  async function png(format='png'){
    return Buffer.from(await page.evaluate(kind=>{
      const canvas=document.querySelector('canvas');
      return canvas.toDataURL('image/'+kind,.95).split(',')[1];
    },format),'base64');
  }
  const f=cues.bellStrike,near=cues.ropeTaut;
  const marks=[
    ['01-low',.30],['02-lift',2.17],['03-drift',3.30],
    ['04-taut-before',near-1/30],['05-taut',near],['06-taut-after',near+1/30],
    ['07-hit-before',f-1/30],['08-hit',f],['09-hit-after',f+1/30],['10-settle',6.70],
  ];
  const evidence={};
  for(const [name,t] of marks){
    evidence[name]=await snapshot(t);
    await writeFile(join(out,'evidence',name+'.png'),await png());
  }
  const baseline=evidence['01-low'],on=evidence['08-hit'];
  assert.ok(evidence['02-lift'].z>baseline.z+.20 && evidence['02-lift'].cart[2]>baseline.cart[2]+.18);
  assert.ok(baseline.slack>.08 && evidence['05-taut'].slack<.005);
  assert.ok(evidence['07-hit-before'].clearance>0 && Math.abs(on.clearance)<.001 && evidence['09-hit-after'].clearance>0);
  for(const item of Object.values(evidence)){
    assert.deepEqual(item.knot,item.wireStart);
    assert.deepEqual(item.crank,item.wireEnd);
    assert.deepEqual(item.pulley,baseline.pulley);
  }
  await snapshot(f);
  const original=await png();
  await snapshot(0);
  assert.deepEqual(await snapshot(f),on);
  assert.deepEqual(await png(),original);

  await snapshot(0);
  await page.evaluate(()=>window.clipCapture.useCapture(false));
  await page.getByRole('button',{name:'播放'}).click();
  await page.waitForFunction(()=>window.clipCapture.status().time>.2);
  assert.equal(await page.evaluate(()=>window.clipCapture.status().audio),'running');
  await page.getByRole('button',{name:'暂停'}).click();
  const paused=await page.evaluate(()=>window.clipCapture.status().time);
  await page.waitForTimeout(130);
  assert.equal(await page.evaluate(()=>window.clipCapture.status().time),paused);
  await page.getByRole('button',{name:'静音',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'取消静音'}).getAttribute('aria-pressed'),'true');
  await page.getByRole('slider').fill(String(duration-.07));
  await page.getByRole('button',{name:'播放'}).click();
  await page.getByRole('button',{name:'重播'}).waitFor();
  await page.getByRole('button',{name:'重播'}).click();
  await page.waitForFunction(()=>window.clipCapture.status().time>.05&&window.clipCapture.status().time<2);
  await page.getByRole('button',{name:'暂停'}).click();
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  await page.setViewportSize({width:1280,height:720});
  await page.evaluate(()=>window.clipCapture.useCapture(true));

  if(video){
    const wav=join(isolated,'tide.wav');
    await writeFile(wav,Buffer.from(await page.evaluate(()=>window.clipCapture.wav())));
    const target=join(out,'bell-crossing-harbor-clip.mp4');
    const ff=spawn('ffmpeg',['-loglevel','error','-y','-thread_queue_size','64','-f','image2pipe','-r','30',
      '-vcodec','mjpeg','-i','pipe:0','-i',wav,'-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p',
      '-c:a','aac','-b:a','160k','-movflags','+faststart','-shortest',target],{stdio:['pipe','ignore','inherit']});
    const exit=new Promise((ok,no)=>{
      ff.once('error',no);
      ff.once('exit',code=>code===0?ok():no(new Error('ffmpeg failed: '+code)));
    });
    try{
      const n=Math.round(duration*30);
      for(let i=0;i<n;i++){
        await snapshot(i/30);
        const data=await png('jpeg');
        await new Promise((ok,no)=>ff.stdin.write(data,err=>err?no(err):ok()));
        if(i%60===0)console.log('Exported',i,'/',n);
      }
      ff.stdin.end();
      await exit;
    }catch(e){ff.kill();await exit.catch(()=>{});throw e;}
    execFileSync('ffmpeg',['-v','error','-i',target,'-f','null','-']);
    console.log(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_name,width,height,r_frame_rate,duration,nb_frames','-of','compact',target],{encoding:'utf8'}));
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(requests,[]);
  const report={browser:browser.version(),cues,duration,errors,requests,narrow:390,identicalRedraw:true,evidence};
  await writeFile(join(out,'evidence','checks.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({...report,evidence:Object.fromEntries(Object.entries(evidence).map(([k,v])=>[k,{t:v.t,clearance:v.clearance,slack:v.slack,z:v.z,cartZ:v.cart[2]}]))}));
}finally{await browser.close();await rm(isolated,{recursive:true,force:true});}
