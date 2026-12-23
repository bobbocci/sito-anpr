<?php
// Copia questo file come config.php, compila i valori e caricalo a mano (FileZilla)
// nella radice del sito, accanto a invia-email.php. config.php è escluso da Git e dal deploy.
// È lo stesso file usato in locale in htdocs/anpr-form/config.php: si può copiare da lì.
return [
    // SMTP di Aruba
    'smtp_host'   => 'smtps.aruba.it',
    'smtp_port'   => 465,
    'smtp_secure' => 'ssl',

    // Casella del dominio che invia i messaggi
    'smtp_username' => 'DA_COMPILARE@accademianauticapantarei.it',
    'smtp_password' => 'DA_COMPILARE',

    'from_email' => 'DA_COMPILARE@accademianauticapantarei.it',
    'from_name'  => 'Sito Accademia Nautica Panta Rei',

    // Destinatari delle richieste
    'to_email' => [
        ['email' => 'DA_COMPILARE', 'name' => 'Giordano Battistelli'],
    ],

    // Prefisso dell'oggetto; il corso scelto viene aggiunto in coda
    'subject' => 'Richiesta dal sito',

    // Mostrato all'utente se l'invio fallisce
    'contatto_alternativo' => '338 994 3245',

    // Secondi minimi tra apertura della pagina e invio (anti-bot)
    'min_secondi' => 3,

    // Newsletter: iscrizione diretta alla lista Mailjet
    // (Account -> REST API -> API Key Management; list_id: Contatti -> Liste)
    'mailjet' => [
        'api_key'    => 'DA_COMPILARE',
        'api_secret' => 'DA_COMPILARE',
        'list_id'    => 'DA_COMPILARE',
    ],
];
