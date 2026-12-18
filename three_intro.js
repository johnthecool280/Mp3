(function(){
  var root=document.getElementById('vinylIntro'); if(!root) return;
  var canvas=document.createElement('canvas'); canvas.id='vi3dCanvas'; canvas.setAttribute('aria-hidden','true'); root.appendChild(canvas);
  var style=document.createElement('style'); style.textContent='#vi3dCanvas{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:2}#vinylIntro.vi-3d-ready .vi-room{opacity:0!important}#vinylIntro.vi-3d-ready #vi3dCanvas{opacity:1}#vi3dCanvas{opacity:0;transition:opacity .45s ease}'; document.head.appendChild(style);
  var started=false,active=false,raf=0,scene,camera,renderer,rig,sleeve,disc,hand,fade, dust, dustGeo, dustMat, coverMat;
  function loadThree(cb){
    if(window.THREE){cb();return;}
    var urls=[
      'https://cdn.jsdelivr.net/npm/three@0.159.0/build/three.min.js',
      'https://unpkg.com/three@0.159.0/build/three.min.js'
    ];
    function tryNext(){
      if(!urls.length){console.error('[DUN intro] Could not load the compatible Three.js build; keeping the CSS intro fallback.');return;}
      var s=document.createElement('script');s.src=urls.shift();s.onload=cb;s.onerror=function(){s.remove();tryNext();};document.head.appendChild(s);
    }
    tryNext();
  }
  function mat(color,roughness,metalness){return new THREE.MeshStandardMaterial({color:color,roughness:roughness==null?.75:roughness,metalness:metalness||0});}
  function box(parent,w,h,d,m,x,y,z){var o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);parent.add(o);return o;}
  function cylinder(parent,r1,r2,h,m,x,y,z,seg){var o=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,seg||48),m);o.position.set(x,y,z);parent.add(o);return o;}
  function init(){
    if(started||!window.THREE)return; started=true;
    try{
      scene=new THREE.Scene(); scene.background=new THREE.Color(0x100b08); scene.fog=new THREE.FogExp2(0x17100c,.045);
      camera=new THREE.PerspectiveCamera(43,1,.1,80); camera.position.set(0,2.2,10.5); camera.lookAt(0,1.8,0);
      renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true,alpha:false,powerPreference:'low-power'}); renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5)); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap; renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.15;
      var ambient=new THREE.HemisphereLight(0xc6d4e8,0x24130b,1.25);scene.add(ambient);
      var key=new THREE.SpotLight(0xffc17d,115,22,Math.PI/4,.55,1.5);key.position.set(4.5,7,5);key.castShadow=true;key.shadow.mapSize.set(1024,1024);scene.add(key);scene.add(key.target);
      var rim=new THREE.PointLight(0xff9b52,42,12);rim.position.set(-4,3,1);scene.add(rim);
      var wall=box(scene,14,8,.35,mat(0x38271c),0,3,-2.4); wall.receiveShadow=true;
      // Fine wall battens and framed art establish a real room.
      for(var i=0;i<18;i++){box(scene,.025,7.6,.04,mat(0x241811),-6.5+i*.76,3,-2.18);}
      var frame=box(scene,3.2,2.1,.12,mat(0x160e09),-3.4,4.25,-2.12);box(scene,2.9,1.8,.035,mat(0x705039),-3.4,4.25,-2.03);
      // Tall record cabinet, side panels, and thick shelves.
      var wood=mat(0x593820,.48),edge=mat(0x93623b,.42),dark=mat(0x21140d,.68);
      box(scene,10,.28,2.1,wood,0,1.1,-.45);box(scene,10,.22,2.1,edge,0,3.45,-.45);box(scene,10,.2,2.1,wood,0,5.75,-.45);
      box(scene,.24,4.8,2.1,dark,-4.88,3.4,-.45);box(scene,.24,4.8,2.1,dark,4.88,3.4,-.45);
      for(var j=0;j<4;j++){var y=1.45+j*.0;}
      // Books with individually varied spines, bevels and slight lean.
      var bookCols=[0x33404a,0x7b3c2c,0x9b8054,0x28352d,0x514039,0x8c6946,0x34303c];
      for(i=0;i<26;i++){var h=1.05+(i%5)*.16,w=.19+(i%3)*.045;var b=box(scene,w,h,.48,mat(bookCols[i%bookCols.length],.82),-4.35+i*.32,1.25+h/2,-.72);b.rotation.z=((i%4)-1.5)*.035;box(scene,w*.72,.025,.012,edge,b.position.x,b.position.y+h*.27,-.46);}
      // Sleeves in upper and lower rows.
      for(i=0;i<16;i++){var sw=.43,sh=.72;var sm=mat([0x28252a,0x47302a,0x343b40,0x5a4232][i%4],.9);var p=box(scene,sw,sh,.09,sm,-4.15+i*.54,2.0,-.82);p.rotation.y=(i%3-1)*.035;box(scene,.025,sh*.72,.012,edge,p.position.x-sw*.36,p.position.y,-.765);}
      for(i=0;i<14;i++){var q=box(scene,.4,.66,.08,mat([0x1c2428,0x4b2c24,0x6d5035][i%3]),-3.6+i*.53,4.12,-.84);q.rotation.y=(i%2?-.04:.04);}
      // Selected sleeve is a real 3D object with cover texture.
      var sleeveGroup=new THREE.Group();scene.add(sleeveGroup);sleeveGroup.position.set(0,2.45,-.15);sleeveGroup.rotation.y=-.14;
      var sleeveBody=new THREE.Mesh(new THREE.BoxGeometry(1.75,2.35,.13),mat(0x16120f,.86));sleeveBody.castShadow=true;sleeveGroup.add(sleeveBody);
      var coverPlane=new THREE.Mesh(new THREE.PlaneGeometry(1.62,2.22),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.78}));coverPlane.position.z=.075;sleeveGroup.add(coverPlane);
      var img=document.getElementById('viCover');function setCover(){if(img&&img.src){var tx=new THREE.TextureLoader().load(img.src,function(t){t.colorSpace=THREE.SRGBColorSpace;coverPlane.material.map=t;coverPlane.material.needsUpdate=true;});}} setCover();
      // Grooved vinyl disc with a real cylindrical edge, label and spindle.
      var discGroup=new THREE.Group();scene.add(discGroup);discGroup.position.set(.05,2.4,.3);discGroup.rotation.set(.08,-.18,.05);
      var vinylMat=new THREE.MeshStandardMaterial({color:0x08090a,roughness:.25,metalness:.28});var disk=new THREE.Mesh(new THREE.CylinderGeometry(1.03,1.03,.075,96),vinylMat);disk.rotation.x=Math.PI/2;disk.castShadow=true;discGroup.add(disk);
      var grooveMat=new THREE.MeshStandardMaterial({color:0x252729,roughness:.3,metalness:.4});
      for(i=0;i<22;i++){var tor=new THREE.Mesh(new THREE.TorusGeometry(.34+i*.029,.004,5,100),grooveMat);tor.position.z=.043;discGroup.add(tor);}
      var label=new THREE.Mesh(new THREE.CircleGeometry(.22,48),mat(0xc38b4d,.6));label.position.z=.05;discGroup.add(label);var spindle=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.02,16),mat(0xd9d2c5,.25,.6));spindle.rotation.x=Math.PI/2;spindle.position.z=.065;discGroup.add(spindle);
      // Stylized articulated hand: palm, wrist, four fingers and thumb.
      hand=new THREE.Group();scene.add(hand);hand.position.set(3.5,.75,1.1);hand.rotation.z=-.3;
      var skin=mat(0xb87955,.72),skinLight=mat(0xd59a72,.68);var palm=new THREE.Mesh(new THREE.BoxGeometry(.85,.34,.24),skin);palm.castShadow=true;hand.add(palm);
      for(i=0;i<4;i++){var f=new THREE.Mesh(new THREE.CylinderGeometry(.085,.085,.42,12),skinLight);f.rotation.z=-.1+i*.07;f.position.set(-.22+i*.16,.27,0);hand.add(f);}
      var thumb=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,.32,12),skin);thumb.rotation.z=-.95;thumb.position.set(-.48,.02,.03);hand.add(thumb);
      var floor=box(scene,14,.18,12,mat(0x21150e),0,-.05,1);floor.receiveShadow=true;
      // Dust motes catch the warm beam.
      var count=180,positions=new Float32Array(count*3);for(i=0;i<count;i++){positions[i*3]=(Math.random()-.5)*9;positions[i*3+1]=Math.random()*6;positions[i*3+2]=(Math.random()-.5)*4;}
      dustGeo=new THREE.BufferGeometry();dustGeo.setAttribute('position',new THREE.BufferAttribute(positions,3));dustMat=new THREE.PointsMaterial({color:0xffd6a0,size:.025,transparent:true,opacity:.65});dust=new THREE.Points(dustGeo,dustMat);scene.add(dust);
      fade=document.createElement('div');fade.style.cssText='position:absolute;inset:0;z-index:4;pointer-events:none;background:#050505;opacity:0;transition:opacity .55s ease';root.appendChild(fade);
      sleeve=sleeveGroup;disc=discGroup;rig={key:key};resize();window.addEventListener('resize',resize,{passive:true});
      var observer=new MutationObserver(function(){if(root.classList.contains('vi-run'))start();else stop();});observer.observe(root,{attributes:true,attributeFilter:['class']});
      if(root.classList.contains('vi-run'))start();
      root.classList.add('vi-3d-ready');
    }catch(e){console.warn('DUN 3D intro fallback:',e);}
  }
  function resize(){if(!renderer)return;var w=root.clientWidth||innerWidth,h=root.clientHeight||innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  var startAt=0;
  function start(){if(!renderer)return;active=true;startAt=performance.now();fade.style.opacity='0';if(raf)cancelAnimationFrame(raf);loop();}
  function stop(){active=false;if(raf)cancelAnimationFrame(raf);raf=0;}
  function smooth(a,b,t){t=Math.max(0,Math.min(1,(t-a)/(b-a)));return t*t*(3-2*t);}
  function loop(){if(!active)return;var t=(performance.now()-startAt)/6100;var s=smooth(0,.5,t),reach=smooth(.22,.53,t),pull=smooth(.48,.72,t),out=smooth(.68,.91,t);
    camera.position.set(.12*Math.sin(t*4),2.2+.08*Math.sin(t*3),10.5-2.5*s);camera.lookAt(0,2.05-.18*s,-.1);
    sleeve.position.set(0,2.45+pull*.22,-.15+pull*.3);sleeve.rotation.y=-.14+pull*.45;sleeve.scale.setScalar(1+pull*.08);
    hand.position.set(3.5-reach*2.7+pull*.15,.75+reach*1.35-pull*.25,1.1+reach*.15);hand.rotation.z=-.3-reach*.15;
    disc.position.set(.05+out*.25,2.4-out*.2,.3+out*.7);disc.rotation.z=t*1.8;disc.rotation.y=-.18+out*.22;
    dust.rotation.y=t*.08;var pos=dustGeo.attributes.position;for(var i=1;i<pos.count;i++){var y=pos.getY(i)+.002;if(y>6)y=0;pos.setY(i,y);}pos.needsUpdate=true;
    fade.style.opacity=String(smooth(.84,1,t)*.98);
    renderer.render(scene,camera);if(t<1.05)raf=requestAnimationFrame(loop);else stop();
  }
  loadThree(init);
})();
