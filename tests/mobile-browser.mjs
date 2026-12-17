// Local smoke tests. All API responses are synthetic; no production credentials or mutations.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import process from "node:process";
import console from "node:console";
import {setTimeout as delay} from "node:timers/promises";
import {URL} from "node:url";
const base="http://127.0.0.1:4173";
const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port","4173","--strictPort"],{stdio:"inherit"});
const today=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Detroit",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const year=Number(today.slice(0,4));
const group={year,class_id:"class-a",name:"Senior LO206 Extra Long Racing Class Name",scores_counted:11,published:1,historical:0,locked:0,archived:0};
const historical={...group,year:year-1,historical:1,locked:1,archived:1};
const rounds=Array.from({length:14},(_,i)=>({id:"round-"+i,ordinal:i,label:"Race "+(i+1)+" — season event",event_id:i===0?"race-a":"race-"+i}));
const entries=Array.from({length:4},(_,i)=>({id:"entry-"+i,driver_id:"driver-"+i,name:"Example Long Driver Name "+(i+1),kart_number:String(i+10),source_row:null,published_total:null,published_total_raw:null,total:200-i,calculated:200-i,rank:i+1,dropped:[],scores:{"round-0":{round_id:"round-0",entry_id:"entry-"+i,points:200-i,raw:String(200-i)}}}));
const directory=entries.map(e=>({id:e.driver_id,name:e.name,entries:1,last_year:year,aliases:[]}));
const event={id:"race-a",date:today,type:"points",title:"Championship race with a long descriptive name",status:"scheduled",start_time:"12:00",end_time:null,notes:"A longer description for the race day.",points_multiplier:1};
const events=[event,...["wmkc","non_points","practice"].map(type=>({...event,id:"fixture-"+type,type,title:"Example "+type})),...Array.from({length:12},(_,i)=>({...event,id:"race-"+(i+1),date:year+"-"+String(i%12+1).padStart(2,"0")+"-15",title:"Race "+(i+2)}))];
const rules={basePoints:[200,175,155,140,130,120,110,100,90,80,75,70,65,60,55,50,45],entryBonus:1};
const pages=["/","/schedule","/results","/info","/info/classes","/info/school","/info/forms","/info/motorcycles","/info/layout","/info/directions","/info/photos","/info/videos","/contact"];
let browser;
async function checkWidth(page,label){
 const dimensions=await page.evaluate(()=>({viewport:globalThis.document.documentElement.clientWidth,document:globalThis.document.documentElement.scrollWidth}));
 assert.ok(dimensions.document<=dimensions.viewport+1,label+" overflows: "+JSON.stringify(dimensions));
}
async function visible(locator){await locator.waitFor({state:"visible",timeout:10000})}
async function configure(page){
 await page.route("**/*",async route=>{
  const url=new URL(route.request().url());
  if(url.origin==="https://www.facebook.com"&&url.pathname==="/plugins/page.php")return route.fulfill({status:200,contentType:"text/html",body:"<html><body>Mock Facebook timeline</body></html>"});
  if(url.origin!==base)return route.abort();
  const p=url.pathname;
  if(!p.startsWith("/api/"))return route.continue();
  let data;
  const method=route.request().method();
  if(method==="POST"&&/\/entries$/.test(p))data={id:"new-entry",driver_id:"new-driver",name:"Mobile Test Driver",kart_number:"77"};
  else if(method!=="GET")return route.fulfill({status:403,json:{error:"Only mocked registration is allowed"}});
  else if(p==="/api/admin/session")data={email:"owner@example.test"};
  else if(p==="/api/seasons")data=[year,year-1];
  else if(p==="/api/events")data=Number(url.searchParams.get("year"))===year?events:[];
  else if(p==="/api/results"||p==="/api/admin/results")data=[group,historical];
  else if(p==="/api/classes")data=[group,historical].map(g=>({year:g.year,class_id:g.class_id,name:g.name,specs:{cycle:"4-cycle",age:"15+ years",weight:"365 lbs",engine:"Black slide",tires:"MG Reds",engine_weights:"Example engine: 365 lbs",notes:"Example class requirement"}}));
  else if(/^\/api\/(admin\/)?results\/\d+\/class-a$/.test(p))data={group:p.includes("/"+(year-1)+"/")?historical:group,rounds,entries};
  else if(p==="/api/admin/drivers")data=directory;
  else if(p.endsWith("/edit-lock")){const old=p.includes("/"+(year-1)+"/");data={archived:old,locked:old}}
  else if(p.endsWith("/finish-points"))data=rules;
  else if(/^\/api\/admin\/scoring\/\d+$/.test(p))data={count:11,mixed:false,historical:false,locked:false,groups:[group]};
  else return route.fulfill({status:404,json:{error:"Unmocked API: "+p}});
  return route.fulfill({status:method==="POST"?201:200,json:data});
 });
 page.on("dialog",dialog=>dialog.accept());
}
try{
 for(let i=0;i<60;i++){
  try{if((await globalThis.fetch(base)).ok)break}catch{/* preview starting */}
  if(i===59)throw Error("Preview did not start");
  await delay(250);
 }
 browser=await chromium.launch({headless:true});
 for(const width of [320,390,768,1280]){
  const page=await browser.newPage({viewport:{width,height:844},timezoneId:"America/Detroit"});
  await configure(page);
  for(const path of pages){
   await page.goto(base+path,{waitUntil:"domcontentloaded"});
   await visible(page.locator("main h1").first());
   if(path==="/"){
    const frame=page.locator(".facebook-frame");
    await visible(frame);
    const embed=new URL(await frame.getAttribute("src"));
    assert.equal(embed.origin,"https://www.facebook.com");
    assert.equal(embed.pathname,"/plugins/page.php");
    assert.equal(embed.searchParams.get("href"),"https://www.facebook.com/profile.php?id=100063490541783");
    assert.equal(embed.searchParams.get("tabs"),"timeline");
    assert.ok(Number(embed.searchParams.get("width"))<=Math.min(500,width));
    assert.equal(await page.locator(".facebook-intro .primary").getAttribute("href"),"https://www.facebook.com/profile.php?id=100063490541783");
    assert.equal(await page.locator("footer a[href*='facebook.com']").count(),1);
    const brand=page.locator(".brand-icon");
    await visible(brand);
    assert.equal(await brand.getAttribute("src"),"/elkt-logo.webp");
    await brand.evaluate(img=>img.decode());
    assert.equal(await brand.evaluate(img=>img.naturalWidth),128);
    assert.equal(await page.locator('link[rel="icon"]').getAttribute("href"),"/elkt-logo.webp");
   }
   if(path==="/schedule"){
    await visible(page.locator(".public-schedule .events"));
    for(const [type,color] of [["points","rgb(199, 43, 48)"],["wmkc","rgb(21, 128, 61)"],["non_points","rgb(250, 204, 21)"],["practice","rgb(37, 99, 235)"]]){
     const item=page.locator(".public-schedule .event."+type).first();await visible(item);
     assert.equal(await item.evaluate(el=>globalThis.getComputedStyle(el).borderLeftColor),color);
     assert.equal(await page.locator(".schedule-legend-item."+type+" .event-swatch").evaluate(el=>globalThis.getComputedStyle(el).backgroundColor),color);
    }
    await visible(page.locator(".race-day-schedule"));
    assert.equal(await page.locator(".race-day-card").count(),2);
    assert.equal(await page.locator(".race-day-timeline li").count(),6);
    assert.equal(await page.locator(".race-day-start strong").textContent(),"Racing begins");
    await checkWidth(page,width+" race day timetable");
    // Wait for the single-year request triggered by the view switch, then for React to render its data.
    await Promise.all([
     page.waitForResponse(response=>response.url()===base+"/api/events?year="+year&&response.ok()),
     page.getByRole("button",{name:"Calendar view"}).click()
    ]);
    await page.waitForFunction(()=>{
     const el=globalThis.document.querySelector(".public-calendar .calendar-event.non_points");
     return el?.isConnected;
    });
    if(width<=650){
     await visible(page.locator(".calendar-month-agenda .event.non_points"));
     await page.waitForFunction(()=>{
      const dots=[...globalThis.document.querySelectorAll(".public-calendar .mixed-event-count .event-swatch")];
      const expected={points:"rgb(199, 43, 48)",wmkc:"rgb(21, 128, 61)",non_points:"rgb(250, 204, 21)",practice:"rgb(37, 99, 235)"};
      return dots.length===4&&Object.entries(expected).every(([type,color])=>dots.some(el=>el.classList.contains(type)&&globalThis.getComputedStyle(el).backgroundColor===color));
     },undefined,{timeout:10000});
    }else{
     await page.waitForFunction(()=>{
      const el=globalThis.document.querySelector(".public-calendar .calendar-event.non_points");
      return el?.isConnected&&globalThis.getComputedStyle(el).color==="rgb(21, 25, 31)"&&globalThis.getComputedStyle(el).backgroundColor==="rgb(250, 204, 21)";
     },undefined,{timeout:10000});
    }
    await checkWidth(page,width+" schedule calendar");
   }
   if(path==="/info"||path.startsWith("/info/")&&path!=="/info/directions"){
    const nav=page.locator(".info-navigation");await visible(nav);
    assert.equal(await nav.locator(".info-nav-group").count(),3);
    assert.equal(await nav.locator(".info-nav-racing a").count(),4);
    assert.equal(await nav.locator('a[aria-current="page"]').count(),1);
    const active=path==="/info"?"/info/classes":path==="/info/videos"?"/info/photos":path;
    assert.equal(await nav.locator('a[aria-current="page"]').getAttribute("href"),active);
    if(path==="/info"){await visible(page.locator(".racing-class-grid .content-card").first());await nav.getByRole("link",{name:"Racing school"}).click();await visible(page.locator(".info-detail-heading h2"));assert.equal(await page.locator(".info-detail-heading h2").textContent(),"Racing school");assert.equal(await page.locator('.info-navigation a[aria-current="page"]').getAttribute("href"),"/info/school");}
   }
   if(path==="/info"||path==="/info/forms")assert.equal(await page.getByText("2019 schedule",{exact:false}).count(),0);
   if(path==="/contact"||path==="/info/directions"){await visible(page.locator("#directions"));assert.equal(await page.locator(".direction-city").count(),5);await page.locator(".direction-city summary").first().click();await checkWidth(page,width+" expanded directions");}
   if(path==="/info/classes")await visible(page.locator(".racing-class-grid .content-card").first());
   if(path==="/results"){
    await visible(page.locator(".public-standings"));
    if(width<=650){
     assert.equal(await page.locator(".public-standings .round-column").first().isVisible(),false);
     await page.getByRole("button",{name:"Show race-by-race scores"}).click();
     await visible(page.locator(".public-standings .round-column").first());
     await checkWidth(page,width+" expanded race scores");
    }
   }
   await checkWidth(page,width+" "+path);
  }
  await page.goto(base+"/admin",{waitUntil:"domcontentloaded"});
  await visible(page.locator(".admin-calendar"));
  await checkWidth(page,width+" admin schedule");
  assert.equal(await page.locator(".owner-admin .schedule-legend-item.points .event-swatch").evaluate(el=>globalThis.getComputedStyle(el).backgroundColor),"rgb(199, 43, 48)");
  await page.locator(".admin-day").first().click();
  await visible(page.locator("dialog.event-popup[open]"));
  await checkWidth(page,width+" event dialog");
  await page.getByRole("button",{name:"Close event editor"}).click();
  await page.getByRole("button",{name:"Results",exact:true}).click();
  await visible(page.getByLabel("Total entries"));
  await page.getByLabel("Total entries").fill("2");
  await visible(page.locator(".finish-row").first());
  await page.getByLabel("Driver finishing 1",{exact:true}).selectOption("entry-0");
  await page.getByLabel("Driver finishing 2",{exact:true}).selectOption("__add_driver__");
  await visible(page.locator(".finish-driver-popup[open]"));
  await checkWidth(page,width+" driver dialog");
  await page.locator(".finish-driver-popup").getByLabel("Driver name").fill("Mobile Test Driver");
  await page.locator(".finish-driver-popup").getByLabel("Kart number").fill("77");
  await page.locator(".finish-driver-popup").getByRole("button",{name:"Add driver",exact:true}).click();
  await page.locator(".finish-driver-popup").waitFor({state:"hidden"});
  assert.equal(await page.getByLabel("Driver finishing 1",{exact:true}).inputValue(),"entry-0");
  assert.equal(await page.getByLabel("Driver finishing 2",{exact:true}).inputValue(),"new-entry");
  await checkWidth(page,width+" finish positions");
  await page.getByRole("button",{name:"Review calculated points"}).click();
  await visible(page.locator(".owner-grid"));
  await checkWidth(page,width+" manual race");
  await page.getByRole("button",{name:"Full Season",exact:true}).click();
  await visible(page.locator(".owner-grid"));
  await checkWidth(page,width+" full season");
  await page.locator(".owner-filters").getByLabel("Season").selectOption(String(year-1));
  await visible(page.getByRole("heading",{name:"Historical results"}));
  await checkWidth(page,width+" historical results");
  await page.getByRole("button",{name:"Racing Classes",exact:true}).click();
  await visible(page.locator(".classes-grid"));
  await visible(page.locator(".classes-grid .class-row").first());
  await checkWidth(page,width+" racing classes");
  await page.locator(".classes-grid .class-row").first().getByRole("button",{name:"Edit",exact:true}).click();
  await visible(page.getByLabel("Minimum weight"));
  assert.equal(await page.getByLabel("Minimum weight").inputValue(),"365 lbs");
  await checkWidth(page,width+" class specifications editor");
  await page.getByRole("button",{name:"Scoring",exact:true}).click();
  await visible(page.locator(".finish-rule-grid"));
  await checkWidth(page,width+" scoring");
  console.log("Responsive smoke checks passed at "+width+"px");
  await page.close();
 }
}finally{
 await browser?.close();
 server.kill();
}
