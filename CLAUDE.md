# Sito Accademia Nautica Panta Rei – accademianauticapantarei.it

Scuola nautica e di vela di Giordano Battistelli, due sedi: Roma Nord (solo teoria della patente, Via di Settebagni 390) e Ostia, Porto Turistico di Roma (tutti i corsi, uscite dal pontile H, locale 833). Il proprietario del repo (Roberto) è consulente marketing/UX: rispondi in italiano, fai tu le modifiche e il push, spiega in modo semplice cosa cambia. Vedi README per stack e deploy (stesso stack di bobbocci/sted-di-ac e bobbocci/sito-caforio).

## Regole di contenuto

- Niente date specifiche dei corsi: le patenti partono orientativamente ad aprile e ottobre, quando si raggiungono almeno 6 allievi.
- Niente "preventivo": Giordano non fa preventivi sul numero di uscite. Va bene "Chiedi quanto costa il tuo corso".
- RYA e FIV sì, IYT no (rapporto chiuso). Corsi non offerti: regata, manutenzione motore, VHF (per ora), patentino D1.
- Ambra (istruttrice) non va nominata nei testi del sito; le recensioni Google che la citano vanno bene.
- Solo corso individuale, non semi-individuale né gruppi privati.

## Stato

- `"online": false` finché il sito non va in produzione. Dati da confermare con Giordano: span `todo`, elencati da `python build.py`.
- Grafica: direzione C (Barlow Condensed, rosso #D10000, antracite #3A3B3D, tagli diagonali). Niente blu, niente cipria.
- Deploy automatico a ogni push su `main` (server ftplnx02.aruba.it). Per ora in `/www.accademianauticapantarei.it/NUOVO_SITO/` (prova); al lancio si sposta nella radice, dopo aver svuotato il WordPress hackerato.
