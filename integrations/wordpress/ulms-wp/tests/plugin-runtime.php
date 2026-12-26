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

$plugin = new ULMS_WP_Plugin();
$clean = $plugin->sanitize_settings([
    'api_base_url' => 'https://api.example.edu',
    'institution_name' => 'Example University',
    'oidc_issuer' => 'http://127.0.0.1/issuer',
    'oidc_client_id' => 'public-client',
    'oidc_api_audience' => 'https://api.example.edu',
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

echo "ULMS WordPress portal access, issuer sanitization and AES-256-GCM token-storage runtime tests passed.\n";
