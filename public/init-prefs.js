(function () {
  try {
    var saved = localStorage.getItem('nyaya_theme');
    var prefersDark =
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (saved === 'dark' || (!saved && prefersDark)) {
      document.documentElement.classList.add('dark');
    }
    var savedLang = localStorage.getItem('nyaya_lang');
    if (savedLang) {
      document.documentElement.lang = savedLang;
      if (savedLang === 'ur' || savedLang === 'ks' || savedLang === 'sd') {
        document.documentElement.dir = 'rtl';
      }
    }
  } catch (e) {}

  try {
    var fontLink = document.getElementById('inter-font-css');
    if (fontLink) {
      var activateFont = function () {
        if (fontLink.rel !== 'stylesheet') {
          fontLink.rel = 'stylesheet';
        }
      };
      fontLink.addEventListener('load', activateFont, { once: true });
      if (document.readyState === 'complete') {
        activateFont();
      } else {
        window.addEventListener('load', activateFont, { once: true });
      }
    }
  } catch (e) {}
})();
