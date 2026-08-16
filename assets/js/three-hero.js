/* ==========================================================================
   AURUM — Three.js Neural Network Hero Scene
   Replaces the earlier flat wireframe globe with an interactive 3D neural
   network: gold nodes connected by cyan lines, drifting particles, soft
   bloom post-processing, gentle auto camera drift, and mouse-reactive nodes.

   Performance & resilience built in per spec:
   - Pauses rendering via IntersectionObserver when off-screen
   - Reduces node/particle count on mobile (< 768px)
   - Skips bloom post-processing on mobile (cheap direct render instead)
   - Caps pixel ratio at 2
   - Falls back to a static CSS gradient if WebGL is unavailable
   - Respects prefers-reduced-motion (freezes on first frame, no motion)
   ========================================================================== */

function initNeuralHero(canvasId, opts){
  const canvas = document.getElementById(canvasId);
  if(!canvas) return;

  const options = Object.assign({
    nodeColor: 0xFFD700,
    lineColor: 0x00D4FF,
    particleColor: 0x8be9ff,
    nodeCountDesktop: 46,
    nodeCountMobile: 14,
    maxLinkDistance: 2.6,
    bloom: true
  }, opts || {});

  // ---------- WebGL support check → static fallback ----------
  function hasWebGL(){
    try{
      const test = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (test.getContext('webgl') || test.getContext('experimental-webgl')));
    }catch(e){ return false; }
  }
  if(!hasWebGL() || typeof THREE === 'undefined'){
    canvas.closest('.hero-visual, .chain-hero')?.classList.add('webgl-fallback');
    return;
  }

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = window.innerWidth < 768;
  const nodeCount = isMobile ? options.nodeCountMobile : options.nodeCountDesktop;

  const width = canvas.clientWidth || 600, height = canvas.clientHeight || 600;

  const renderer = new THREE.WebGLRenderer({ canvas, alpha:true, antialias:true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, width/height, 0.1, 100);
  const cameraBase = { x:0, y:0, z:7.2 };
  camera.position.set(cameraBase.x, cameraBase.y, cameraBase.z);

  const group = new THREE.Group();
  scene.add(group);

  // ---------- nodes (gold spheres) ----------
  const spread = 3.4;
  const nodeGeo = new THREE.SphereGeometry(0.045, 10, 10);
  const nodeMat = new THREE.MeshBasicMaterial({ color: options.nodeColor });
  const nodes = [];

  for(let i = 0; i < nodeCount; i++){
    const base = new THREE.Vector3(
      (Math.random() - 0.5) * spread * 2,
      (Math.random() - 0.5) * spread * 1.2,
      (Math.random() - 0.5) * spread
    );
    const mesh = new THREE.Mesh(nodeGeo, nodeMat);
    mesh.position.copy(base);
    group.add(mesh);
    nodes.push({ mesh, base, offset: new THREE.Vector3(), vel: new THREE.Vector3() });
  }

  // ---------- connections (cyan lines between nearby nodes) ----------
  const lineMat = new THREE.LineBasicMaterial({ color: options.lineColor, transparent:true, opacity:0.28 });
  const linePairs = [];
  for(let i = 0; i < nodes.length; i++){
    for(let j = i+1; j < nodes.length; j++){
      if(nodes[i].base.distanceTo(nodes[j].base) < options.maxLinkDistance){
        linePairs.push([i, j]);
      }
    }
  }
  const linePositions = new Float32Array(linePairs.length * 6);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  group.add(lines);

  function updateLines(){
    const pos = lineGeo.attributes.position.array;
    for(let k = 0; k < linePairs.length; k++){
      const [i, j] = linePairs[k];
      const a = nodes[i].mesh.position, b = nodes[j].mesh.position;
      pos[k*6] = a.x; pos[k*6+1] = a.y; pos[k*6+2] = a.z;
      pos[k*6+3] = b.x; pos[k*6+4] = b.y; pos[k*6+5] = b.z;
    }
    lineGeo.attributes.position.needsUpdate = true;
  }

  // ---------- drifting particles between nodes ----------
  const particleCount = isMobile ? 20 : 70;
  const particlePos = new Float32Array(particleCount * 3);
  for(let i = 0; i < particleCount; i++){
    particlePos[i*3] = (Math.random()-0.5) * spread * 2.2;
    particlePos[i*3+1] = (Math.random()-0.5) * spread * 1.4;
    particlePos[i*3+2] = (Math.random()-0.5) * spread * 1.2;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
  const particleMat = new THREE.PointsMaterial({ color: options.particleColor, size:0.035, transparent:true, opacity:0.7 });
  const particles = new THREE.Points(particleGeo, particleMat);
  group.add(particles);

  // ---------- bloom post-processing (desktop only — skipped on mobile for perf) ----------
  let composer = null;
  const useBloom = options.bloom && !isMobile && typeof THREE.EffectComposer !== 'undefined';
  if(useBloom){
    composer = new THREE.EffectComposer(renderer);
    composer.addPass(new THREE.RenderPass(scene, camera));
    const bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(width, height), 0.65, 0.5, 0.82);
    composer.addPass(bloomPass);
  }

  // ---------- mouse-reactive nodes (gentle repel + spring-back) ----------
  const mouseNDC = new THREE.Vector2(0, 0);
  const raycaster = new THREE.Raycaster();
  const interactPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const mouseWorld = new THREE.Vector3();
  let mouseActive = false;

  function onPointerMove(e){
    const rect = canvas.getBoundingClientRect();
    mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    mouseActive = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
  }
  window.addEventListener('mousemove', onPointerMove, { passive:true });

  // ---------- auto camera drift + IntersectionObserver pause ----------
  let running = true;
  const heroEl = canvas.closest('.hero-visual, .chain-hero') || canvas.parentElement;
  if('IntersectionObserver' in window && heroEl){
    const io = new IntersectionObserver((entries)=>{
      entries.forEach(entry=>{ running = entry.isIntersecting; });
    }, { threshold: 0.05 });
    io.observe(heroEl);
  }

  window.addEventListener('resize', ()=>{
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if(!w || !h) return;
    camera.aspect = w/h; camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if(composer) composer.setSize(w, h);
  });

  const clock = new THREE.Clock();
  let firstFrame = true;

  function animate(){
    requestAnimationFrame(animate);
    if(!running) return;

    const delta = clock.getDelta();
    const t = clock.elapsedTime;

    if(!prefersReducedMotion){
      // gentle auto camera drift
      camera.position.x = cameraBase.x + Math.sin(t * 0.12) * 0.5;
      camera.position.y = cameraBase.y + Math.cos(t * 0.09) * 0.3;
      camera.lookAt(0, 0, 0);

      // update raycast plane at world origin facing camera
      raycaster.setFromCamera(mouseNDC, camera);
      raycaster.ray.intersectPlane(interactPlane, mouseWorld);

      nodes.forEach(n=>{
        if(mouseActive){
          const d = n.mesh.position.distanceTo(mouseWorld);
          const radius = 1.4;
          if(d < radius){
            const push = n.mesh.position.clone().sub(mouseWorld).normalize().multiplyScalar((radius - d) * 0.9);
            n.vel.add(push.multiplyScalar(delta * 4));
          }
        }
        // spring back toward base position
        const toBase = n.base.clone().sub(n.mesh.position).multiplyScalar(1.8 * delta);
        n.vel.add(toBase);
        n.vel.multiplyScalar(0.9); // damping
        n.mesh.position.add(n.vel.clone().multiplyScalar(delta * 4));
      });
      updateLines();

      particles.rotation.y += delta * 0.02;
      group.rotation.y += delta * 0.015;
    }

    if(composer && !prefersReducedMotion){ composer.render(); }
    else { renderer.render(scene, camera); }

    if(firstFrame){ canvas.classList.add('scene-ready'); firstFrame = false; }
  }
  animate();
}
