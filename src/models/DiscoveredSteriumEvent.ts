import mongoose from "mongoose";
const schema = new mongoose.Schema({
  key:{type:String,required:true,unique:true},
  eventID:{type:String,required:true,unique:true},
  title:{type:String,required:true},
  date:{type:String,required:true,index:true},
  status:{type:String,enum:["published","excluded"],required:true},
  sources:[{_id:false,title:String,url:String}],
  evidence:String,
  enrichment:mongoose.Schema.Types.Mixed
},{timestamps:true});
export default mongoose.model("DiscoveredSteriumEvent",schema);
