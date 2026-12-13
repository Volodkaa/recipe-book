import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterRecipes, validateRecipe, debounce } from '../js/logic.js';
import { normalizeRecipe, safeImage, fetchRecipes, API_URL, fallbackRecipes } from '../js/api.js';
import { readLibrary, writeLibrary, STORAGE_KEY } from '../js/storage.js';

const sample = [
 {name:'Chicken Salad',ingredients:['Chicken','Lettuce'],meal:['Lunch'],time:20},
 {name:'Chicken Soup',ingredients:['Carrot','Chicken'],meal:['Dinner'],time:45},
 {name:'Chicken Pasta',ingredients:['Pasta','Chicken'],meal:['Dinner'],time:30},
 {name:'Oatmeal',ingredients:['Oats'],meal:['Breakfast'],time:15},
];
const valid = {name:' Овсянка ',time:'15',servings:'2',meal:'Breakfast',ingredients:' Овсянка\n\n Молоко ',instructions:'Смешать.\nВарить.'};
test('Search is case-insensitive, includes ingredients',()=>{assert.equal(filterRecipes(sample,{query:'CHICKEN'}).length,3);assert.equal(filterRecipes(sample,{query:'carrot'})[0].name,'Chicken Soup');});
test('Combined filters and time sort in both directions',()=>{const f={query:'chicken',meal:'Dinner',duration:'60'};assert.deepEqual(filterRecipes(sample,{...f,sort:'time-asc'}).map(x=>x.time),[30,45]);assert.deepEqual(filterRecipes(sample,{...f,sort:'time-desc'}).map(x=>x.time),[45,30]);assert.deepEqual(sample.map(x=>x.time),[20,45,30,15]);});
test('No results',()=>assert.equal(filterRecipes(sample,{query:'zzz'}).length,0));
test('Valid form trims text and splits lines',()=>{const {errors,recipe}=validateRecipe(valid);assert.deepEqual(errors,{});assert.equal(recipe.name,'Овсянка');assert.deepEqual(recipe.ingredients,['Овсянка','Молоко']);assert.equal(recipe.time,15);});
test('Empty form rejected',()=>{const {errors}=validateRecipe({...valid,name:' ',time:'',servings:'',ingredients:'  ',instructions:'\n'});assert.equal(Object.keys(errors).length,5);});
test('Length, integer and upper-bound validation',()=>{const {errors}=validateRecipe({...valid,name:'а'.repeat(81),time:'721',servings:'2.5',ingredients:'x'.repeat(201),instructions:'x'.repeat(501)});assert.equal(Object.keys(errors).length,5);});
test('Special characters stay plain text in model',()=>{assert.equal(validateRecipe({...valid,name:'<b>Тест</b>'}).recipe.name,'<b>Тест</b>');});
test('API normalization',()=>{const r=normalizeRecipe({id:1,name:'Pizza',prepTimeMinutes:20,cookTimeMinutes:15,mealType:['Dinner'],image:'https://cdn.dummyjson.com/recipe-images/1.webp'});assert.equal(r.id,'api-1');assert.equal(r.time,35);assert.equal(r.image,'https://cdn.dummyjson.com/recipe-images/1.webp');assert.equal(normalizeRecipe({id:2}),null);});
test('Untrusted image protocols and hosts rejected',()=>{for(const u of ['javascript:alert(1)','http://cdn.dummyjson.com/a','https://other.example/a']) assert.equal(safeImage(u),'');});
test('HTTP success and JSON schema using mocked fetch',async()=>{const before=globalThis.fetch;try{globalThis.fetch=async (url)=>{assert.equal(url,API_URL);return new Response(JSON.stringify({recipes:[{id:1,name:'Pizza'}]}));};assert.equal((await fetchRecipes()).length,1);}finally{globalThis.fetch=before;}});
test('HTTP 503 and malformed JSON schema rejected',async()=>{const before=globalThis.fetch;try{globalThis.fetch=async()=>new Response('{}',{status:503});await assert.rejects(fetchRecipes(),/HTTP 503/);globalThis.fetch=async()=>new Response('{"wrong":true}');await assert.rejects(fetchRecipes(),/Некорректный/);}finally{globalThis.fetch=before;}});
test('Storage round trip and corrupted data using in-memory storage',()=>{const store=new Map();const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');try{Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}});const r={...validateRecipe(valid).recipe,id:'own-1'};assert.equal(writeLibrary([r],[r]),true);assert.equal(readLibrary().own[0].name,'Овсянка');assert.equal(readLibrary().favorites.length,1);store.set(STORAGE_KEY,'{wrong');assert.ok(readLibrary().warning);}finally{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;}});
test('Debounce groups rapid events',async()=>{let calls=0;const run=debounce(()=>calls++,20);run();run();run();await new Promise(r=>setTimeout(r,60));assert.equal(calls,1);});

test('Russian descriptions and external metadata',()=>{const r=normalizeRecipe({id:4,name:'Chicken Alfredo Pasta',prepTimeMinutes:15,cookTimeMinutes:25,servings:3,mealType:['Dinner'],rating:4.8});assert.match(r.name,/курицей/);assert.ok(r.ingredients.includes('Куриная грудка'));assert.equal(r.time,40);assert.equal(r.servings,3);assert.equal(r.rating,4.8);});
test('Explicit fallback has ten localized recipes',()=>{const rows=fallbackRecipes();assert.equal(rows.length,10);assert.ok(rows.every(r=>/[А-Яа-яЁё]/.test(r.name)&&r.instructions.length&&r.time>0));assert.equal(normalizeRecipe({id:999,name:'Unknown'}),null);});
