<?php
/**
 * Gestione invio email dal form di contatto - Accademia Nautica Panta Rei
 *
 * Riceve i dati via POST (fetch dalle pagine statiche), li valida e invia l'email
 * con SMTP autenticato Aruba (PHPMailer). Se richiesto, iscrive alla newsletter Mailjet.
 * Le credenziali stanno in config.php, che NON va nel repository: copialo da
 * config.example.php e caricalo a mano sul server una volta sola.
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

function respond(bool $success, string $message): void
{
    echo json_encode(['success' => $success, 'message' => $message]);
    exit;
}

function sanitizeSingleLine(string $value): string
{
    return trim(str_replace(["\r", "\n"], ' ', $value));
}

/**
 * Iscrive un contatto alla lista Mailjet indicata in config.php.
 * Azione "addnoforce": aggiunge il contatto, ma non lo reiscrive se in passato
 * si era cancellato. Restituisce [riuscito, descrizione per l'email interna].
 */
function iscriviAMailjet(array $config, string $email, string $nome, array $proprieta = []): array
{
    $mj = (array) ($config['mailjet'] ?? []);
    $chiave = (string) ($mj['api_key'] ?? '');
    $segreto = (string) ($mj['api_secret'] ?? '');
    $lista = (string) ($mj['list_id'] ?? '');

    if ($chiave === '' || $segreto === '' || $lista === ''
        || $chiave === 'DA_COMPILARE' || $segreto === 'DA_COMPILARE' || $lista === 'DA_COMPILARE') {
        error_log('Mailjet non configurato: iscrizione newsletter saltata.');
        return [false, 'Mailjet non configurato, aggiungere il contatto a mano'];
    }
    if (!function_exists('curl_init')) {
        error_log('Mailjet: estensione cURL non disponibile.');
        return [false, 'cURL non disponibile sul server, aggiungere il contatto a mano'];
    }

    $chiama = function (array $props) use ($lista, $chiave, $segreto, $email, $nome): array {
        $dati = ['Email' => $email, 'Name' => $nome, 'Action' => 'addnoforce'];
        if (!empty($props)) {
            $dati['Properties'] = $props;
        }
        $ch = curl_init('https://api.mailjet.com/v3/REST/contactslist/' . rawurlencode($lista) . '/managecontact');
        curl_setopt_array($ch, [
            CURLOPT_POST           => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT        => 8,
            CURLOPT_USERPWD        => $chiave . ':' . $segreto,
            CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
            CURLOPT_POSTFIELDS     => json_encode($dati),
        ]);
        $risposta = curl_exec($ch);
        $codice = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $errore = curl_error($ch);
        curl_close($ch);
        return [$risposta !== false && $codice >= 200 && $codice < 300, $codice, $errore, $risposta];
    };

    [$ok, $codice, $errore, $risposta] = $chiama($proprieta);
    if ($ok) {
        return [true, 'iscritto su Mailjet' . (!empty($proprieta) ? ' con interesse e fonte' : '')];
    }

    // Se Mailjet rifiuta gli attributi (per esempio non ancora creati con
    // mailjet-setup.php), riprova senza: l'iscrizione non deve andare persa.
    if (!empty($proprieta) && $codice >= 400 && $codice < 500) {
        error_log("Mailjet: attributi rifiutati (HTTP {$codice}) " . (is_string($risposta) ? substr($risposta, 0, 300) : '') . ' - nuovo tentativo senza attributi');
        [$ok2, $codice2, $errore2, $risposta2] = $chiama([]);
        if ($ok2) {
            return [true, 'iscritto su Mailjet, ma SENZA interesse e fonte (creare gli attributi con mailjet-setup.php)'];
        }
        [$codice, $errore, $risposta] = [$codice2, $errore2, $risposta2];
    }

    error_log("Mailjet: iscrizione fallita (HTTP {$codice}) {$errore} " . (is_string($risposta) ? substr($risposta, 0, 300) : ''));
    return [false, "iscrizione su Mailjet NON riuscita (HTTP {$codice}), aggiungere il contatto a mano"];
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    respond(false, 'Metodo non consentito.');
}

require __DIR__ . '/lib/PHPMailer/Exception.php';
require __DIR__ . '/lib/PHPMailer/PHPMailer.php';
require __DIR__ . '/lib/PHPMailer/SMTP.php';

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception as PHPMailerException;

if (!is_file(__DIR__ . '/config.php')) {
    error_log('Form contatti Panta Rei: config.php mancante');
    respond(false, 'Il modulo non è ancora attivo. Chiamaci al 338 994 3245 o scrivi a segreteria@accademianauticapantarei.it.');
}
$config = require __DIR__ . '/config.php';

// Corsi selezionabili: il valore inviato deve essere una di queste chiavi.
$interessi = [
    'patente-entro-12-miglia' => 'Patente nautica entro 12 miglia',
    'patente-senza-limiti'    => 'Patente nautica senza limiti',
    'patente-individuale'     => 'Patente nautica individuale',
    'integrazione'            => 'Integrazione a senza limiti',
    'corso-vela'              => 'Corso di vela',
    'vela-altura'             => "Corsi di vela d'altura",
    'vacanze-vela'            => 'Vacanze a vela',
    'altro'                   => 'Altro',
];

// Attributo Mailjet (vero/falso) per ogni interesse: serve a scrivere, ad aprile
// e ottobre, solo a chi ha chiesto della patente, e così via.
// Gli attributi vanno creati una volta con mailjet-setup.php.
$attributiMailjet = [
    'patente-entro-12-miglia' => 'interesse_patente',
    'patente-senza-limiti'    => 'interesse_patente',
    'patente-individuale'     => 'interesse_patente',
    'integrazione'            => 'interesse_patente',
    'corso-vela'              => 'interesse_vela',
    'vela-altura'             => 'interesse_vela',
    'vacanze-vela'            => 'interesse_vacanze',
    'altro'                   => 'interesse_altro',
];

// --- Anti-spam 1: honeypot ---
// Campo nascosto: un utente reale non lo compila. Se arriva valorizzato
// rispondiamo "successo" senza inviare nulla, per non dare segnali al bot.
if (!empty($_POST['sito_web'] ?? '')) {
    respond(true, 'Messaggio inviato con successo.');
}

// --- Anti-spam 2: tempo minimo di compilazione ---
// Il campo "ts" è impostato dal JavaScript al caricamento della pagina
// (millisecondi). Un invio troppo rapido, o senza "ts", è quasi sempre un bot.
$ts = (int) ($_POST['ts'] ?? 0);
$minSecondi = (int) ($config['min_secondi'] ?? 3);
if ($ts <= 0 || (time() - intdiv($ts, 1000)) < $minSecondi) {
    respond(true, 'Messaggio inviato con successo.');
}

// --- Raccolta e validazione ---
$nome      = sanitizeSingleLine((string) ($_POST['nome'] ?? ''));
$email     = sanitizeSingleLine((string) ($_POST['email'] ?? ''));
$telefono  = sanitizeSingleLine((string) ($_POST['telefono'] ?? ''));
$interesse = (string) ($_POST['interesse'] ?? '');
$messaggio = trim((string) ($_POST['messaggio'] ?? ''));
$newsletter = (string) ($_POST['newsletter'] ?? '') === '1';

$errori = [];

if ($nome === '') {
    $errori[] = 'Il nome è obbligatorio.';
} elseif (mb_strlen($nome) > 150) {
    $errori[] = 'Il nome è troppo lungo.';
}

if ($email === '') {
    $errori[] = "L'email è obbligatoria.";
} elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $errori[] = "L'indirizzo email non è valido.";
}

if ($telefono !== '' && !preg_match('/^[0-9+()\s.\-\/]{6,30}$/', $telefono)) {
    $errori[] = 'Il numero di telefono non è valido.';
}

if (!array_key_exists($interesse, $interessi)) {
    $errori[] = 'Seleziona che cosa ti interessa.';
}

if (mb_strlen($messaggio) > 5000) {
    $errori[] = 'Il messaggio è troppo lungo (massimo 5000 caratteri).';
}

if (!empty($errori)) {
    respond(false, implode(' ', $errori));
}

// --- Newsletter (solo se l'utente ha spuntato la casella) ---
$rigaNewsletter = 'no';
if ($newsletter) {
    // Pagina da cui arriva la richiesta (solo il percorso, ripulito)
    $fonte = (string) parse_url((string) ($_SERVER['HTTP_REFERER'] ?? ''), PHP_URL_PATH);
    $fonte = substr(preg_replace('~[^a-z0-9/_-]~i', '', $fonte) ?? '', 0, 100);
    $proprieta = [
        $attributiMailjet[$interesse] => true,
        'fonte'          => $fonte !== '' ? $fonte : 'sconosciuta',
        'data_richiesta' => gmdate('Y-m-d\TH:i:s\Z'),
    ];
    [, $esitoNewsletter] = iscriviAMailjet($config, $email, $nome, $proprieta);
    $rigaNewsletter = 'sì, richiesta il ' . date('d/m/Y H:i') . ' (' . $esitoNewsletter . ')';
}

// --- Invio con PHPMailer ---
$destinatari = (array) $config['to_email'];
$mail = new PHPMailer(true);

try {
    $mail->isSMTP();
    $mail->Host       = $config['smtp_host'];
    $mail->Port       = $config['smtp_port'];
    $mail->SMTPSecure = $config['smtp_secure'];
    $mail->SMTPAuth   = true;
    $mail->Username   = $config['smtp_username'];
    $mail->Password   = $config['smtp_password'];
    $mail->CharSet    = 'UTF-8';

    $mail->setFrom($config['from_email'], $config['from_name']);
    foreach ($destinatari as $destinatario) {
        if (is_array($destinatario)) {
            $mail->addAddress($destinatario['email'], $destinatario['name'] ?? '');
        } else {
            $mail->addAddress($destinatario);
        }
    }
    // "Rispondi" arriva direttamente a chi ha scritto
    $mail->addReplyTo($email, $nome);

    $mail->Subject = $config['subject'] . ' - ' . $interessi[$interesse];
    $mail->isHTML(false);
    $mail->Body = "Nuova richiesta dal sito accademianauticapantarei.it\n\n"
        . "Nome: {$nome}\n"
        . "Email: {$email}\n"
        . 'Telefono: ' . ($telefono !== '' ? $telefono : '(non indicato)') . "\n"
        . "Interesse: {$interessi[$interesse]}\n"
        . "Iscrizione newsletter: {$rigaNewsletter}\n\n"
        . "Messaggio:\n" . ($messaggio !== '' ? $messaggio : '(nessun messaggio)') . "\n";

    $mail->send();

    respond(true, 'Grazie, abbiamo ricevuto la tua richiesta. Ti rispondiamo al più presto.');
} catch (PHPMailerException $e) {
    // Dettagli tecnici solo nel log del server, mai all'utente
    error_log('Errore invio email form contatto Panta Rei: ' . $mail->ErrorInfo);
    $alt = (string) ($config['contatto_alternativo'] ?? '');
    respond(false, 'Non siamo riusciti a inviare il modulo. Riprova più tardi' . ($alt !== '' ? " o contattaci: {$alt}." : '.'));
}
