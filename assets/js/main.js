/* ==========================================================================
   AURUM — Shared behavior (wallet, nav, starfield, animations)
   ========================================================================== */

/* ---------- Web3 wallet connect ---------- */
function initWallet(){
  const walletBtn = document.getElementById('walletBtn');
  const walletLabel = document.getElementById('walletLabel');
  if(!walletBtn) return;

  walletBtn.addEventListener('click', async ()=>{
    if(typeof window.ethereum === 'undefined'){
      const original = walletLabel.textContent;
      walletLabel.textContent = 'Install MetaMask';
      setTimeout(()=>{ walletLabel.textContent = original; }, 2200);
      return;
    }
    try{
      const provider = new ethers.providers.Web3Provider(window.ethereum);
      const accounts = await provider.send('eth_requestAccounts', []);
      const addr = accounts[0];
      walletLabel.textContent = addr.slice(0,6) + '…' + addr.slice(-4);
      walletBtn.classList.add('connected');
      document.querySelectorAll('.btn-wallet-hero').forEach(b=>{
        b.textContent = addr.slice(0,6) + '…' + addr.slice(-4);
      });
    }catch(err){
      console.warn('Wallet connection cancelled', err);
    }
  });
}

/* ---------- mobile menu ---------- */
function initMobileMenu(){
  const toggle = document.getElementById('menuToggle');
  if(!toggle) return;
  toggle.addEventListener('click', function(){
    const nav = document.querySelector('.nav-links');
    const isOpen = nav.style.display === 'flex';
    nav.style.display = isOpen ? 'none' : 'flex';
    nav.style.cssText += isOpen ? '' : 'position:fixed;top:76px;left:0;right:0;flex-direction:column;align-items:flex-start;background:rgba(10,22,40,0.97);padding:24px;gap:18px;backdrop-filter:blur(20px);max-height:calc(100vh - 76px);overflow-y:auto;';
  });
}

/* ---------- nav "More" dropdown (keeps navbar from overcrowding) ---------- */
function initNavMore(){
  const more = document.getElementById('navMore');
  if(!more) return;
  const link = more.querySelector('a');
  link.addEventListener('click', (e)=>{
    e.preventDefault();
    more.classList.toggle('open');
  });
  document.addEventListener('click', (e)=>{
    if(!more.contains(e.target)) more.classList.remove('open');
  });
}

/* ---------- starfield background ---------- */
function initStarfield(){
  const canvas = document.getElementById('bg-stars');
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  let stars = [];
  function resize(){
    canvas.width = window.innerWidth;
    canvas.height = document.body.scrollHeight;
    stars = Array.from({length: Math.floor(canvas.width/8)}, ()=>({
      x: Math.random()*canvas.width, y: Math.random()*canvas.height,
      r: Math.random()*1.3+0.2, a: Math.random()*0.6+0.15, s: Math.random()*0.015
    }));
  }
  function draw(){
    ctx.clearRect(0,0,canvas.width,canvas.height);
    stars.forEach(st=>{
      st.a += st.s;
      const alpha = (Math.sin(st.a)+1)/2*0.7+0.15;
      ctx.beginPath();
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.arc(st.x, st.y, st.r, 0, Math.PI*2);
      ctx.fill();
    });
    requestAnimationFrame(draw);
  }
  window.addEventListener('resize', resize);
  resize(); draw();
}

/* ---------- Three.js blockchain "node network" globe (signature visual) ---------- */
function initGlobe(canvasId){
  const canvas = document.getElementById(canvasId || 'globe-canvas');
  if(!canvas || typeof THREE === 'undefined') return;
  const width = canvas.clientWidth || 600, height = canvas.clientHeight || 640;

  const renderer = new THREE.WebGLRenderer({ canvas, alpha:true, antialias:true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, width/height, 0.1, 100);
  camera.position.z = 6.2;

  const group = new THREE.Group();
  scene.add(group);

  const geo = new THREE.IcosahedronGeometry(2.3, 1);
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x00D4FF, wireframe:true, transparent:true, opacity:0.35 });
  const wireMesh = new THREE.Mesh(geo, wireMat);
  group.add(wireMesh);

  const positions = geo.attributes.position;
  const nodeGeo = new THREE.SphereGeometry(0.035, 8, 8);
  const nodeMat = new THREE.MeshBasicMaterial({ color: 0xFFD700 });
  const seen = new Set();
  for(let i=0;i<positions.count;i+=3){
    const key = `${positions.getX(i).toFixed(2)}_${positions.getY(i).toFixed(2)}_${positions.getZ(i).toFixed(2)}`;
    if(seen.has(key)) continue;
    seen.add(key);
    const node = new THREE.Mesh(nodeGeo, nodeMat);
    node.position.set(positions.getX(i), positions.getY(i), positions.getZ(i));
    group.add(node);
  }

  function animate(){
    group.rotation.y += 0.0022;
    group.rotation.x += 0.0008;
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  animate();

  window.addEventListener('resize', ()=>{
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if(!w || !h) return;
    camera.aspect = w/h; camera.updateProjectionMatrix();
    renderer.setSize(w,h);
  });
}

/* ---------- animated stat counters ---------- */
function initCounters(){
  if(typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
  document.querySelectorAll('[data-count]').forEach(el=>{
    const target = parseFloat(el.getAttribute('data-count'));

    // explicit data-prefix / data-decimals (used by dashboard stat cards with
    // large formatted numbers) take priority over the auto-detected prefix/suffix
    const hasExplicitPrefix = el.hasAttribute('data-prefix');
    const prefix = hasExplicitPrefix ? el.getAttribute('data-prefix') : (el.textContent.match(/^[^\d]+/) || [''])[0];
    const suffix = hasExplicitPrefix ? '' : (el.textContent.match(/[^\d.]+$/) || [''])[0];
    const decimals = el.hasAttribute('data-decimals') ? parseInt(el.getAttribute('data-decimals'), 10) : (target % 1 !== 0 ? 1 : 0);

    const obj = { val: 0 };
    ScrollTrigger.create({
      trigger: el, start:'top 90%', once:true,
      onEnter: ()=>{
        gsap.to(obj, {
          val: target, duration:1.6, ease:'power2.out',
          onUpdate: ()=>{
            const formatted = hasExplicitPrefix
              ? obj.val.toLocaleString(undefined,{minimumFractionDigits:decimals, maximumFractionDigits:decimals})
              : obj.val.toFixed(decimals);
            el.textContent = prefix + formatted + suffix;
          }
        });
      }
    });
  });
}

/* ---------- generic entrance + scroll reveal animations ---------- */
function initAnimations(){
  if(typeof gsap === 'undefined') return;
  gsap.registerPlugin(ScrollTrigger);

  if(document.querySelector('.hero')){
    initKineticHero(true);
    const tl = gsap.timeline({ defaults:{ ease:'power3.out' } });
    tl.from('.badge', { y:20, opacity:0, duration:0.6 })
      .from('.hero p.subtitle', { y:20, opacity:0, duration:0.6 }, '-=0.2')
      .from('.hero-ctas a, .hero-ctas button', { y:16, opacity:0, duration:0.5, stagger:0.1 }, '-=0.3')
      .from('.hero-stats .stat', { y:16, opacity:0, duration:0.5, stagger:0.1 }, '-=0.25')
      .from('.hero-visual .mockup-panel, .hero-visual img', { scale:0.9, opacity:0, duration:0.9, ease:'power2.out' }, '-=0.6')
      .from('.float-badge', { scale:0.6, opacity:0, duration:0.5, stagger:0.12, ease:'back.out(1.7)' }, '-=0.4');
  }

  if(document.querySelector('.page-header')){
    gsap.from('.page-header .breadcrumb, .page-header .eyebrow, .page-header h1, .page-header p', {
      y:22, opacity:0, duration:0.6, stagger:0.1, ease:'power3.out'
    });
  }

  gsap.utils.toArray('.feature-card, .step-card, .stat-box').forEach((card, i)=>{
    gsap.from(card, {
      y:40, opacity:0, duration:0.7, ease:'power3.out',
      scrollTrigger:{ trigger:card, start:'top 88%' },
      delay: (i%4)*0.06
    });
  });

  gsap.utils.toArray('.split').forEach(sp=>{
    gsap.from(sp.querySelector('.split-media'), { opacity:0, x: sp.classList.contains('reverse') ? 40 : -40, duration:0.8, scrollTrigger:{ trigger:sp, start:'top 80%' } });
    gsap.from(sp.querySelector('.split-copy'), { opacity:0, x: sp.classList.contains('reverse') ? -40 : 40, duration:0.8, scrollTrigger:{ trigger:sp, start:'top 80%' } });
  });

  gsap.utils.toArray('.cta-section').forEach(cta=>{
    gsap.from(cta, { y:30, opacity:0, duration:0.8, scrollTrigger:{ trigger:cta, start:'top 85%' } });
  });

  initCounters();
}

/* ---------- FAQ accordion (shared across any page using .faq-item) ---------- */
function initFAQ(){
  document.querySelectorAll('.faq-q').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const item = btn.closest('.faq-item');
      const wasOpen = item.classList.contains('open');
      document.querySelectorAll('.faq-item.open').forEach(i=> i.classList.remove('open'));
      if(!wasOpen) item.classList.add('open');
    });
  });
}

/* ---------- kinetic typography (hero headline) ----------
   Splits hero h1 lines into word-level spans and reveals them with a
   staggered slide-up. Deliberately word-level, not letter-level: splitting
   Arabic or Devanagari text into individual characters would break their
   letter-joining/conjunct shaping. Re-runs after every language switch
   since translated text replaces the element's content each time.

   Timing note: the very first call (fired via the initial applyLanguage()
   on DOMContentLoaded) only wraps the words and leaves them visible —
   it does NOT animate yet, because the rest of the hero entrance
   (badge/subtitle/ctas) is timed off window 'load' via initAnimations().
   initAnimations() calls this again with forceAnimate=true so the headline
   animates in sync with everything else on first load. Every language
   switch AFTER that first real entrance re-wraps AND re-animates normally. */
let heroKineticAnimatedOnce = false;

function wrapWordsForKinetic(el){
  const text = el.textContent.trim();
  const words = text.split(/\s+/).filter(Boolean);
  el.innerHTML = words
    .map(w => `<span class="kinetic-word"><span class="kinetic-word-inner">${w}</span></span>`)
    .join(' ');
}

function initKineticHero(forceAnimate){
  if(typeof gsap === 'undefined') return;
  const lines = document.querySelectorAll('.hero h1 .line1, .hero h1 .line2');
  if(!lines.length) return;

  lines.forEach(wrapWordsForKinetic);
  const inners = document.querySelectorAll('.hero h1 .kinetic-word-inner');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(prefersReducedMotion) return; // wrapped but left fully visible, no motion

  if(!heroKineticAnimatedOnce && !forceAnimate){
    gsap.set(inners, { yPercent:0, opacity:1 }); // keep visible until the real timed entrance runs
    return;
  }

  gsap.set(inners, { yPercent:110, opacity:0 });
  gsap.to(inners, { yPercent:0, opacity:1, duration:1.5, ease:'power3.out', stagger:0.06, delay:0.15 });
  heroKineticAnimatedOnce = true;
}

document.addEventListener('aurum:languagechange', ()=> initKineticHero(false));

document.addEventListener('DOMContentLoaded', ()=>{
  initWallet();
  initMobileMenu();
  initNavMore();
  initStarfield();
  initFAQ();
});
window.addEventListener('load', initAnimations);
