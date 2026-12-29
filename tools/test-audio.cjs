'use strict';
// Run against a local static server, or pass a complete /guitar/ URL.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

async function main() {
  const browser = await chromium.launch({headless:true, channel:process.platform==='win32'?'msedge':undefined});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:920}});
    const errors = [], requests = [];
    page.on('pageerror', e=>errors.push(e.message));
    page.on('request', r=>{if(r.url().endsWith('.bank')) requests.push(r.url())});
    await page.goto(process.argv[2] || 'http://127.0.0.1:8000/guitar/');
    await page.waitForSelector('#tab svg');
    const ready = async () => {
      await page.waitForSelector('#audition:enabled',{timeout:40000});
      assert.equal(await page.isVisible('#retryTone'),false);
    };
    await ready();
    assert.equal(requests.length,1);
    assert(requests[0].endsWith('/steel.bank'));
    for (const [id,count] of Object.entries({steel:36,nylon:30,clean:13,jazz:13,piano:14,synth:0})) {
      if (id!=='steel') await page.selectOption('#tone',id);
      await ready();
      const result = await page.evaluate(async () => {
        const bank = instruments;
        const samples = bank.samples || [];
        for (const s of samples) {
          if(s.buffer.duration < 1 || s.buffer.numberOfChannels !== 1) throw Error('Invalid sample');
          if(bank.nearest(s.string||3,s.midi).midi!==s.midi) throw Error('Wrong root');
        }
        const rms = async (duration, cut = false) => {
          const hz = 44100, ctx = new OfflineAudioContext(1,hz*6.5,hz);
          const p = new StringPlayer(ctx,ctx.destination,bank);
          p.pluck(6,40,'',duration);
          if(cut)p.damp(6,.3);
          const x = (await ctx.startRendering()).getChannelData(0);
          return [.05,.75,1.7,4,6.2].map(t=>{
            const y = x.subarray(Math.floor(hz*t),Math.floor(hz*(t+.16)));
            return Math.sqrt(y.reduce((v,z)=>v+z*z,0)/y.length);
          });
        };
        return {count:samples.length, short:await rms(.42), natural:await rms(3.4),
                long:await rms(6), muted:await rms(6,true)};
      });
      console.log(id, result.count, 'RMS @ .05/.75/1.7/4/6.2s', ...['natural','long'].map(k=>
        result[k].map(x=>x.toFixed(5)).join(' ')));
      assert.equal(result.count,count);
      assert(result.short[0]>.001 && result.short[1]===0 && result.muted[1]===0);
      assert(result.natural[2]>.0001 && result.natural[3]===0);
      assert(result.long[3]>.0001 && result.long[4]===0);
      await page.click('#audition');
      assert(await page.evaluate(()=>strings.strings.size===3));
      await page.click('#audition');
      assert(await page.evaluate(()=>!strings));
    }
    await page.selectOption('#sustain','6');
    await page.selectOption('#tone','nylon');
    await ready();
    await page.reload();
    await ready();
    assert.equal(await page.inputValue('#sustain'),'6');
    assert.equal(await page.inputValue('#tone'),'nylon');
    await page.click('#audition');
    assert(await page.evaluate(()=>{
      const s=strings.strings, first=s.get(6), third=s.get(3);
      strings.pluck(6,first.midi,'延音',6);
      if(first!==s.get(6))return false;
      strings.pluck(6,first.midi+2,'滑入',6);
      if(first===s.get(6)||s.get(3)!==third)return false;
      strings.damp(6);
      return s.size===2&&!s.has(6);
    }));
    await page.click('#audition');
    await page.route('**/clean.bank',route=>route.abort());
    await page.selectOption('#tone','clean');
    await page.waitForSelector('#retryTone');
    await page.click('#audition');
    assert(await page.evaluate(()=>strings.strings.get(6).source instanceof OscillatorNode));
    await page.click('#audition');
    await page.unroute('**/clean.bank');
    await page.click('#retryTone');
    await ready();
    assert(await page.evaluate(()=>instruments.samples.length===13));
    for(const width of [320,375,768,1280]) {
      await page.setViewportSize({width,height:860});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow at '+width);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS');
  } finally { await browser.close() }
}
main().catch(e=>{console.error(e);process.exitCode=1});
