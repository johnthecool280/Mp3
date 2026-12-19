(function(){
  'use strict';
  window.__DUN_3D_INTRO_STATUS='loading';
  window.__DUN_3D_INTRO_FORCE_CSS=false;
  function reportStatus(status,error){
    window.__DUN_3D_INTRO_STATUS=status;
    try{window.dispatchEvent(new CustomEvent('dun3dintrostatus',{detail:{status:status,message:error?String(error):''}}));}catch(e){}
  }
  var root=document.getElementById('vinylIntro');
  if(!root){reportStatus('failed','Intro container was not found');return;}

  var canvas=document.createElement('canvas');
  canvas.id='vi3dCanvas';
  canvas.setAttribute('aria-hidden','true');
  root.appendChild(canvas);

  var style=document.createElement('style');
  style.textContent=[
    '#vi3dCanvas{position:absolute;inset:0;width:100%;height:100%;display:block;z-index:2;opacity:0;transition:opacity .55s ease}',
    '#vinylIntro.vi-3d-ready .vi-room{opacity:0!important}',
    '#vinylIntro.vi-3d-ready #vi3dCanvas{opacity:1}',
    '#vinylIntro.vi-3d-ready .vi-fade{z-index:8}'
  ].join('');
  document.head.appendChild(style);

  var THREE=null,GLTFLoader=null,renderer=null,scene=null,camera=null;
  var modelRoot=null,handPivot=null,sleevePivot=null,discPivot=null,dust=null;
  var active=false,raf=0,startAt=0,loaded=false,loadFailed=false;
  var baseHand=null,baseSleeve=null,baseDisc=null,baseCameraZ=9.4;

  function importModules(){
    return Promise.all([
      import('https://esm.sh/three@0.159.0'),
      import('https://esm.sh/three@0.159.0/examples/jsm/loaders/GLTFLoader.js')
    ]).then(function(mods){
      THREE=mods[0];
      GLTFLoader=mods[1].GLTFLoader;
      init();
    }).catch(function(err){
      loadFailed=true;
      console.warn('[DUN intro] 3D modules unavailable; using the built-in CSS intro.',err);
      reportStatus('failed',err);
    });
  }

  function findObjects(root3d,matcher){
    var found=[];
    root3d.traverse(function(o){if(o.isMesh&&matcher(o.name))found.push(o);});
    return found;
  }

  function pivotFor(objects,parent){
    if(!objects.length)return null;
    parent.updateMatrixWorld(true);
    var bounds=new THREE.Box3();
    objects.forEach(function(o){bounds.expandByObject(o);});
    var center=bounds.getCenter(new THREE.Vector3());
    var pivot=new THREE.Group();
    pivot.position.copy(center);
    parent.add(pivot);
    objects.forEach(function(o){pivot.attach(o);});
    return pivot;
  }

  function setCover(model){
    var img=document.getElementById('viCover');
    if(!img||!img.src)return;
    new THREE.TextureLoader().load(img.src,function(texture){
      texture.colorSpace=THREE.SRGBColorSpace;
      texture.flipY=false;
      texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      model.traverse(function(o){
        if(!o.isMesh||!/(Outer_jacket_front|Vinyl_sleeve_display_17)/i.test(o.name))return;
        var materials=Array.isArray(o.material)?o.material:[o.material];
        materials.forEach(function(m){
          if(!m)return;
          m.map=texture;
          m.color.set(0xffffff);
          m.needsUpdate=true;
        });
      });
    },undefined,function(err){console.warn('[DUN intro] Album cover texture could not be loaded.',err);});
  }

  function init(){
    if(!THREE||!GLTFLoader)return;
    try{
      scene=new THREE.Scene();
      scene.background=new THREE.Color(0x090706);
      scene.fog=new THREE.FogExp2(0x21160f,.025);

      camera=new THREE.PerspectiveCamera(43,1,.1,70);
      camera.position.set(0,2.45,10.1);
      camera.lookAt(0,2.05,-.1);

      renderer=new THREE.WebGLRenderer({
        canvas:canvas,antialias:true,alpha:false,
        powerPreference:'low-power',stencil:false
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
      renderer.outputColorSpace=THREE.SRGBColorSpace;
      renderer.toneMapping=THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure=1.12;
      renderer.shadowMap.enabled=true;
      renderer.shadowMap.type=THREE.PCFSoftShadowMap;

      scene.add(new THREE.HemisphereLight(0xd5d8e1,0x2a170d,1.55));
      var warm=new THREE.DirectionalLight(0xffc58a,2.4);
      warm.position.set(-3.5,6.5,4.5);
      scene.add(warm);
      var fill=new THREE.PointLight(0xff9b55,34,13);
      fill.position.set(3.8,3.1,1.5);
      scene.add(fill);
      var windowLight=new THREE.PointLight(0xb4c8e5,16,12);
      windowLight.position.set(-3,3.8,-1.2);
      scene.add(windowLight);

      var fade=document.createElement('div');
      fade.id='vi3dFade';
      fade.style.cssText='position:absolute;inset:0;z-index:7;pointer-events:none;background:#030303;opacity:0;transition:opacity .45s linear';
      root.appendChild(fade);

      var loader=new GLTFLoader();
      var modelUrl=new URL('./Dun_Intro_Full_Scene.glb',document.baseURI).href;
      loader.load(modelUrl,function(gltf){
        modelRoot=gltf.scene;
        // The supplied room is authored Z-up; rotate it into Three.js Y-up.
        modelRoot.rotation.x=-Math.PI/2;
        scene.add(modelRoot);
        modelRoot.updateMatrixWorld(true);

        modelRoot.traverse(function(o){
          if(o.isMesh){
            o.castShadow=true;
            o.receiveShadow=true;
            if(o.material){
              var mats=Array.isArray(o.material)?o.material:[o.material];
              mats.forEach(function(m){
                if(m){m.side=THREE.DoubleSide;if(m.roughness===undefined)m.roughness=.78;}
              });
            }
          }
        });

        // Build animation pivots around the actual hand and sleeve meshes in the GLB.
        var handObjects=findObjects(modelRoot,function(n){
          return /^(Palm_0|Wrist_1|Sleeve_cuff_16|Thumb_|Finger_)/i.test(n);
        });
        var sleeveObjects=findObjects(modelRoot,function(n){
          return /^(Inner_paper_sleeve|Bottom_edge|Right_edge|Spine_strip|Outer_jacket_back|Outer_jacket_front)$/i.test(n);
        });
        var discObjects=findObjects(modelRoot,function(n){
          return /^(Vinyl_disc|Center_label|Center_label_back|Label_rim|Spindle_hole)$/i.test(n);
        });

        handPivot=pivotFor(handObjects,scene);
        sleevePivot=pivotFor(sleeveObjects,scene);
        discPivot=pivotFor(discObjects,scene);
        if(handPivot)baseHand=handPivot.position.clone();
        if(sleevePivot)baseSleeve=sleevePivot.position.clone();
        if(discPivot)baseDisc=discPivot.position.clone();

        setCover(modelRoot);
        makeDust();
        resize();
        window.addEventListener('resize',resize,{passive:true});
        loaded=true;
        reportStatus('ready');
        // The intro controller waits for this signal before starting the sequence.
        if(root.classList.contains('vi-run')&&!window.__DUN_3D_INTRO_FORCE_CSS)start();
      },undefined,function(err){
        loadFailed=true;
        console.warn('[DUN intro] Could not load Dun_Intro_Full_Scene.glb; using CSS fallback.',err);
        reportStatus('failed',err);
      });
    }catch(err){
      loadFailed=true;
      console.warn('[DUN intro] 3D setup failed; using CSS fallback.',err);
      reportStatus('failed',err);
    }
  }

  function makeDust(){
    var count=130,positions=new Float32Array(count*3);
    for(var i=0;i<count;i++){
      positions[i*3]=(Math.random()-.5)*7.1;
      positions[i*3+1]=Math.random()*4.6;
      positions[i*3+2]=(Math.random()-.5)*4.2;
    }
    var geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
    dust=new THREE.Points(geo,new THREE.PointsMaterial({
      color:0xffd8a8,size:.018,transparent:true,opacity:.5,
      depthWrite:false
    }));
    scene.add(dust);
  }

  function resize(){
    if(!renderer||!camera)return;
    var w=root.clientWidth||window.innerWidth;
    var h=root.clientHeight||window.innerHeight;
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
  }

  function smooth(a,b,t){
    t=Math.max(0,Math.min(1,(t-a)/(b-a)));
    return t*t*(3-2*t);
  }

  function start(){
    if(!loaded||!renderer||window.__DUN_3D_INTRO_FORCE_CSS||active)return;
    root.classList.add('vi-3d-ready');
    active=true;
    startAt=performance.now();
    if(raf)cancelAnimationFrame(raf);
    if(handPivot&&baseHand)handPivot.position.copy(baseHand);
    if(sleevePivot&&baseSleeve)sleevePivot.position.copy(baseSleeve);
    if(discPivot&&baseDisc)discPivot.position.copy(baseDisc);
    loop();
  }

  function stop(){
    active=false;
    if(raf)cancelAnimationFrame(raf);
    raf=0;
  }

  function loop(){
    if(!active)return;
    var t=Math.min(1,(performance.now()-startAt)/6100);
    var approach=smooth(0,.58,t);
    var reach=smooth(.24,.56,t);
    var pull=smooth(.52,.76,t);
    var recordOut=smooth(.7,.91,t);

    camera.position.set(
      .08*Math.sin(t*5),
      2.38+.055*Math.sin(t*3),
      10.1-2.25*approach
    );
    camera.lookAt(.08*approach,2.02-.12*approach,-.12);

    if(handPivot&&baseHand){
      handPivot.position.set(
        baseHand.x+reach*1.55,
        baseHand.y+reach*.13-pull*.08,
        baseHand.z-reach*.78-pull*.18
      );
      handPivot.rotation.y=-reach*.2;
    }
    if(sleevePivot&&baseSleeve){
      sleevePivot.position.set(
        baseSleeve.x-pull*.78,
        baseSleeve.y+pull*.2,
        baseSleeve.z+pull*.8
      );
      sleevePivot.rotation.y=pull*.48;
      sleevePivot.rotation.x=pull*.12;
    }
    if(discPivot&&baseDisc){
      discPivot.position.set(
        baseDisc.x+recordOut*.28,
        baseDisc.y+recordOut*.12,
        baseDisc.z+recordOut*.62
      );
      discPivot.rotation.z=recordOut*.12;
    }
    if(dust)dust.rotation.y=t*.08;

    var fade=document.getElementById('vi3dFade');
    if(fade)fade.style.opacity=String(smooth(.84,1,t)*.98);
    renderer.render(scene,camera);

    if(t<1)raf=requestAnimationFrame(loop);
    else stop();
  }

  var observer=new MutationObserver(function(){
    if(root.classList.contains('vi-run'))start();
    else stop();
  });
  observer.observe(root,{attributes:true,attributeFilter:['class']});
  importModules();
})();