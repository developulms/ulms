<?php
if (!defined('WP_UNINSTALL_PLUGIN')) {
    exit;
}

// Preserve the non-secret site configuration to make accidental reinstall non-destructive.
// Remove plugin-owned user credentials and identity mappings on uninstall.
$linked_users = get_users([
    'fields' => 'ID',
    'number' => -1,
    'meta_key' => 'ulms_wp_oidc_link_registry_key',
]);
foreach ($linked_users as $linked_user_id) {
    $registry_key = (string) get_user_meta((int) $linked_user_id, 'ulms_wp_oidc_link_registry_key', true);
    if ($registry_key !== '' && (int) get_option($registry_key, 0) === (int) $linked_user_id) {
        delete_option($registry_key);
    }
}
foreach ([
    'ulms_wp_oidc_subject',
    'ulms_wp_oidc_issuer',
    'ulms_wp_oidc_access_token',
    'ulms_wp_oidc_access_token_expires',
    'ulms_wp_tenant_id',
    'ulms_wp_oidc_link_registry_key',
] as $meta_key) {
    delete_metadata('user', 0, $meta_key, '', true);
}

// Short-lived OIDC state transients expire automatically within ten minutes.
// No ULMS-side identity or academic records are changed by plugin uninstall.
