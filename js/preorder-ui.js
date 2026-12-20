document.addEventListener('DOMContentLoaded', () => {
    // BUTTON HOVER ANIMATION (desktop only)
    if (window.innerWidth > 991) {
      document.querySelectorAll('.button').forEach((btn) => {
        if (btn.closest('.sib-form')) return; // ⬅️ ne pas toucher au bouton Brevo (loader interne)

        const icon = btn.querySelector('.button_icon');
        const iconClone = icon?.cloneNode(true);
        icon?.remove();

        const chars = btn.textContent
          .trim()
          .split('')
          .map((char) => `<span class="char" style="display:inline-block;">${char === ' ' ? '&nbsp;' : char}</span>`)
          .join('');

        btn.innerHTML = `
  <div class="button_text" style="overflow:hidden; display:inline-flex; position:relative;">
  <div class="layer-top">${chars}</div>
  <div class="layer-bottom" style="position:absolute; top:0; left:0;">${chars}</div>
  </div>`;

        if (iconClone) btn.prepend(iconClone);

        const top = btn.querySelectorAll('.layer-top .char');
        const bottom = btn.querySelectorAll('.layer-bottom .char');
        const stagger = Math.min(0.025, 0.25 / top.length);

        gsap.set(bottom, {
          y: '110%',
        });

        btn.addEventListener('mouseenter', () => {
          gsap.killTweensOf([top, bottom]);
          gsap
            .timeline()
            .to(top, { y: '-110%', stagger, duration: 0.4, ease: 'power3.inOut' }, 0)
            .to(bottom, { y: '0%', stagger, duration: 0.4, ease: 'power3.inOut' }, 0);
        });

        btn.addEventListener('mouseleave', () => {
          gsap.killTweensOf([top, bottom]);
          gsap
            .timeline()
            .to(bottom, { y: '110%', stagger, duration: 0.4, ease: 'power3.inOut' }, 0)
            .to(top, { y: '0%', stagger, duration: 0.4, ease: 'power3.inOut' }, 0);
        });
      });
    }

    const FINISH_NAMES = [
      'Obsidian Black',
      'Arctic White',
      'Rose Copper',
      'Steel Gray',
      'Ocean Blue',
      'Matte Graphite'
    ];
    let selectedFinishIdx = 0;

    window.chooseFinish = (idx) => {
      selectedFinishIdx = idx;
      document.querySelectorAll('.finish_card').forEach((card, i) => {
        card.classList.toggle('is-selected', i === idx);
        const btn = card.querySelector('.order_select_btn');
        if (btn) btn.textContent = (i === idx) ? 'Selected' : 'Select';
      });
      const summary = document.getElementById('orderSelectedSummary');
      if (summary) {
        summary.innerHTML = `Selected Finish: <strong style="color:#fff;">${FINISH_NAMES[idx]}</strong>`;
      }
      document.querySelectorAll('.modal_pill').forEach((pill, i) => {
        pill.classList.toggle('is-active', i === idx);
      });
      const modalFinishName = document.getElementById('modalFinishName');
      if (modalFinishName) {
        modalFinishName.textContent = FINISH_NAMES[idx];
      }
    };

    window.selectHeroFinish = (idx) => {
      if (window.carousel && typeof window.carousel.goTo === 'function') {
        window.carousel.goTo(idx);
      }
      document.querySelectorAll('.hero_swatch_pill').forEach((pill, i) => {
        pill.classList.toggle('is-active', i === idx);
      });
    };

    window.selectFinishAndScroll = (idx) => {
      window.chooseFinish(idx);
      window.selectHeroFinish(idx);
      const heroGamme = document.getElementById('gamme');
      if (heroGamme) {
        heroGamme.scrollIntoView({ behavior: 'smooth' });
      }
    };

    window.openOrderModal = () => {
      const modal = document.getElementById('orderModal');
      if (modal) {
        modal.classList.add('is-open');
        document.body.style.overflow = 'hidden';
      }
    };

    window.closeOrderModal = () => {
      const modal = document.getElementById('orderModal');
      if (modal) {
        modal.classList.remove('is-open');
        document.body.style.overflow = '';
      }
    };

    window.submitOrder = (event) => {
      if (event) event.preventDefault();
      const btn = document.getElementById('modalSubmitBtn');
      const form = document.getElementById('orderModalForm');
      const success = document.getElementById('orderModalSuccess');
      if (btn) {
        btn.textContent = 'Securing Allocation...';
        btn.disabled = true;
      }
      setTimeout(() => {
        if (form) form.style.display = 'none';
        if (success) success.style.display = 'block';
      }, 600);
    };
  });
