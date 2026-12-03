import "dotenv/config";
import mongoose from "mongoose";
import {createHash,randomUUID} from "node:crypto";
import Event from "../models/DiscoveredSteriumEvent";
import {discoverWeek,retrieveSources,Candidate} from "../services/eventDiscovery/discovery";
import {enrich} from "../services/eventDiscovery/enrichment";
const sleep = (ms:number) => new Promise<void>(resolve=>setTimeout(resolve,ms));
async function main(){
  if(!process.env.MONGODB_URI) throw new Error("Missing MONGODB_URI");
  await mongoose.connect(process.env.MONGODB_URI);
  await Event.init();
  const now=new Date();
  const days=Math.max(1,Math.min(7,Number(process.env.EVENT_DISCOVERY_LOOKAHEAD_DAYS)||7));
  const pauseMs = Math.max(15000, Number(process.env.EVENT_DISCOVERY_PAUSE_MS) || 30000);
  const deadline = Date.now() + 2 * 60 * 60 * 1000;
  let failures=0,published=0;
  let nextRequestAt=0;
  const dates=Array.from({length:days},(_,i)=>new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+i)).toISOString().slice(0,10));
  const proposals=await discoverWeek(dates);
  const cache=new Map<string,Promise<Candidate[]>>();
  nextRequestAt=Date.now()+pauseMs;
  console.log("[event discovery] weekly proposals",proposals.length);
  for(const proposal of proposals){
    const date=proposal.date;
    try{
        const candidate=await retrieveSources(proposal,cache);
        if(!candidate){console.log("[event discovery] unverified date",proposal.title,date);continue;}
        const key=createHash("sha256").update(candidate.title.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim()+"|"+date).digest("hex");
        try{
          if(await Event.exists({key})) continue;
          if(Date.now() >= deadline){console.log("[event discovery] time budget reached",{published,failures});return;}
          await sleep(Math.max(0,nextRequestAt-Date.now()));
          let enrichment;
          try {
            enrichment=await enrich(candidate);
          } catch(error) {
            if(error instanceof Error && /HTTP 429/.test(error.message)){
              console.warn("[event discovery] Groq rate limit reached; ending run safely",{published,failures});
              return;
            }
            throw error;
          } finally {
            nextRequestAt=Date.now()+pauseMs;
          }
          await Event.updateOne({key},{$setOnInsert:{...candidate,key,eventID:randomUUID(),status:enrichment?"published":"excluded",enrichment}},{upsert:true});
          if(enrichment) published++;
        }catch(e){failures++;console.error("[event discovery] candidate failed",candidate.title,e instanceof Error?e.message:"unknown");}
    }catch(e){failures++;console.error("[event discovery] date failed",date,e instanceof Error?e.message:"unknown");}
  }
  console.log({published,failures});
  if(failures) process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>mongoose.disconnect());
