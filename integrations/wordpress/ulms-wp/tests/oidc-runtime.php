<?php

if (!defined('ABSPATH') || !class_exists('ULMS_WP_OIDC_Client')) {
    fwrite(STDERR, "ULMS OIDC client is not loaded.\n");
    exit(1);
}
if (!function_exists('openssl_pkey_new')) {
    fwrite(STDERR, "OpenSSL is required for OIDC runtime tests.\n");
    exit(1);
}

function ulms_wp_test_b64url(string $value): string
{
    return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
}

function ulms_wp_test_jwt(array $claims, string $kid, $private_key): string
{
    $header = ulms_wp_test_b64url((string) wp_json_encode(['alg' => 'RS256', 'typ' => 'JWT', 'kid' => $kid]));
    $payload = ulms_wp_test_b64url((string) wp_json_encode($claims));
    $input = $header . '.' . $payload;
    if (!openssl_sign($input, $signature, $private_key, OPENSSL_ALGO_SHA256)) {
        throw new RuntimeException('Unable to sign test JWT.');
    }
    return $input . '.' . ulms_wp_test_b64url($signature);
}

$key = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_RSA, 'private_key_bits' => 2048]);
$details = openssl_pkey_get_details($key);
if (!$key || !is_array($details) || !isset($details['rsa']['n'], $details['rsa']['e'])) {
    throw new RuntimeException('Unable to create test RSA key.');
}
$kid = 'ulms-wp-test-key';
$issuer = 'https://example.com/realms/ulms';
$client_id = 'ulms-wordpress-public-client';
$audience = 'https://api.example.test';
$subject = 'test-institutional-subject';
$nonce = 'test-nonce-value';
$now = time();
$jwk = [
    'kty' => 'RSA',
    'use' => 'sig',
    'alg' => 'RS256',
    'kid' => $kid,
    'n' => ulms_wp_test_b64url($details['rsa']['n']),
    'e' => ulms_wp_test_b64url($details['rsa']['e']),
];
$metadata = [
    'issuer' => $issuer,
    'authorization_endpoint' => $issuer . '/protocol/openid-connect/auth',
    'token_endpoint' => $issuer . '/protocol/openid-connect/token',
    'jwks_uri' => $issuer . '/protocol/openid-connect/certs',
    'response_types_supported' => ['code'],
    'grant_types_supported' => ['authorization_code'],
    'code_challenge_methods_supported' => ['S256'],
];
$id_token = ulms_wp_test_jwt([
    'iss' => $issuer, 'aud' => $client_id, 'sub' => $subject, 'nonce' => $nonce,
    'iat' => $now, 'exp' => $now + 300,
], $kid, $key);
$access_token = ulms_wp_test_jwt([
    'iss' => $issuer, 'aud' => $audience, 'sub' => $subject, 'jti' => 'ulms-wp-test-jti',
    'iat' => $now, 'exp' => $now + 300,
], $kid, $key);

$mock = static function ($pre, $args, $url) use (&$metadata, &$jwk, &$id_token, &$access_token) {
    if (strpos($url, '/.well-known/openid-configuration') !== false) {
        $body = $metadata;
    } elseif (strpos($url, '/protocol/openid-connect/certs') !== false) {
        $body = ['keys' => [$jwk]];
    } elseif (strpos($url, '/protocol/openid-connect/token') !== false) {
        $body = ['token_type' => 'Bearer', 'expires_in' => 300, 'access_token' => $access_token, 'id_token' => $id_token];
    } else {
        return $pre;
    }
    return [
        'headers' => [],
        'body' => wp_json_encode($body),
        'response' => ['code' => 200, 'message' => 'OK'],
        'cookies' => [],
        'filename' => null,
    ];
};
add_filter('pre_http_request', $mock, 10, 3);

$client = new ULMS_WP_OIDC_Client();
$settings = [
    'oidc_issuer' => $issuer,
    'oidc_client_id' => $client_id,
    'oidc_api_audience' => $audience,
];
$redirect = 'https://wordpress.example.test/wp-admin/admin-post.php?action=ulms_wp_oidc_callback';
$verifier = str_repeat('v', 64);
$challenge = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');
$auth_url = $client->authorization_url($settings, 'test-state', $nonce, $challenge, $redirect);
parse_str((string) parse_url((string) $auth_url, PHP_URL_QUERY), $auth_query);
if (!is_string($auth_url) || ($auth_query['code_challenge_method'] ?? '') !== 'S256' ||
    ($auth_query['resource'] ?? '') !== $audience || ($auth_query['client_id'] ?? '') !== $client_id) {
    throw new RuntimeException('OIDC authorization request did not include PKCE S256 and API audience.');
}

$result = $client->exchange_code($settings, 'test-authorization-code', $verifier, $redirect, $nonce);
if (!is_array($result) || ($result['sub'] ?? '') !== $subject ||
    ($result['access_token'] ?? '') !== $access_token || ($result['expires_at'] ?? 0) <= time()) {
    throw new RuntimeException('OIDC code exchange or JWT validation failed.');
}

$wrong_nonce = $client->exchange_code($settings, 'test-authorization-code', $verifier, $redirect, 'wrong-nonce');
if ($wrong_nonce !== false) {
    throw new RuntimeException('OIDC callback accepted an invalid nonce.');
}

$original_id = $id_token;
$valid_at_hash = rtrim(strtr(base64_encode(substr(hash('sha256', $access_token, true), 0, 16)), '+/', '-_'), '=');
$id_token = ulms_wp_test_jwt([
    'iss' => $issuer, 'aud' => $client_id, 'sub' => $subject, 'nonce' => $nonce,
    'at_hash' => $valid_at_hash, 'iat' => $now, 'exp' => $now + 300,
], $kid, $key);
if ($client->exchange_code($settings, 'test-authorization-code', $verifier, $redirect, $nonce) === false) {
    throw new RuntimeException('OIDC callback rejected a valid access-token hash.');
}
$id_token = ulms_wp_test_jwt([
    'iss' => $issuer, 'aud' => $client_id, 'sub' => $subject, 'nonce' => $nonce,
    'at_hash' => 'invalid-at-hash', 'iat' => $now, 'exp' => $now + 300,
], $kid, $key);
if ($client->exchange_code($settings, 'test-authorization-code', $verifier, $redirect, $nonce) !== false) {
    throw new RuntimeException('OIDC callback accepted an invalid access-token hash.');
}
$id_token = $original_id;
$id_token = ulms_wp_test_jwt([
    'iss' => 'https://attacker.example.test/issuer', 'aud' => $client_id, 'sub' => $subject, 'nonce' => $nonce,
    'iat' => $now, 'exp' => $now + 300,
], $kid, $key);
if ($client->exchange_code($settings, 'test-authorization-code', $verifier, $redirect, $nonce) !== false) {
    throw new RuntimeException('OIDC callback accepted an ID token from the wrong issuer.');
}
$id_token = ulms_wp_test_jwt([
    'iss' => $issuer, 'aud' => 'wrong-client', 'sub' => $subject, 'nonce' => $nonce,
    'iat' => $now, 'exp' => $now + 300,
], $kid, $key);
if ($client->exchange_code($settings, 'test-authorization-code', $verifier, $redirect, $nonce) !== false) {
    throw new RuntimeException('OIDC callback accepted an ID token for the wrong client audience.');
}
$id_token = ulms_wp_test_jwt([
    'iss' => $issuer, 'aud' => $client_id, 'sub' => $subject, 'nonce' => $nonce,
    'iat' => $now - 7200, 'exp' => $now - 3600,
], $kid, $key);
if ($client->exchange_code($settings, 'test-authorization-code', $verifier, $redirect, $nonce) !== false) {
    throw new RuntimeException('OIDC callback accepted an expired ID token.');
}
$attacker_key = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_RSA, 'private_key_bits' => 2048]);
$id_token = ulms_wp_test_jwt([
    'iss' => $issuer, 'aud' => $client_id, 'sub' => $subject, 'nonce' => $nonce,
    'iat' => $now, 'exp' => $now + 300,
], $kid, $attacker_key);
if ($client->exchange_code($settings, 'test-authorization-code', $verifier, $redirect, $nonce) !== false) {
    throw new RuntimeException('OIDC callback accepted an ID token with an invalid JWKS signature.');
}
$id_token = $original_id;

$original_access = $access_token;
$access_token = ulms_wp_test_jwt([
    'iss' => $issuer, 'aud' => $audience, 'sub' => 'different-subject', 'jti' => 'wrong-subject-jti',
    'iat' => $now, 'exp' => $now + 300,
], $kid, $key);
$mismatched = $client->exchange_code($settings, 'test-authorization-code', $verifier, $redirect, $nonce);
if ($mismatched !== false) {
    throw new RuntimeException('OIDC flow accepted an access token for a different subject.');
}
$access_token = $original_access;

remove_filter('pre_http_request', $mock, 10);
echo "ULMS OIDC PKCE, discovery, issuer, audience, expiry, JWKS signature, nonce and subject-binding runtime tests passed.\n";
