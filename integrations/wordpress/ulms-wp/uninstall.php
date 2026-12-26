<?php
if (!defined('WP_UNINSTALL_PLUGIN')) {
    exit;
}

// Preserve the non-secret site configuration to make accidental reinstall non-destructive.
// Remove plugin-owned user credentials and identity mappings on uninstall.
// This lookup runs only during uninstall to remove the hashed per-user identity registry.
// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
$ulms_wp_linked_users = get_users([
    'fields' => 'ID',
    'number' => -1,
    'meta_key' => 'ulms_wp_oidc_link_registry_key', // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key -- Uninstall-only cleanup of the hashed identity registry.
]);
foreach ($ulms_wp_linked_users as $ulms_wp_linked_user_id) {
    $ulms_wp_registry_key = (string) get_user_meta((int) $ulms_wp_linked_user_id, 'ulms_wp_oidc_link_registry_key', true);
    if ($ulms_wp_registry_key !== '' && (int) get_option($ulms_wp_registry_key, 0) === (int) $ulms_wp_linked_user_id) {
        delete_option($ulms_wp_registry_key);
    }
}
foreach ([
    'ulms_wp_oidc_subject',
    'ulms_wp_oidc_issuer',
    'ulms_wp_oidc_access_token',
    'ulms_wp_oidc_access_token_expires',
    'ulms_wp_tenant_id',
    'ulms_wp_oidc_link_registry_key',
] as $ulms_wp_meta_key) {
    delete_metadata('user', 0, $ulms_wp_meta_key, '', true);
}

// Short-lived OIDC state transients expire automatically within ten minutes.
// No ULMS-side identity or academic records are changed by plugin uninstall.
