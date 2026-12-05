import test from "node:test";
import assert from "node:assert/strict";
import models from "../dist/models/CorrespondenceEntry.js";
import engine from "../dist/services/correspondenceEngineService.js";
test("all correspondence types have distinct category collections", () => {
  const names = engine.CORRESPONDENCE_TYPES.map(type => models.correspondenceModel(type).collection.name);
  assert.equal(new Set(names).size, 18);
  assert.equal(models.correspondenceModel("flower").collection.name, "flowers");
  assert.equal(models.correspondenceModel("essential_oil").collection.name, "essentialoils");
  assert.throws(() => models.correspondenceModel("invalid"));
});
