# Sito Accademia Nautica Panta Rei (accademianauticapantarei.it)

Sito statico generato con Python + Jinja2, stesso stack di stedportodiroma.it ed eleonoracaforio.it. Nessun WordPress e nessun database: su Aruba vanno solo HTML, CSS, JavaScript, immagini e lo script PHP del modulo contatti.

Sostituisce il WordPress locale (MAMP, `htdocs/ANPR`): i testi vengono da lì, convertiti una volta con `tools/converti_wp.py`. Da qui in poi i testi si modificano nei template, non più in WordPress.

Grafica: direzione **C "segnaletica nautica"** scelta a dicembre 2026 (titoli Barlow Condensed in maiuscolo, rosso #D10000, antracite #3A3B3D, tagli diagonali).

## Struttura

| Cartella / file | Cosa contiene |
| --- | --- |
| `site.json` | Dati della scuola (telefono, email, P.IVA, GTM, schede Google) e menu. Valgono per tutto il sito. |
| `templates/base.html` | Intestazione, menu, footer, Consent Mode, GTM, banner cookie. |
| `templates/pages/` | Una pagina per file: `corso-vela-di-base.html` → `/corso-vela-di-base/`. Gli URL sono gli stessi del sito WordPress. |
| `static/css/site.css` | Tutto lo stile. |
| `static/js/` | `site.js` (menu, slideshow, modulo), `recensioni.js` (recensioni Google), `cookie.js` (banner cookie). |
| `static/fonts/` | Barlow e Barlow Condensed ospitati sul sito (niente Google Fonts). |
| `public/` | File copiati nella radice del sito: `invia-email.php`, `.htaccess` (redirect dal vecchio sito, blocco dello spam), PHPMailer. |
| `tools/` | Script di servizio, non vanno online: conversione da WordPress, creazione attributi Mailjet. |
| `.github/workflows/deploy.yml` | Deploy su Aruba via FTPS. |

## Dati da confermare

Le note tra parentesi quadre `<span class="todo">[…]</span>` (prezzi, orari, qualifiche da far confermare a Giordano) compaiono **in giallo solo nell'anteprima** e vengono tolte dal sito pubblicato. `python build.py` le elenca tutte a fine build: quando un dato è confermato, si corregge il testo e si toglie lo span.

## Prima del lancio: `online`

In `site.json` `"online": false` mette `noindex` su tutte le pagine e blocca i motori in `robots.txt`. Al lancio mettilo a `true`.

## Generare il sito in locale

```bash
pip install -r requirements.txt
python build.py            # sito di produzione in dist/
python build.py --preview  # anteprima in preview/ con le note gialle, modulo spento, senza GTM e cookie
python -m http.server -d dist 8000   # poi apri http://localhost:8000
```

## Deploy (GitHub → Aruba)

In *Settings → Secrets and variables → Actions*:

- Secrets: `FTP_USERNAME` e `FTP_PASSWORD` (account FTP Aruba del dominio).
- Variables: `FTP_SERVER` (nome del server FTP, come in FileZilla) e `FTP_SERVER_DIR` (cartella dove deve stare `index.html`, con `/` finale).

Ogni push su `main` pubblica il sito su Aruba (deploy automatico, attivo dal 23/12). Si può lanciare anche a mano: *Actions → Deploy su Aruba → Run workflow*. Oggi `FTP_SERVER_DIR` punta alla cartella di prova `NUOVO_SITO/`: al lancio va cambiata con la radice del sito.

**Attenzione, primo deploy:** il webspace oggi contiene il WordPress hackerato. L'azione cancella solo i file che ha caricato lei, quindi i file di WordPress resterebbero sul server (compreso il codice malevolo). Prima del primo deploy: backup del vecchio sito, poi svuota la cartella del sito con FileZilla (o prova prima su una sottocartella di test con `FTP_SERVER_DIR`). Su Aruba disattiva anche il database WordPress se non serve più.

Se la home mostra una versione vecchia dopo un deploy: svuota HiSpeed Cache dal pannello Aruba.

## Modulo contatti e newsletter

1. Copia `public/config.example.php` come `config.php` e compila i valori (o copia il `config.php` già pronto in `htdocs/anpr-form/` del MAMP).
2. Caricalo **a mano** con FileZilla nella radice del sito, accanto a `invia-email.php`. È escluso da Git e dal deploy.
3. Prova il modulo dal sito online: arriva una mail, la risposta va direttamente a chi ha scritto (Reply-To). Se è spuntata la newsletter, il contatto finisce nella lista Mailjet con gli attributi `interesse_*`, `fonte` e `data_richiesta`.

Eventi per GTM: `invio_form_tentativo` al click su Invia, `generate_lead` (con `form_interesse`) a invio riuscito.

## Tracciamento e cookie

GTM `GTM-W3CGM5HF` con Consent Mode v2 (tutto negato finché l'utente non sceglie) e banner CookieConsent incluso nel sito. In GTM, dopo il lancio: togliere `localhost` dalle condizioni dei trigger.

## Recensioni Google

`recensioni.js` legge le due schede Google (Roma Nord e Ostia, Place ID in `site.json`) con la chiave API limitata ai referrer del dominio. Se il dominio cambia (es. senza www), aggiorna le limitazioni della chiave in Google Cloud.

## Redirect

`public/.htaccess` contiene i 301 dal vecchio sito, il 410 per le pagine spam iniettate dall'attacco (`titolo-prodotto-1234567/`) e per i resti di WordPress. Mappa completa e casi ancora da decidere: documento `claude/mappa-redirect-lancio.md` nel progetto Claude.
