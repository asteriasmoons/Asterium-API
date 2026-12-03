import {isExcludedObservance} from "./filter";
export const categories = ["Pagan Holidays", "Spiritual Observances", "Rare Holidays", "Mythological Festivals", "Seasonal Events", "Cultural Observances", "Magical Celebrations", "Nature Observances"] as const;
export type Category = typeof categories[number];
export type Candidate = { title: string; date: string; evidence: string; sources: {title:string;url:string}[] };
type WikiHoliday = {text?:string;pages?:{title?:string;extract?:string;content_urls?:{desktop?:{page?:string}}}[]};
export async function discover(date: string): Promise<Candidate[]> {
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
