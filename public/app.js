/* Pagina del QR: monta il gioco dei tavoli e gestisce lingua e link Home. */
(() => {
  const G = window.TavoloGame;
  let lang = G.detectLang();
  const labels = { it: { title: 'Trova il tuo tavolo', home: '← Home' }, fr: { title: 'Trouve ta table', home: '← Accueil' } };
  function setLang(l) {
    lang = l; localStorage.setItem('lang', l); document.documentElement.lang = l;
    document.querySelectorAll('.lang button').forEach(b => b.classList.toggle('on', b.dataset.lang === l));
    document.title = labels[l].title;
    const hl = document.getElementById('homelink'); if (hl) hl.textContent = labels[l].home;
    G.setLang(l);
  }
  document.querySelectorAll('.lang button').forEach(b => b.onclick = () => setLang(b.dataset.lang));
  setLang(lang);
  G.mount(document.getElementById('app'), { lang });
})();
