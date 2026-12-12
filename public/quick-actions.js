function setupQuickActionHover(actions, mobile) {
  const desktopHover = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const shortcuts = actions.querySelectorAll('a[data-record]');

  function syncHover() {
    const enabled = desktopHover.matches && !mobile.matches;
    for (const shortcut of shortcuts) {
      if (enabled && !shortcut.firstElementChild.matches('.quick-action-surface')) {
        const surface = document.createElement('span');
        surface.className = 'quick-action-surface';
        surface.append(...shortcut.childNodes);
        shortcut.append(surface);

        // DaisyUI places the eight hover regions around the center of the card.
        // Keep each region inside the link so clicking it opens the same record.
        for (let region = 0; region < 8; region++) {
          const zone = document.createElement('span');
          zone.className = 'quick-action-hover-zone';
          zone.setAttribute('aria-hidden', 'true');
          shortcut.append(zone);
        }
      }
      shortcut.classList.toggle('bc-hover-3d', enabled);
    }
  }

  syncHover();
  desktopHover.addEventListener('change', syncHover);
  mobile.addEventListener('change', syncHover);
}

// Keep recording within reach while making room to read on small screens.
export function setupQuickActions(mobile) {
  const actions = document.querySelector('#quick-actions');
  const toggle = document.querySelector('.quick-actions-toggle');
  if (!actions || !toggle) return;
  setupQuickActionHover(actions, mobile);
  let lastY = window.scrollY, upwardDistance = 0, idleTimer;
  function expand() {
    clearTimeout(idleTimer);
    document.body.classList.remove('quick-actions-collapsed');
    actions.inert = false;
    toggle.hidden = true;
    toggle.setAttribute('aria-expanded', 'true');
    upwardDistance = 0;
  }
  function collapse() {
    // Never move an action away from someone using the keyboard.
    const focusedAction = document.activeElement;
    if ((actions.contains(focusedAction) && focusedAction.matches(':focus-visible')) ||
        document.querySelector('dialog[open]')) return;
    document.body.classList.add('quick-actions-collapsed');
    actions.inert = true;
    toggle.hidden = false;
    toggle.setAttribute('aria-expanded', 'false');
  }
  function measure() {
    document.body.style.setProperty('--quick-actions-height', `${actions.getBoundingClientRect().height}px`);
  }
  window.addEventListener('scroll', () => {
    const y = Math.max(0, window.scrollY), delta = y - lastY;
    lastY = y;
    if (!mobile.matches) return;
    if (delta > 0) {
      upwardDistance += delta;
      if (upwardDistance >= 12) collapse();
    } else if (delta < 0 || y === 0) expand();
    clearTimeout(idleTimer);
    // Restore after scrolling (including momentum) has stopped.
    idleTimer = setTimeout(expand, 900);
  }, {passive: true});
  toggle.addEventListener('click', () => {
    expand();
    actions.querySelector('a').focus({preventScroll: true});
  });
  actions.addEventListener('focusin', expand);
  mobile.addEventListener('change', () => { expand(); lastY = window.scrollY; measure(); });
  window.addEventListener('pageshow', expand);
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(actions);
  measure();
}
