'use strict';
importScripts('assets.js');
const CACHE='land-extractor-v22-quick-1';const urls=new Set(ASSETS.map(x=>new URL(x,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll([...urls]);await self.skipWaiting();})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('land-extractor-')&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;const url=e.request.mode==='navigate'?new URL('./index.html',self.registration.scope).href:e.request.url;if(urls.has(url))e.respondWith((async()=>{const c=await caches.open(CACHE);return await c.match(url)||new Response('Offline resource missing',{status:503});})());});
