<?php
declare(strict_types=1);

/*
 * Contact form gate for bobcooleyphoto.com (2027-01-02).
 *
 * The contact form posts here instead of to IO200's /listener/ContactRequest.php
 * (injections.js changes the form's action and adds a Cloudflare Turnstile widget).
 * This file checks the Turnstile answer with Cloudflare, removes it from the form
 * data so it doesn't end up in the email, then runs IO200's own ContactRequest.php
 * unchanged. IO200 updates can replace that file; this one is outside IO200's folders.
 *
 * listener/.htaccess refuses POSTs sent straight to ContactRequest.php, so the
 * Turnstile check can't be skipped. Running it from here (a PHP include) is not an
 * HTTP request, so that rule doesn't apply.
 *
 * The secret key arrives in turnstile-config.php, written at deploy time from the
 * TURNSTILE_SECRET_KEY repository secret (never in git). It is the same widget as
 * bobboTrade's gate.php. Without the file, every POST is refused.
 */

const LISTENER_FILE = __DIR__ . '/../listener/ContactRequest.php';
const TURNSTILE_CONFIG_FILE = __DIR__ . '/turnstile-config.php';
const ALLOWED_HOSTNAMES = ['bobcooleyphoto.com', 'www.bobcooleyphoto.com'];
const FAIL_MESSAGE = 'Please complete the human check and try again.';

$method = $_SERVER['REQUEST_METHOD'] ?? '';

// The theme fetches a timing token with GET ?getToken when the form loads. Pass it through.
if ($method === 'GET' && isset($_GET['getToken'])) {
    require LISTENER_FILE;
    exit;
}

if ($method !== 'POST') {
    http_response_code(405);
    header('Allow: POST');
    exit;
}

$token = (string) ($_POST['cf-turnstile-response'] ?? '');
unset($_POST['cf-turnstile-response'], $_REQUEST['cf-turnstile-response']);

$secret = load_turnstile_secret();
if ($secret === null || !verify_turnstile($token, $secret)) {
    http_response_code(400);
    header('Content-Type: application/json');
    header('Cache-Control: no-store');
    echo json_encode(['type' => 'error', 'message' => FAIL_MESSAGE]);
    exit;
}

require LISTENER_FILE;
exit;

function load_turnstile_secret(): ?string
{
    if (!is_file(TURNSTILE_CONFIG_FILE)) {
        return null;
    }
    $config = require TURNSTILE_CONFIG_FILE;
    $secret = is_array($config) ? ($config['secret'] ?? '') : '';
    return is_string($secret) && $secret !== '' ? $secret : null;
}

function verify_turnstile(string $token, string $secret): bool
{
    if ($token === '' || strlen($token) > 2048) {
        return false;
    }
    $fields = ['secret' => $secret, 'response' => $token];
    $ip = (string) ($_SERVER['HTTP_CF_CONNECTING_IP'] ?? '');
    if (filter_var($ip, FILTER_VALIDATE_IP)) {
        $fields['remoteip'] = $ip;
    }
    $ch = curl_init('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => http_build_query($fields),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 10,
    ]);
    $response = curl_exec($ch);
    $result = is_string($response) ? json_decode($response, true) : null;
    if (!is_array($result) || ($result['success'] ?? false) !== true) {
        return false;
    }
    // The widget is shared with bobboTrade and netactiv.com: only accept answers solved on this site.
    return in_array(strtolower((string) ($result['hostname'] ?? '')), ALLOWED_HOSTNAMES, true);
}
