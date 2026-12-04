import test from "node:test";
import assert from "node:assert/strict";
import { validateReadingInput, buildReadingPrompt, parseReading } from "../dist/services/divinationReadingService.js";
const input = {deck:"lenormand", intention:"Abundance", cards:["Magic","Fish","Key"]};
test("accepts ordered distinct card names without meanings", () => assert.deepEqual(validateReadingInput(input), input));
test("rejects duplicate cards", () => assert.throws(() => validateReadingInput({...input,cards:["Magic","Magic","Key"]})));
test("preserves expanded deck interpretation rules", () => assert.match(buildReadingPrompt(input), /classic 36/));
test("rejects changed card order", () => assert.throws(() => parseReading(JSON.stringify({title:"Reading",keywords:["Hope","Flow","Magic","Clarity"],cards:[{name:"Fish",meaning:"A"},{name:"Magic",meaning:"B"},{name:"Key",meaning:"C"}],connections:"D",message:"E",guidance:"F",questions:["G?","H?"]}),input)));
