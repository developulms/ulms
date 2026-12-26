<?php
if (!defined('WP_UNINSTALL_PLUGIN')) {
    exit;
}

// Preserve the non-secret site configuration to make accidental reinstall non-destructive.
// Remove plugin-owned user credentials and identity mappings on uninstall.
foreach ([
    'ulms_wp_oidc_subject',
    'ulms_wp_oidc_issuer',
    'ulms_wp_oidc_access_token',
    'ulms_wp_oidc_access_token_expires',
    'ulms_wp_tenant_id',
] as $meta_key) {
    delete_metadata('user', 0, $meta_key, '', true);
}

// Short-lived OIDC state transients expire automatically within ten minutes.
// No ULMS-side identity or academic records are changed by plugin uninstall.
