import {isExcludedObservance} from "../services/eventDiscovery/filter";
import {Router} from "express";
import Event from "../models/DiscoveredSteriumEvent";
const router=Router();
router.get("/",async(req,res)=>{
  const today=new Date().toISOString().slice(0,10);
  const from=typeof req.query.from==="string"?req.query.from:today;
  const to=typeof req.query.to==="string"?req.query.to:new Date(Date.now()+90*86400000).toISOString().slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to)||!Number.isFinite(Date.parse(from))||!Number.isFinite(Date.parse(to))||from>to||Date.parse(to)-Date.parse(from)>366*86400000) return res.status(400).json({error:"Invalid date range"});
  try{
    const events=await Event.find({status:"published",date:{$gte:from,$lte:to}}).sort({date:1,title:1}).select("eventID title date sources enrichment -_id").lean();
    res.set("Cache-Control","public, max-age=300").json({events:events.filter(event=>!isExcludedObservance({title:event.title,sources:event.sources.filter(source=>typeof source.title==="string").map(source=>({title:source.title!}))}))});
  }catch{res.status(503).json({error:"Discovered events unavailable"});}
});
export default router;
