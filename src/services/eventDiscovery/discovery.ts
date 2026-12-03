import {groqChatJson} from "../groqAIClient";
import {isExcludedObservance} from "./filter";
export const categories = ["Pagan Holidays", "Spiritual Observances", "Rare Holidays", "Mythological Festivals", "Seasonal Events", "Cultural Observances", "Magical Celebrations", "Nature Observances"] as const;
export type Category = typeof categories[number];
export type Candidate = { title: string; date: string; evidence: string; sources: {title:string;url:string}[] };
type WikiHoliday = {text?:string;pages?:{title?:string;extract?:string;content_urls?:{desktop?:{page?:string}}}[]};
async function sourceHolidays(date: string): Promise<Candidate[]> {
  const [,month,day] = date.split("-");
  const response = await fetch("https://en.wikipedia.org/api/rest_v1/feed/onthisday/holidays/"+month+"/"+day, {
    headers: {"User-Agent":"SteriumEventDiscovery/1.0 (https://asterium.im)","Accept":"application/json"},
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error("Holiday source HTTP "+response.status);
  const data = await response.json() as {holidays?:WikiHoliday[]};
  if (!Array.isArray(data.holidays)) throw new Error("Invalid holiday source");
  return data.holidays.flatMap(h => {
    const title = h.text?.trim();
    if (!title) return [];
    const pages = (h.pages ?? []).filter(p => p.content_urls?.desktop?.page?.startsWith("https://en.wikipedia.org/"));
    const sources = pages.map(p => ({title:p.title ?? title,url:p.content_urls!.desktop!.page!}));
    if (!sources.length || isExcludedObservance({title,sources})) return [];
    return [{title,date,evidence:[title,...pages.map(p=>p.extract ?? "")].join("\n").slice(0,6000),sources}];
  });
}

type Proposal = {title:string;date:string};
export async function discoverWeek(dates:string[]):Promise<Proposal[]> {
  const raw=await groqChatJson(
    "Find real, date-specific observances for a pagan and magical practice calendar across ALL supplied dates in one response. Include only pagan, witchcraft, mythological, relevant secular rare holidays, nature and seasonal celebrations. Exclude mainstream religious holidays and all astrology, moon phases, eclipses and planetary events. Do not invent events or dates. Omit uncertain dates. Return JSON only.",
    JSON.stringify({dates,categories,output:{events:[{title:"actual observance name",date:"YYYY-MM-DD"}]}}),
    {stage:"sterium-week-discovery",temperature:0.1,maxTokens:1800,model:process.env.EVENT_DISCOVERY_AI_MODEL || "openai/gpt-oss-20b"}
  );
  const parsed=JSON.parse(raw) as {events?:Proposal[]};
  if(!Array.isArray(parsed.events)) throw new Error("Invalid weekly discovery response");
  const seen=new Set<string>();
  return parsed.events.filter(p=>{
    if(!p || typeof p.title!=="string" || !p.title.trim() || !dates.includes(p.date) || isExcludedObservance(p)) return false;
    const key=p.date+"|"+p.title.trim().toLowerCase();
    if(seen.has(key)) return false;
    seen.add(key); return true;
  });
}
const normalize=(s:string)=>s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
export async function retrieveSources(proposal:Proposal,cache:Map<string,Promise<Candidate[]>>):Promise<Candidate|null>{
  if(!cache.has(proposal.date)) cache.set(proposal.date,sourceHolidays(proposal.date));
  const candidates=await cache.get(proposal.date)!;
  const title=normalize(proposal.title);
  const match=candidates.find(c=>normalize(c.title)===title || c.sources.some(s=>normalize(s.title)===title));
  return match ? {...match,title:proposal.title} : null;
}
