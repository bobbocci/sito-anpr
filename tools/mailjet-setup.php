<?php
/**
 * Da eseguire UNA SOLA VOLTA, da terminale (non serve caricarlo sul server):
 *   php mailjet-setup.php CHIAVE_API CHIAVE_SEGRETA
 *
 * Crea in Mailjet gli attributi dei contatti usati da invia-email.php.
 * Se un attributo esiste già, Mailjet risponde con un errore: si può ignorare.
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

if ($argc < 3) {
    fwrite(STDERR, "Uso: php mailjet-setup.php CHIAVE_API CHIAVE_SEGRETA\n");
    exit(1);
}
[$_, $key, $secret] = $argv;

$attributi = [
    ['interesse_patente', 'bool'],
    ['interesse_vela',    'bool'],
    ['interesse_vacanze', 'bool'],
    ['interesse_altro',   'bool'],
    ['fonte',             'str'],
    ['data_richiesta',    'datetime'],
];

foreach ($attributi as [$nome, $tipo]) {
    $ch = curl_init('https://api.mailjet.com/v3/REST/contactmetadata');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => json_encode(['Name' => $nome, 'Datatype' => $tipo, 'NameSpace' => 'static']),
        CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
        CURLOPT_USERPWD        => "{$key}:{$secret}",
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 10,
    ]);
    $risposta = curl_exec($ch);
    $codice   = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    echo str_pad($nome, 20) . ($codice === 201 ? "creato\n" : "HTTP {$codice}: {$risposta}\n");
}
