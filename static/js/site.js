/* Accademia Nautica Panta Rei - menu, slideshow, modulo contatti */
(function () {
  var cfg = window.ANPR || {};

  // Menu su telefono
  var toggle = document.querySelector('.menu-toggle');
  if (toggle) {
    toggle.addEventListener('click', function () {
      var aperto = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', aperto ? 'false' : 'true');
      document.body.classList.toggle('menu-aperto', !aperto);
    });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.body.classList.contains('menu-aperto') && toggle) {
      toggle.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('menu-aperto');
      toggle.focus();
    }
  });

  // Ombra sotto l'intestazione quando si scorre
  var header = document.querySelector('.site-header');
  if (header) {
    var su = function () { header.classList.toggle('is-scrolled', window.scrollY > 8); };
    window.addEventListener('scroll', su, { passive: true });
    su();
  }

  // Link "Leggi tutte le recensioni" della home
  document.querySelectorAll('[data-anpr-rec][data-mode="home"]').forEach(function (b) {
    if (!b.getAttribute('data-link') && cfg.recensioni) { b.setAttribute('data-link', cfg.recensioni); }
  });

  // Slideshow: immagini in dissolvenza ogni 5 secondi (ferme se l'utente riduce le animazioni)
  document.querySelectorAll('.slideshow').forEach(function (box) {
    var slides = box.querySelectorAll('figure');
    if (slides.length < 2) { return; }
    var i = 0;
    var ferma = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (ferma) { return; }
    box.classList.add('is-attivo');
    setInterval(function () {
      slides[i].classList.remove('is-visibile');
      i = (i + 1) % slides.length;
      slides[i].classList.add('is-visibile');
    }, 5000);
  });

  // Modulo contatti: invio a invia-email.php senza ricaricare la pagina
  var form = document.getElementById('form-contatti');
  if (form) {
    var esito = form.querySelector('.form-esito');
    var bottone = form.querySelector('button[type="submit"]');
    var ts = document.getElementById('fc-ts');
    if (ts) { ts.value = String(Date.now()); }

    // Argomento preselezionato da link (es. /contatti/?interesse=corso-vela)
    var scelto = new URLSearchParams(location.search).get('interesse');
    var select = form.querySelector('[name="interesse"]');
    if (scelto && select && select.querySelector('option[value="' + scelto.replace(/[^a-z0-9-]/g, '') + '"]')) { select.value = scelto; }

    form.addEventListener('submit', function (evento) {
      evento.preventDefault();
      if (cfg.preview) {
        esito.textContent = 'Anteprima: il modulo non invia.';
        esito.className = 'form-esito errore';
        return;
      }
      if (!form.checkValidity()) {
        esito.textContent = 'Compila i campi obbligatori.';
        esito.className = 'form-esito errore';
        form.reportValidity();
        return;
      }
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ 'event': 'invio_form_tentativo' });

      esito.textContent = '';
      esito.className = 'form-esito';
      bottone.disabled = true;
      bottone.textContent = 'Invio in corso…';

      fetch(cfg.form || '/invia-email.php', { method: 'POST', body: new FormData(form) })
        .then(function (r) { return r.json(); })
        .then(function (dati) {
          esito.textContent = dati.message;
          esito.classList.add(dati.success ? 'ok' : 'errore');
          if (dati.success) {
            var interesse = select ? select.value : '';
            form.reset();
            if (ts) { ts.value = String(Date.now()); }
            // Conversione GA4 / Google Ads: lead inviato
            window.dataLayer.push({ 'event': 'generate_lead', 'form_interesse': interesse });
          }
        })
        .catch(function () {
          esito.textContent = 'Errore di connessione. Riprova più tardi o chiamaci al 338 994 3245.';
          esito.classList.add('errore');
        })
        .finally(function () {
          bottone.disabled = false;
          bottone.textContent = 'Invia la richiesta';
        });
    });
  }
})();
