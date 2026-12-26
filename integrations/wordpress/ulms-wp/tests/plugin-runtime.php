<?php

if (!defined('ABSPATH') || !class_exists('ULMS_WP_Plugin') || !class_exists('ULMS_WP_OIDC_Client')) {
    fwrite(STDERR, "ULMS University Gateway plugin classes are not loaded.\n");
    exit(1);
}

if (!shortcode_exists('ulms_portal')) {
    throw new RuntimeException('Institutional portal shortcode was not registered.');
}
$login_prompt = do_shortcode('[ulms_portal]');
if (strpos($login_prompt, 'Sign in') === false) {
    throw new RuntimeException('Unauthenticated portal did not require WordPress login.');
}
if (!shortcode_exists('ulms_student_portal') || strpos(do_shortcode('[ulms_student_portal]'), 'Sign in') === false) {
    throw new RuntimeException('Student portal shortcode was not registered or did not require WordPress login.');
}

$plugin = new ULMS_WP_Plugin();
$clean = $plugin->sanitize_settings([
    'api_base_url' => 'https://example.com',
    'institution_name' => 'Example University',
    'oidc_issuer' => 'http://127.0.0.1/issuer',
    'oidc_client_id' => 'public-client',
    'oidc_api_audience' => 'https://example.com',
]);
if ($clean['oidc_issuer'] !== '' || $clean['oidc_client_id'] !== 'public-client') {
    throw new RuntimeException('OIDC settings validation did not reject an unsafe issuer.');
}

$encrypt = new ReflectionMethod(ULMS_WP_Plugin::class, 'encrypt_token');
$decrypt = new ReflectionMethod(ULMS_WP_Plugin::class, 'decrypt_token');
$encrypted = $encrypt->invoke($plugin, 'synthetic-access-token');
if (!is_string($encrypted) || $encrypted === '' || $encrypted === 'synthetic-access-token') {
    throw new RuntimeException('Access token was not encrypted at rest.');
}
$decrypted = $decrypt->invoke($plugin, $encrypted);
if ($decrypted !== 'synthetic-access-token') {
    throw new RuntimeException('Encrypted access token could not be decrypted.');
}
if (get_option('ulms_wp_settings', []) && isset(get_option('ulms_wp_settings', [])['access_token'])) {
    throw new RuntimeException('Access token must not be stored in the shared plugin settings option.');
}

$captured_logout = null;
$session_mock = static function ($pre, $args, $url) use (&$captured_logout) {
    if (strpos($url, '/api/auth/session') !== false) {
        return [
            'headers' => [],
            'body' => wp_json_encode(['subjectId' => 'test-subject', 'tenantIds' => ['tenant-A', 'tenant-B']]),
            'response' => ['code' => 200, 'message' => 'OK'],
            'cookies' => [],
            'filename' => null,
        ];
    }
    if (strpos($url, '/api/auth/logout') !== false) {
        $captured_logout = $args;
        return [
            'headers' => [],
            'body' => wp_json_encode(['revoked' => true]),
            'response' => ['code' => 200, 'message' => 'OK'],
            'cookies' => [],
            'filename' => null,
        ];
    }
    return $pre;
};
add_filter('pre_http_request', $session_mock, 10, 3);
$api = new ULMS_WP_API_Client();
$session = $api->get_auth_session('https://example.com', 'synthetic-access-token');
if (empty($session['ok']) || ($session['data']['tenantIds'] ?? []) !== ['tenant-A', 'tenant-B']) {
    throw new RuntimeException('ULMS verified tenant memberships were not retrieved.');
}
if (!$api->revoke_session('https://example.com', 'synthetic-access-token')) {
    throw new RuntimeException('ULMS logout endpoint did not revoke the session.');
}
$logout_headers = array_change_key_case($captured_logout['headers'] ?? [], CASE_LOWER);
if (($logout_headers['authorization'] ?? '') !== 'Bearer synthetic-access-token' || isset($logout_headers['x-tenant-id'])) {
    throw new RuntimeException('ULMS logout request did not use the bearer token without an unnecessary tenant selector.');
}
remove_filter('pre_http_request', $session_mock, 10);

echo "ULMS WordPress portal access, issuer sanitization, AES-256-GCM token storage, membership discovery and token revocation runtime tests passed.\n";
