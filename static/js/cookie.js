/* Banner cookie (CookieConsent 3, incluso nel sito: nessun servizio esterno) collegato a
   Google Consent Mode v2. Categorie: necessari, statistici (GA4), marketing (Google Ads).
   Quando si attiverà Meta/Facebook: aggiungerlo alla categoria marketing e alla pagina Privacy. */
(function () {
  if (typeof CookieConsent === 'undefined') { return; }
  var privacy = (window.ANPR && window.ANPR.privacy) || '/privacy/';

  function aggiornaConsentMode(cc) {
    var statistiche = cc.acceptedCategory('analytics');
    var marketing = cc.acceptedCategory('marketing');
    gtag('consent', 'update', {
      'analytics_storage': statistiche ? 'granted' : 'denied',
      'ad_storage': marketing ? 'granted' : 'denied',
      'ad_user_data': marketing ? 'granted' : 'denied',
      'ad_personalization': marketing ? 'granted' : 'denied'
    });
  }

  CookieConsent.run({
    guiOptions: {
      consentModal: { layout: 'box', position: 'bottom left', equalWeightButtons: true, flipButtons: false },
      preferencesModal: { layout: 'box', equalWeightButtons: true, flipButtons: false }
    },
    categories: {
      necessary: { enabled: true, readOnly: true },
      analytics: { enabled: false, readOnly: false },
      marketing: { enabled: false, readOnly: false }
    },
    onFirstConsent: function () { aggiornaConsentMode(CookieConsent); },
    onConsent: function () { aggiornaConsentMode(CookieConsent); },
    onChange: function () { aggiornaConsentMode(CookieConsent); },
    language: {
      default: 'it',
      translations: {
        it: {
          consentModal: {
            title: 'Utilizziamo i cookie',
            description: 'Questo sito utilizza cookie tecnici, necessari al suo funzionamento, e, solo previo tuo consenso, cookie di statistica e di marketing per capire come viene usato il sito e per misurare la pubblicità. Puoi accettare tutti i cookie, rifiutarli oppure scegliere le tue preferenze. Maggiori informazioni nell\'<a href="' + privacy + '" target="_blank">informativa privacy</a>.',
            acceptAllBtn: 'Accetta tutti',
            acceptNecessaryBtn: 'Rifiuta tutti',
            showPreferencesBtn: 'Gestisci preferenze',
            footer: ''
          },
          preferencesModal: {
            title: 'Preferenze cookie',
            acceptAllBtn: 'Accetta tutti',
            acceptNecessaryBtn: 'Rifiuta tutti',
            savePreferencesBtn: 'Salva le preferenze',
            closeIconLabel: 'Chiudi',
            sections: [
              { title: 'Utilizzo dei cookie', description: 'Puoi scegliere quali categorie di cookie accettare. I cookie necessari non si possono disattivare perché indispensabili al funzionamento del sito.' },
              { title: 'Cookie necessari', description: 'Indispensabili per il funzionamento del sito, sempre attivi. Includono il cookie che ricorda la tua scelta sui cookie.', linkedCategory: 'necessary' },
              { title: 'Cookie statistici', description: 'Ci aiutano a capire come i visitatori usano il sito (Google Analytics), in forma aggregata.', linkedCategory: 'analytics' },
              { title: 'Cookie di marketing', description: 'Servono a misurare l\'efficacia delle campagne pubblicitarie e a mostrare pubblicità pertinente (Google Ads).', linkedCategory: 'marketing' },
              { title: 'Maggiori informazioni', description: 'Per domande sui cookie e sulle tue scelte consulta l\'<a href="' + privacy + '">informativa privacy</a>.' }
            ]
          }
        }
      }
    }
  });
})();
