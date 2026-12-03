import "dotenv/config";
import mongoose from "mongoose";
import {createHash,randomUUID} from "node:crypto";
import Event from "../models/DiscoveredSteriumEvent";
import {discover} from "../services/eventDiscovery/discovery";
import {enrich} from "../services/eventDiscovery/enrichment";
async function main(){
  if(!process.env.MONGODB_URI) throw new Error("Missing MONGODB_URI");
  await mongoose.connect(process.env.MONGODB_URI);
  await Event.init();
  const now=new Date();
  const days=Math.max(1,Math.min(90,Number(process.env.EVENT_DISCOVERY_LOOKAHEAD_DAYS)||30));
  let failures=0,published=0;
  for(let i=0;i<days;i++){
    const date=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+i)).toISOString().slice(0,10);
    try{
      for(const candidate of await discover(date)){
        const key=createHash("sha256").update(candidate.title.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim()+"|"+date).digest("hex");
        try{
          if(await Event.exists({key})) continue;
          const enrichment=await enrich(candidate);
          await Event.updateOne({key},{$setOnInsert:{...candidate,key,eventID:randomUUID(),status:enrichment?"published":"excluded",enrichment}},{upsert:true});
          if(enrichment) published++;
        }catch(e){failures++;console.error("[event discovery] candidate failed",candidate.title,e instanceof Error?e.message:"unknown");}
      }
    }catch(e){failures++;console.error("[event discovery] date failed",date,e instanceof Error?e.message:"unknown");}
  }
  console.log({published,failures});
  if(failures) process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>mongoose.disconnect());
