import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import fs from 'node:fs';
const source = fs.readFileSync(new URL('../src/services/eventDiscovery/filter.ts', import.meta.url),'utf8');
const {isExcludedObservance} = await import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText).toString('base64'));
test('excludes mainstream religious observances',()=>{
 for(const title of ['Christmas Day','Feast of Saint Nicholas','Eid al-Fitr','Hanukkah','Diwali','Vesak','Guru Nanak Jayanti','Christian feast day']) assert.equal(isExcludedObservance({title}),true,title);
});
test('retains pagan and relevant secular observances',()=>{
 for(const title of ['Yule','Samhain','Saturnalia','World Tarot Day','International Yoga Day','World Meditation Day','Earth Day','Winter Solstice','Hecate’s Night']) assert.equal(isExcludedObservance({title}),false,title);
});
test('historical religious references do not exclude pagan holidays',()=>{
 assert.equal(isExcludedObservance({title:'Yule',evidence:'Later associated with Christmas'}),false);
});
test('excludes religious source titles',()=>{
 assert.equal(isExcludedObservance({title:'December 6 observance',sources:[{title:'Christian feast day'}]}),true);
});
test('excludes astronomical and astrological occurrences',()=>{
 for(const title of ['Full Moon','New Moon','Waxing Crescent Moon','First Quarter Moon','Third Quarter','Supermoon','Blue Moon','Mercury Retrograde','Venus enters Leo','Mars conjunct Jupiter','Lunar Eclipse','Solar Eclipse','Moon in Aries','Geminid Meteor Shower','Planetary Alignment','Full Moon in Gemini']) assert.equal(isExcludedObservance({title}),true,title);
});
test('preserves named observances and seasonal celebrations',()=>{
 for(const title of ['International Moon Day','World Tarot Day','Winter Solstice','Autumn Equinox','Samhain']) assert.equal(isExcludedObservance({title}),false,title);
});
