const { chromium } = require('playwright');
const assert=require('node:assert/strict');
const base=process.env.TEST_URL||'http://127.0.0.1:8142';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
 try{
   for(const [width,height] of [[1440,900],[320,640],[390,844]]){
     const mobile=width<611;
     const p=await b.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1,reducedMotion:'reduce'});
     p.on('pageerror',e=>{throw e});
     await p.goto(base);
     await p.locator('.deal-name').first().waitFor();
     await p.evaluate(()=>document.fonts.ready);
     const quality=await p.evaluate(()=>{
       const luminance=color=>{
         const rgb=color.match(/[\d.]+/g).slice(0,3).map(c=>{const v=c/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
         return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
       };
       const assess=(a,b)=>{
         const fg=luminance(getComputedStyle(document.querySelector(a)).color),
         bg=luminance(getComputedStyle(document.querySelector(b)).backgroundColor);
         return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
       };
       const icon=document.querySelector('.sidebar nav use');
       return {font:[...document.fonts].some(f=>f.family==='Manrope'&&f.status==='loaded'),
       first:document.querySelector('.deal-name').getBoundingClientRect().top,
       metric:assess('.metric .label','.metrics'), 
       primary:assess('#add','#add'), muted:assess('.company','.deal'),
       nav:assess('nav [aria-current]','nav [aria-current]'), icon:icon?.getAttribute('href'),
       noOverflow:document.documentElement.scrollWidth<=innerWidth};
     });
     assert.ok(quality.font&&quality.noOverflow&&quality.icon==='#nav-pipeline');
     for(const key of mobile?['primary','muted','nav']:['primary','muted','nav','metric'])assert.ok(quality[key]>=4.5,key+' contrast was '+quality[key]);
     assert.ok(quality.first<height-24,'show first deal at '+width+' without scrolling');
     await p.keyboard.press('Tab');
     assert.equal(await p.evaluate(()=>document.activeElement.innerText),'Skip to workspace');
     if(mobile)for(const name of ['#add','#mobile-filters','.lane-chip','.lane-add','.deal-name','.sidebar nav a']){
       const box=await p.locator(name).first().boundingBox();
       assert.ok(box&&box.height>=44,name+' hit area <44px');
     }
     console.log(width+'px plum: verified local Manrope, first record position, contrast, keyboard skip and '+(mobile?'44px mobile controls':'full board')+'.');
     await p.close();
   }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
