/* ==========================================================================
   AURUM — Premium micro-interactions
   Custom cursor · Magnetic buttons · 3D tilt + glare on cards
   Desktop-with-fine-pointer only. Fully skipped for touch devices and for
   users with prefers-reduced-motion enabled. No dependency on GSAP, so this
   works identically on every page regardless of what else is loaded.
   ========================================================================== */

(function(){

  const isDesktopPointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if(!isDesktopPointer || prefersReducedMotion) return; // touch / reduced-motion: leave native behavior untouched

  /* ---------------- Custom cursor ---------------- */
  function initCustomCursor(){
    const dot = document.createElement('div');
    dot.className = 'cursor-dot';
    const ring = document.createElement('div');
    ring.className = 'cursor-ring';
    document.body.append(dot, ring);
    document.documentElement.classList.add('custom-cursor-active');

    let mouseX = window.innerWidth / 2, mouseY = window.innerHeight / 2;
    let ringX = mouseX, ringY = mouseY;
    let visible = false;

    window.addEventListener('mousemove', (e)=>{
      mouseX = e.clientX; mouseY = e.clientY;
      dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0)`;
      if(!visible){ visible = true; dot.style.opacity = '1'; ring.style.opacity = '1'; }
    }, { passive:true });

    window.addEventListener('mouseleave', ()=>{ dot.style.opacity = '0'; ring.style.opacity = '0'; });
    window.addEventListener('mousedown', ()=> ring.classList.add('cursor-click'));
    window.addEventListener('mouseup', ()=> ring.classList.remove('cursor-click'));

    function raf(){
      // lerp the ring toward the dot for a soft trailing feel
      ringX += (mouseX - ringX) * 0.16;
      ringY += (mouseY - ringY) * 0.16;
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);

    const hoverSelector = 'a, button, input, textarea, select, [role="button"], .faq-q, .price-switch, .lang-btn';
    document.addEventListener('mouseover', (e)=>{
      if(e.target.closest(hoverSelector)) ring.classList.add('cursor-hover');
    });
    document.addEventListener('mouseout', (e)=>{
      if(e.target.closest(hoverSelector)) ring.classList.remove('cursor-hover');
    });

    // text inputs keep a real text caret — exclude them from cursor:none
    document.querySelectorAll('input[type="text"], input[type="email"], input[type="password"], textarea').forEach(el=>{
      el.classList.add('cursor-text-native');
    });
  }

  /* ---------------- Magnetic buttons ---------------- */
  function initMagneticButtons(){
    const RANGE = 30;    // max px displacement
    const STRENGTH = 0.3;  // pull strength

    document.querySelectorAll('.btn-primary, .btn-secondary').forEach(btn=>{
      btn.classList.add('magnetic');
      btn.addEventListener('mousemove', (e)=>{
        const rect = btn.getBoundingClientRect();
        const relX = e.clientX - (rect.left + rect.width / 2);
        const relY = e.clientY - (rect.top + rect.height / 2);
        const dx = Math.max(-RANGE, Math.min(RANGE, relX * STRENGTH));
        const dy = Math.max(-RANGE, Math.min(RANGE, relY * STRENGTH));
        btn.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      });
      btn.addEventListener('mouseleave', ()=>{ btn.style.transform = ''; });
    });
  }

  /* ---------------- 3D tilt + glare on cards ---------------- */
  function initTiltCards(){
    const selector = '.feature-card, .price-card, .team-card, .step-card, .dash-stat-card, .stat-box, .blog-card, .gallery-tile, .mockup-panel, .story-panel, .contact-info-card, .form-card';
    const MAX_DEG = 10;

    document.querySelectorAll(selector).forEach(card=>{
      card.classList.add('tilt-card');

      card.addEventListener('mousemove', (e)=>{
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;   // 0..1
        const py = (e.clientY - rect.top) / rect.height;   // 0..1
        const rotateY = (px - 0.5) * (MAX_DEG * 2);
        const rotateX = (0.5 - py) * (MAX_DEG * 2);
        card.style.transform = `perspective(1000px) translateY(-6px) scale(1.02) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
        card.style.setProperty('--glare-x', (px * 100) + '%');
        card.style.setProperty('--glare-y', (py * 100) + '%');
        card.classList.add('tilt-hover');
      });

      card.addEventListener('mouseleave', ()=>{
        card.style.transform = '';
        card.classList.remove('tilt-hover');
      });
    });
  }

  document.addEventListener('DOMContentLoaded', ()=>{
    initCustomCursor();
    initMagneticButtons();
    initTiltCards();
  });

})();
