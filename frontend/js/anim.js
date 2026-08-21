(function () {
  const CF = (window.CF = window.CF || {});
  const hasGsap = !!window.gsap;

  function countTo(el, to, fmt) {
    if (!hasGsap) {
      el.textContent = fmt(to);
      return;
    }
    const from = parseFloat(el.dataset._val || "0");
    const obj = { v: from };
    window.gsap.to(obj, {
      v: to,
      duration: 0.8,
      ease: "power2.out",
      onUpdate: () => {
        el.textContent = fmt(obj.v);
      },
      onComplete: () => {
        el.textContent = fmt(to);
      },
    });
    el.dataset._val = String(to);
  }

  function tickPulse(el) {
    if (!hasGsap) return;
    window.gsap.fromTo(
      el,
      { scale: 1.06, textShadow: "0 0 26px rgba(0,229,255,0.85)" },
      {
        scale: 1,
        textShadow: "0 0 14px rgba(0,229,255,0.35)",
        duration: 0.6,
        ease: "power3.out",
      }
    );
  }

  function fillBar(el, pct) {
    if (!hasGsap) {
      el.style.width = pct + "%";
      return;
    }
    window.gsap.to(el, { width: pct + "%", duration: 0.7, ease: "power2.out" });
  }

  function intro(nodes) {
    if (!hasGsap || !nodes.length) return;
    window.gsap.from(nodes, {
      opacity: 0,
      y: 24,
      duration: 0.6,
      stagger: 0.08,
      ease: "power2.out",
    });
  }

  function noConnIn() {
    const el = document.getElementById("noConn");
    if (!el || !hasGsap) return;
    window.gsap.fromTo(
      el,
      { opacity: 0 },
      { opacity: 1, duration: 0.5, ease: "power2.out" }
    );
  }

  CF.anim = { countTo, tickPulse, fillBar, intro, noConnIn };
})();
