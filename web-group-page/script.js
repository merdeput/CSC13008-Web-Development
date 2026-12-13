document.addEventListener('DOMContentLoaded', () => {
  document.documentElement.classList.add('js');

  if (location.hash === '#members') location.hash = '#people';
  if (location.hash === '#work') location.hash = '#focus';

  const menuButton = document.querySelector('.menu-button');
  const navigation = document.querySelector('.rail-navigation');

  const closeMenu = () => {
    if (!menuButton || !navigation) return;
    navigation.classList.remove('is-open');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.querySelector('.menu-label').textContent = 'Menu';
  };

  if (menuButton && navigation) {
    menuButton.addEventListener('click', () => {
      const open = !navigation.classList.contains('is-open');
      navigation.classList.toggle('is-open', open);
      menuButton.setAttribute('aria-expanded', String(open));
      menuButton.querySelector('.menu-label').textContent = open ? 'Close' : 'Menu';
    });

    navigation.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      closeMenu();
      menuButton.focus();
    });
  }

  const sectionLinks = [...document.querySelectorAll('.rail-navigation a[href^="#"]')];
  const observedSections = sectionLinks
    .map((link) => document.querySelector(link.getAttribute('href')))
    .filter(Boolean);

  if ('IntersectionObserver' in window && observedSections.length) {
    const sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        sectionLinks.forEach((link) => {
          link.classList.toggle('is-active', link.getAttribute('href') === '#' + entry.target.id);
        });
      });
    }, { rootMargin: '-20% 0px -65% 0px', threshold: 0 });
    observedSections.forEach((section) => sectionObserver.observe(section));
  }
});
