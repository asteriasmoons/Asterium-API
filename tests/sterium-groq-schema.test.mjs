import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../src/services/groqAIClient.ts',import.meta.url),'utf8');
const {groqChatJson,groqChatText}=await import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText).toString('base64'));
test('weekly discovery sends strict schema instead of JSON object mode',async()=>{
 const old=globalThis.fetch, key=process.env.GROQ_API_KEY;
 process.env.GROQ_API_KEY='test';
 const schema={type:'object',properties:{events:{type:'array',items:{type:'string'}}},required:['events'],additionalProperties:false};
 globalThis.fetch=async(_,options)=>{
  const body=JSON.parse(options.body);
  if(body.response_format.type!=='json_schema') return new Response(JSON.stringify({error:{message:'Failed to validate JSON'}}),{status:400});
  assert.deepEqual(body.response_format.json_schema,{name:'weekly_events',strict:true,schema});
  return Response.json({choices:[{message:{content:'{"events":[]}'}}]});
 };
 try{assert.deepEqual(JSON.parse(await groqChatJson('JSON only','week',{stage:'sterium-week-discovery',temperature:0.1,maxTokens:4096,model:'openai/gpt-oss-20b',jsonSchema:{name:'weekly_events',schema}})),{events:[]});}
 finally{globalThis.fetch=old;if(key===undefined)delete process.env.GROQ_API_KEY;else process.env.GROQ_API_KEY=key;}
});

test('browser discovery retries a missing required tool call without disabling search',async()=>{
 const old=globalThis.fetch,key=process.env.GROQ_API_KEY;
 process.env.GROQ_API_KEY='test';
 let calls=0;
 globalThis.fetch=async(_,options)=>{
  const body=JSON.parse(options.body);
  assert.equal(body.tool_choice,'required');
  assert.deepEqual(body.tools,[{type:'browser_search'}]);
  if(++calls===1)return Response.json({error:{message:'Tool choice is required, but model did not call a tool'}},{status:400});
  return Response.json({choices:[{message:{content:'{"events":[]}'}}]});
 };
 try{
  assert.equal(await groqChatText('Search first','week',{stage:'sterium-week-discovery',temperature:0.2,maxTokens:8192,browserSearch:true,model:'openai/gpt-oss-20b'}),'{"events":[]}');
  assert.equal(calls,2);
 }finally{globalThis.fetch=old;if(key===undefined)delete process.env.GROQ_API_KEY;else process.env.GROQ_API_KEY=key;}
});
