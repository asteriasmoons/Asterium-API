import "dotenv/config";
import mongoose from "mongoose";
import models from "../dist/models/CorrespondenceEntry.js";
import { isDeepStrictEqual } from "node:util";
const { CorrespondenceEntry, correspondenceModel } = models;
try {
  await mongoose.connect(process.env.MONGODB_URI, {serverSelectionTimeoutMS: 15000});
  const entries = await CorrespondenceEntry.collection.find({}).toArray();
  for (const entry of entries) {
    const model = correspondenceModel(entry.type);
    await model.init();
    const key = {type: entry.type, normalizedName: entry.normalizedName};
    await model.collection.updateOne(key, {$setOnInsert: entry}, {upsert: true});
    const copied = await model.collection.findOne(key);
    if (!isDeepStrictEqual(copied, entry)) throw new Error("Migration conflict: " + entry.type + "/" + entry.normalizedName);
  }
  console.log("Verified legacy entries copied:", entries.length);
  console.log("Legacy collection retained for rollback.");
} finally {
  await mongoose.disconnect();
}
