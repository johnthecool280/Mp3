var CACHE='dun-v63';
var CORE=['./','./index.html','./three_intro.js','./manifest.json','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
self.addEventListener('install',function(event){
  event.waitUntil(caches.open(CACHE).then(function(cache){
    return Promise.all(CORE.map(function(url){return cache.add(url).catch(function(){return null;});}));
  }).then(function(){return self.skipWaiting();}));
});
self.addEventListener('activate',function(event){
  event.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(key){return key!==CACHE;}).map(function(key){return caches.delete(key);}));
  }).then(function(){return self.clients.claim();}));
});
self.addEventListener('fetch',function(event){
  var request=event.request;
  if(request.method!=='GET'||new URL(request.url).origin!==location.origin)return;
  var url=new URL(request.url);
  if(/Dun_Intro_Full_Scene\.glb$/i.test(url.pathname)){
    event.respondWith(caches.open(CACHE).then(function(cache){
      return cache.match(request).then(function(hit){
        if(hit)return hit;
        return fetch(request).then(function(response){
          if(response&&response.ok)cache.put(request,response.clone());
          return response;
        });
      });
    }));
    return;
  }
  event.respondWith(caches.match(request,{ignoreSearch:true}).then(function(hit){
    return hit||fetch(request).catch(function(){
      if(request.mode==='navigate')return caches.match('./index.html');
      throw new Error('Network unavailable');
    });
  }));
});