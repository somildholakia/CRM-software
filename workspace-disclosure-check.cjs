const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const base=process.env.TEST_URL||'http://127.0.0.1:8142';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
 try{
  for(const [width,height] of [[1440,900],[320,640],[390,844]]){
   const mobile=width<611;
   const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,acceptDownloads:true,reducedMotion:'reduce'});
   page.setDefaultTimeout(5000);
   const errors=[];page.on('pageerror',error=>errors.push(String(error)));
   const b=(name,scope=page)=>scope.getByRole('button',{name,exact:true});
   const activate=(locator)=>mobile?locator.tap():locator.click();
   const details=page.locator('#workspace-tools'), summary=details.locator('summary');
   await page.goto(base);await b('Brand rollout').waitFor();await page.evaluate(()=>document.fonts.ready);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.equal(await details.isVisible(),mobile);
   if(!mobile&&process.env.SCREENSHOT_PATH)await page.screenshot({path:process.env.SCREENSHOT_PATH,type:'jpeg',quality:90});
   if(width===390&&process.env.PHONE_SCREENSHOT_PATH){
    await summary.click();await page.screenshot({path:process.env.PHONE_SCREENSHOT_PATH,type:'jpeg',quality:90});await summary.click();
   }
   await activate(b('Brand rollout'));
   await page.locator('#editor').getByLabel('Deal notes').fill('Preserve this edit until reset is confirmed.');
   await activate(b('Save deal',page.locator('#editor')));
   if(mobile){
    assert.equal(await b('Workspace backup').isVisible(),false);
    assert.equal(await b('Reset demo data').isVisible(),false);
    assert.ok((await summary.boundingBox()).height>=44);
    await activate(summary);
    const [backup,reset]=await Promise.all([b('Workspace backup').boundingBox(),b('Reset demo data').boundingBox()]);
    assert.ok(backup.height>=44&&reset.height>=44&&reset.y>backup.y+backup.height+8);
    for(const target of [summary,b('Workspace backup'),b('Reset demo data')]) assert.ok(await target.evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=13.5));
    await page.getByText('Replaces local edits with the sample data.').waitFor();
    await summary.press('Escape');
    assert.equal(await details.evaluate(el=>el.open),false);
    assert.equal(await summary.evaluate(el=>document.activeElement===el),true);
    await activate(summary);
   }
   await activate(b('Workspace backup'));
   const backup=page.locator('#backup-dialog');
   await backup.getByRole('heading',{name:'Workspace backup'}).waitFor();
   const [download]=await Promise.all([page.waitForEvent('download'),activate(b('Download backup',backup))]);
   const saved=JSON.parse(await fs.readFile(await download.path(),'utf8'));
   assert.ok(saved.workspace.deals.some(deal=>deal.notes==='Preserve this edit until reset is confirmed.'));
   await activate(b('Close backup',backup));
   await activate(b('Reset demo data'));
   const confirm=page.locator('#confirm');
   await confirm.getByRole('heading',{name:'Reset demo data?'}).waitFor();
   await activate(b('Cancel',confirm));
   await activate(b('Brand rollout'));
   assert.equal(await page.locator('#editor').getByLabel('Deal notes').inputValue(),'Preserve this edit until reset is confirmed.');
   await activate(b('Cancel',page.locator('#editor')));
   if(mobile)await activate(summary);
   await activate(b('Reset demo data'));await activate(b('Reset demo',confirm));
   await page.locator('#toast').getByText('Demo restored.').waitFor();
   if(mobile&&await details.evaluate(el=>el.open))await activate(summary);
   await activate(b('Brand rollout'));
   assert.notEqual(await page.locator('#editor').getByLabel('Deal notes').inputValue(),'Preserve this edit until reset is confirmed.');
   assert.deepEqual(errors,[]);
   console.log(width+'px: backup exported exact local edit; cancellation preserved it and explicit reset restored the sample.');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
