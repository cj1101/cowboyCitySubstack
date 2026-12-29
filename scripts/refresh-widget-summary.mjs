// Regenerate lib/dashboard/widget-summary.json — tiny static slice for dashboard widgets.
// Keeps home bundle free of the full 477-post feed / 119-building registry (free-tier latency).
import { readFileSync, writeFileSync } from "node:fs";
import { currentSY } from "./realm-time.mjs";
const read=(p)=>JSON.parse(readFileSync(p,"utf8"));
const world=read("lib/world/world-state.json"), feed=read("lib/instagram/feed-items.json"),
 news=read("lib/news/editions.json"), buildings=read("lib/world/buildings.json"),
 events=read("lib/timeline/master-events.json"), movement=read("lib/world/movement.json");
let headlines=null; try{headlines=read("lib/news/headlines.json");}catch{}
const ev=Array.isArray(events)?events:events.events||[];
const byDecade={}; for(const e of ev){const sy=e.syYear??e.sy_year??e.sy; if(typeof sy!=="number")continue; const d=Math.floor(sy/10)*10; byDecade[d]=(byDecade[d]||0)+1;}
const bByCity={},bByType={}; for(const b of buildings.buildings){bByCity[b.cityId]=(bByCity[b.cityId]||0)+1;bByType[b.type]=(bByType[b.type]||0)+1;}
const out={generatedAt:new Date().toISOString().slice(0,10),syNow:Math.floor(currentSY()),realmGdpRubarsKnown:world.realmGdpRubarsKnown,
 cities:world.cities.map(c=>({id:c.id,name:c.name,region:c.region,...c.simple})),
 chatter:world.chatter.slice(0,12),
 feedLatest:feed.slice(0,8).map(f=>({account:f.account,date:f.date,sy:f.sy,summary:f.summary,category:f.category,url:f.url})),
 feedCount:feed.length,
 newsLatest:news.editions?.[0]?{id:news.editions[0].id,title:news.editions[0].title,weekEnding:news.editions[0].weekEnding,sy:news.editions[0].sy}:null,
 headlines:headlines?{title:headlines.title,date:headlines.date,sy:headlines.sy,quiet:headlines.quiet,items:headlines.headlines.slice(0,8).map(h=>({headline:h.headline,account:h.account,date:h.date,sy:h.sy,url:h.url}))}:null,
 buildings:{total:buildings.buildings.length,byCity:bByCity,byType:bByType},
 timeline:{total:ev.length,byDecade:Object.entries(byDecade).map(([d,n])=>({decade:+d,events:n})).sort((a,b)=>a.decade-b.decade)},
 movement:{touristTripsModeled:movement.summary.touristTripsIntercityModeled,
  grossMigrantsModeled:movement.summary.grossMigrantsModeled,
  outCommutersModeled:movement.summary.outCommutersModeled,
  shadowSharePctModeled:+(100*movement.summary.shadowGdpModeledTotalRubars/movement.summary.gdpMeasuredTotalRubars).toFixed(1),
  crimeIndexRealmMeanModeled:movement.summary.crimeIndexRealmMeanModeled,
  corruptionIndexRealmMeanModeled:movement.summary.corruptionIndexRealmMeanModeled,
  topTouristCorridors:movement.corridors.filter(c=>c.visibility==="reported").slice(0,5)
    .map(c=>({label:`${c.cityA} \u2194 ${c.cityB}`,peopleFlow:c.combinedPeopleFlowModeled})),
  netMigration:movement.citySummaries.filter(c=>c.migration)
    .map(c=>({city:c.city,net:c.migration.netModeled})).sort((a,b)=>b.net-a.net)},
 standings:[...world.cities].filter(c=>c.simple.team).sort((a,b)=>(b.simple.titles||0)-(a.simple.titles||0)).map(c=>({city:c.name,team:c.simple.team,titles:c.simple.titles}))};
writeFileSync("lib/dashboard/widget-summary.json",JSON.stringify(out,null,1)+"\n");
console.log("widget-summary:",out.cities.length,"cities,",out.feedCount,"feed,",out.buildings.total,"buildings,",out.timeline.total,"events");
