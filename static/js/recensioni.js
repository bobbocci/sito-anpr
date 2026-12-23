/*
 * Accademia Nautica Panta Rei - recensioni Google
 * Usato nella pagina /recensioni/ e nella home. Ogni contenitore ha l'attributo
 * data-anpr-rec e, facoltativi:
 *   data-max="3"    numero massimo di recensioni mostrate
 *   data-mode="home" riepilogo compatto, testo accorciato, link alla pagina Recensioni
 *   data-lazy="1"   carica Google solo quando la sezione sta per comparire (meno chiamate)
 *   data-sede="Ostia" solo le recensioni di quella sede (pagine delle sedi)
 * Due schede Google (Roma Nord e Ostia): voto complessivo = media pesata sul numero di
 * recensioni; recensioni unite e ordinate dalla più recente, con l'etichetta della sede.
 * Configurazione da anpr-setup.php (window.ANPR_RECENSIONI).
 * Google restituisce al massimo 5 recensioni per scheda: è un limite dell'API.
 */
(function () {
  var cfg = window.ANPR_RECENSIONI || {};
  var boxes = Array.prototype.slice.call(document.querySelectorAll('[data-anpr-rec]'));
  if (!boxes.length) { return; }
  var schede = (cfg.places || []).filter(function (p) { return p && p.id; });
  // Pagine delle sedi: data-sede="Ostia" (o "Roma Nord") mostra solo quella scheda,
  // senza caricare l'altra e senza l'etichetta della sede sulle card.
  var sediRichieste = boxes.map(function (b) { return b.getAttribute('data-sede') || ''; });
  var unaSede = sediRichieste[0] && sediRichieste.every(function (x) { return x === sediRichieste[0]; }) ? sediRichieste[0] : '';
  if (unaSede) { schede = schede.filter(function (p) { return p.sede === unaSede; }); }

  function parti(box) {
    return {
      box: box,
      summary: box.querySelector('.anpr-rec-summary'),
      list: box.querySelector('.anpr-rec-list'),
      foot: box.querySelector('.anpr-rec-foot'),
      max: parseInt(box.getAttribute('data-max'), 10) || 0,
      home: box.getAttribute('data-mode') === 'home'
    };
  }

  function errore(p, msg) {
    if (p.home) { var sez = p.box.closest('section'); (sez || p.box).style.display = 'none'; return; } // in home, meglio nascondere la sezione
    if (p.summary) { p.summary.innerHTML = ''; }
    if (p.list) { p.list.innerHTML = '<p class="anpr-rec-msg">' + msg + '</p>'; }
  }

  if (!cfg.apiKey || !schede.length) {
    boxes.forEach(function (b) { errore(parti(b), 'Le recensioni non sono ancora configurate (manca la chiave API o il Place ID).'); });
    return;
  }

  var caricata = null;
  function caricaLibreria() {
    if (caricata) { return caricata; }
    // Loader ufficiale Google per la libreria Maps JavaScript
    (function (g) {
      var h, a, k, p = 'The Google Maps JavaScript API', c = 'google', l = 'importLibrary',
        q = '__ib__', m = document, b = window;
      b = b[c] || (b[c] = {});
      var d = b.maps || (b.maps = {}), r = new Set(), e = new URLSearchParams(),
        u = function () {
          return h || (h = new Promise(function (f, n) {
            a = m.createElement('script');
            e.set('libraries', Array.from(r).join(','));
            for (k in g) { e.set(k.replace(/[A-Z]/g, function (t) { return '_' + t[0].toLowerCase(); }), g[k]); }
            e.set('callback', c + '.maps.' + q);
            a.src = 'https://maps.' + c + 'apis.com/maps/api/js?' + e;
            d[q] = f;
            a.onerror = function () { h = n(Error(p + ' could not load.')); };
            m.head.append(a);
          }));
        };
      if (!d[l]) { d[l] = function (f) { var args = Array.prototype.slice.call(arguments, 1); r.add(f); return u().then(function () { return d[l].apply(null, [f].concat(args)); }); }; }
    })({ key: cfg.apiKey, v: 'weekly', language: 'it' });
    caricata = google.maps.importLibrary('places');
    return caricata;
  }

  function stelle(n) {
    var piene = Math.round(n || 0), s = '';
    for (var i = 0; i < 5; i++) { s += (i < piene ? '★' : '☆'); }
    return s;
  }
  function pulisci(str) { return String(str || '').replace(/undefined/g, '').replace(/\s{2,}/g, ' ').trim(); }
  function esc(str) { var div = document.createElement('div'); div.textContent = pulisci(str); return div.innerHTML; }
  function voto(n) { return n == null ? '–' : (Math.round(n * 10) / 10).toFixed(1).replace('.', ','); }
  function attesa(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function datiSporchi(place) {
    // A volte, subito dopo il caricamento, Google restituisce dati parziali: si riprova.
    return (place.reviews || []).some(function (r) {
      return /undefined/.test(r.relativePublishTimeDescription || '') || /undefined/.test(r.text || '');
    });
  }

  async function scheda(lib, conf) {
    var campi = ['displayName', 'rating', 'userRatingCount', 'googleMapsURI', 'reviews'];
    var place = new lib.Place({ id: conf.id });
    await place.fetchFields({ fields: campi });
    for (var t = 0; t < 3 && datiSporchi(place); t++) {
      await attesa(700);
      place = new lib.Place({ id: conf.id });
      await place.fetchFields({ fields: campi });
    }
    return { sede: conf.sede || '', place: place };
  }

  var datiPromessa = null;
  function dati() {
    if (datiPromessa) { return datiPromessa; }
    datiPromessa = caricaLibreria().then(function (lib) {
      return Promise.allSettled(schede.map(function (c) { return scheda(lib, c); }));
    }).then(function (esiti) {
      esiti.forEach(function (e) { if (e.status === 'rejected') { console.error('Recensioni Google:', e.reason); } });
      var ok = esiti.filter(function (e) { return e.status === 'fulfilled'; }).map(function (e) { return e.value; });
      if (!ok.length) { throw new Error('Nessuna scheda caricata'); }
      var totale = 0, somma = 0, tutte = [];
      ok.forEach(function (s) {
        var n = s.place.userRatingCount || 0;
        if (s.place.rating != null && n) { totale += n; somma += s.place.rating * n; }
        (s.place.reviews || []).forEach(function (r) { tutte.push({ sede: s.sede, r: r }); });
      });
      tutte.sort(function (a, b) {
        var ta = a.r.publishTime ? new Date(a.r.publishTime).getTime() : 0;
        var tb = b.r.publishTime ? new Date(b.r.publishTime).getTime() : 0;
        return tb - ta;
      });
      return { ok: ok, totale: totale, media: totale ? somma / totale : null, tutte: tutte };
    });
    return datiPromessa;
  }

  function card(x) {
    var r = x.r, autore = r.authorAttribution || {};
    var foto = autore.photoURI
      ? '<img class="anpr-rec-avatar" src="' + esc(autore.photoURI) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility=\'hidden\'">'
      : '<div class="anpr-rec-avatar"></div>';
    return '<article class="anpr-rec-card">' +
      (unaSede ? '' : '<div class="anpr-rec-tag">' + esc(x.sede) + '</div>') +
      '<div class="anpr-rec-head">' + foto +
        '<div><div class="anpr-rec-author">' + esc(autore.displayName || 'Utente Google') + '</div>' +
        '<div class="anpr-rec-time">' + esc(r.relativePublishTimeDescription || '') + '</div></div>' +
      '</div>' +
      '<div class="anpr-rec-stars-sm" aria-label="' + (r.rating || 0) + ' stelle su 5">' + stelle(r.rating) + '</div>' +
      '<p class="anpr-rec-text">' + esc(r.text || '') + '</p>' +
    '</article>';
  }

  async function mostra(p) {
    try {
      var d = await dati();
      var elenco = d.tutte.filter(function (x) { return pulisci(x.r.text); });
      if (p.max) { elenco = elenco.slice(0, p.max); }

      if (p.home) {
        p.summary.innerHTML =
          '<span class="anpr-rec-avg anpr-rec-avg-sm">' + voto(d.media) + '<span>/5</span></span>' +
          '<span class="anpr-rec-stars" aria-label="Voto medio ' + voto(d.media) + ' su 5">' + stelle(d.media) + '</span>' +
          '<span class="anpr-rec-count">' + d.totale + ' recensioni su Google' + (d.ok.length > 1 ? ' tra Roma Nord e Ostia' : '') + '</span>';
        p.foot.innerHTML = 'Recensioni fornite da Google. <a href="' + esc(p.box.getAttribute('data-link') || '/recensioni/') + '">Leggi tutte le recensioni →</a>';
      } else {
        var sedi = d.ok.map(function (s) {
          return '<a class="anpr-rec-sede-link" href="' + esc(s.place.googleMapsURI) + '" target="_blank" rel="noopener">' +
            '<strong>' + esc(s.sede) + '</strong> ' + voto(s.place.rating) + ' <span aria-hidden="true">★</span> · ' +
            (s.place.userRatingCount || 0) + ' recensioni</a>';
        }).join('');
        p.summary.innerHTML =
          '<div class="anpr-rec-avg">' + voto(d.media) + '<span>/5</span></div>' +
          '<div class="anpr-rec-stars" aria-label="Voto medio ' + voto(d.media) + ' su 5">' + stelle(d.media) + '</div>' +
          '<div class="anpr-rec-count">' + d.totale + ' recensioni su Google' + (d.ok.length > 1 ? ', media delle due sedi' : '') + '</div>' +
          '<div class="anpr-rec-sedi">' + sedi + '</div>';
        p.foot.innerHTML =
          'Recensioni fornite da Google, che non ne verifica il contenuto ma rimuove quelle false individuate. Google ne mostra fino a 5 per sede. ' +
          d.ok.map(function (s) {
            return '<a href="' + esc(s.place.googleMapsURI) + '" target="_blank" rel="noopener">Tutte le recensioni di ' + esc(s.sede) + ' su Google Maps →</a>';
          }).join(' ');
      }

      p.list.innerHTML = elenco.length ? elenco.map(card).join('') : '<p class="anpr-rec-msg">Nessuna recensione disponibile al momento.</p>';
      if (p.home && !elenco.length) { var sez = p.box.closest('section'); (sez || p.box).style.display = 'none'; }
    } catch (err) {
      errore(p, 'Al momento non è possibile caricare le recensioni. Riprova più tardi.');
      console.error('Recensioni Google:', err);
    }
  }

  boxes.forEach(function (b) {
    var p = parti(b);
    if (b.getAttribute('data-lazy') === '1' && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (voci) {
        if (voci.some(function (v) { return v.isIntersecting; })) { io.disconnect(); mostra(p); }
      }, { rootMargin: '400px 0px' });
      io.observe(b);
    } else {
      mostra(p);
    }
  });
})();
