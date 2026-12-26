<?php

if (!defined('ABSPATH') || !class_exists('ULMS_WP_Plugin') || !class_exists('ULMS_WP_OIDC_Client') || !class_exists('ULMS_WP_Standalone')) {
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
if (!shortcode_exists('ulms_notifications') || strpos(do_shortcode('[ulms_notifications]'), 'Sign in') === false) {
    throw new RuntimeException('Notifications shortcode was not registered or did not require WordPress login.');
}
if (!shortcode_exists('ulms_applicant_portal') || strpos(do_shortcode('[ulms_applicant_portal]'), 'Sign in') === false) {
    throw new RuntimeException('Applicant portal shortcode was not registered or did not require WordPress login.');
}

$plugin = new ULMS_WP_Plugin();
$clean = $plugin->sanitize_settings([
    'api_base_url' => 'https://example.com',
    'institution_name' => 'Example University',
    'institution_tagline' => 'One Connected University Ecosystem',
    'oidc_issuer' => 'http://127.0.0.1/issuer',
    'oidc_client_id' => 'public-client',
    'oidc_api_audience' => 'https://example.com',
]);
if ($clean['oidc_issuer'] !== '' || $clean['oidc_client_id'] !== 'public-client' || $clean['institution_tagline'] !== 'One Connected University Ecosystem') {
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
$captured_application = null;
$captured_notification_update = null;
$captured_preferences_update = null;
$session_mock = static function ($pre, $args, $url) use (&$captured_logout, &$captured_application, &$captured_notification_update, &$captured_preferences_update) {
    if (strpos($url, '/api/auth/session') !== false) {
        return [
            'headers' => [],
            'body' => wp_json_encode(['subjectId' => 'test-subject', 'tenantIds' => ['tenant-A', 'tenant-B']]),
            'response' => ['code' => 200, 'message' => 'OK'],
            'cookies' => [],
            'filename' => null,
        ];
    }
    if (strpos($url, '/api/v1/notifications/preferences/me') !== false) {
        if (($args['method'] ?? 'GET') === 'PUT') {
            $captured_preferences_update = ['args' => $args, 'url' => $url];
        }
        $body = [
            'preferences' => [
                'academic' => ['inApp' => true, 'email' => false, 'push' => false],
                'finance' => ['inApp' => true, 'email' => true, 'push' => false],
                'service' => ['inApp' => true, 'email' => false, 'push' => false],
                'system' => ['inApp' => true, 'email' => true, 'push' => false],
            ],
            'updatedAt' => '2026-12-01T10:00:00.000Z',
            'schemaVersion' => 1,
        ];
        return [
            'headers' => [],
            'body' => wp_json_encode($body),
            'response' => ['code' => 200, 'message' => 'OK'],
            'cookies' => [],
            'filename' => null,
        ];
    }
    if (strpos($url, '/api/v1/notifications/me') !== false && strpos($url, '/read') === false) {
        return [
            'headers' => [],
            'body' => wp_json_encode(['items' => [['notificationId' => '00000000-0000-4000-8000-000000000001', 'title' => '<script>alert(1)</script>', 'body' => 'Notice body', 'category' => 'academic', 'createdAt' => '2026-12-01T10:00:00.000Z', 'readAt' => null]], 'unreadCount' => 1, 'limit' => 20, 'nextCursor' => null]),
            'response' => ['code' => 200, 'message' => 'OK'],
            'cookies' => [],
            'filename' => null,
        ];
    }
    if (strpos($url, '/api/v1/notifications/me/') !== false && strpos($url, '/read') !== false) {
        $captured_notification_update = ['args' => $args, 'url' => $url];
        return [
            'headers' => [],
            'body' => wp_json_encode(['notificationId' => '00000000-0000-4000-8000-000000000001', 'readAt' => '2026-12-01T10:01:00.000Z', 'alreadyRead' => false]),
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
    if (strpos($url, '/api/v1/admissions/applications') !== false) {
        $captured_application = $args;
        return [
            'headers' => [],
            'body' => wp_json_encode(['id' => 'application-1', 'status' => 'submitted']),
            'response' => ['code' => 201, 'message' => 'Created'],
            'cookies' => [],
            'filename' => null,
        ];
    }
    return $pre;
};
add_filter('pre_http_request', $session_mock, 10, 3);
$api = new ULMS_WP_API_Client();
$session = $api->get_auth_session('https://example.com', 'synthetic-access-token');
$notifications = $api->get_v1('https://example.com', '/notifications/me', 'synthetic-access-token', 'tenant-A', ['limit' => 20]);
if (empty($notifications['ok']) || ($notifications['data']['unreadCount'] ?? 0) !== 1 || count($notifications['data']['items'] ?? []) !== 1) {
    throw new RuntimeException('Self-scoped institutional notifications were not retrieved.');
}
$marked_notification = $api->patch_notification_read('https://example.com', '00000000-0000-4000-8000-000000000001', 'synthetic-access-token', 'tenant-A');
if (empty($marked_notification['ok']) || empty($marked_notification['data']['readAt']) ||
    ($captured_notification_update['args']['method'] ?? '') !== 'PATCH' ||
    ($captured_notification_update['args']['headers']['X-Tenant-ID'] ?? '') !== 'tenant-A') {
    throw new RuntimeException('Self-scoped notification mark-as-read request failed or omitted tenant binding.');
}
$invalid_notification_update = $api->patch_notification_read('https://example.com', 'not-a-uuid', 'synthetic-access-token', 'tenant-A');
if (!empty($invalid_notification_update['ok'])) {
    throw new RuntimeException('Notification update accepted an invalid notification identifier.');
}
$preference_read = $api->get_v1('https://example.com', '/notifications/preferences/me', 'synthetic-access-token', 'tenant-A');
if (empty($preference_read['ok']) || ($preference_read['data']['preferences']['system']['inApp'] ?? false) !== true) {
    throw new RuntimeException('Self-scoped notification preferences could not be read.');
}
$preference_matrix = [
    'academic' => ['inApp' => true, 'email' => false, 'push' => false],
    'finance' => ['inApp' => true, 'email' => true, 'push' => false],
    'service' => ['inApp' => true, 'email' => false, 'push' => false],
    'system' => ['inApp' => true, 'email' => true, 'push' => false],
];
$preference_update = $api->put_notification_preferences('https://example.com', $preference_matrix, '2026-12-01T10:00:00.000Z', 'synthetic-access-token', 'tenant-A');
if (empty($preference_update['ok']) ||
    ($captured_preferences_update['args']['method'] ?? '') !== 'PUT' ||
    ($captured_preferences_update['args']['headers']['X-Tenant-ID'] ?? '') !== 'tenant-A' ||
    !str_contains((string) ($captured_preferences_update['args']['body'] ?? ''), 'expectedUpdatedAt')) {
    throw new RuntimeException('Notification preference update omitted tenant binding or optimistic concurrency.');
}
$invalid_preferences = $preference_matrix;
$invalid_preferences['system']['inApp'] = false;
if (!empty($api->put_notification_preferences('https://example.com', $invalid_preferences, null, 'synthetic-access-token', 'tenant-A')['ok'])) {
    throw new RuntimeException('Notification preference update allowed disabling essential system in-app notices.');
}
$render_notifications = new ReflectionMethod(ULMS_WP_Plugin::class, 'render_notifications_section');
$notifications_html = $render_notifications->invoke($plugin, $notifications);
if (strpos($notifications_html, '<script>') !== false || strpos($notifications_html, '&lt;script&gt;') === false || strpos($notifications_html, 'Unread') === false) {
    throw new RuntimeException('Notification content was not escaped or unread state was not rendered.');
}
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
$application = $api->post_v1('https://example.com', '/admissions/applications', 'synthetic-access-token', 'tenant-A', [
    'intakeId' => 'intake-1',
    'applicantName' => 'Ada Lovelace',
    'contactEmail' => 'ada@example.edu',
    'qualificationCode' => 'A_LEVEL',
    'qualificationScore' => 92.5,
]);
if (empty($application['ok']) || ($application['data']['status'] ?? '') !== 'submitted') {
    throw new RuntimeException('Authenticated admissions application submission did not complete.');
}
$application_headers = array_change_key_case($captured_application['headers'] ?? [], CASE_LOWER);
$application_body = json_decode((string) ($captured_application['body'] ?? ''), true);
if (($application_headers['x-tenant-id'] ?? '') !== 'tenant-A' ||
    ($application_headers['authorization'] ?? '') !== 'Bearer synthetic-access-token' ||
    isset($application_body['applicantSubjectId']) ||
    array_keys($application_body) !== ['intakeId', 'applicantName', 'contactEmail', 'qualificationCode', 'qualificationScore']) {
    throw new RuntimeException('Admissions submission did not enforce the expected payload and tenant boundary.');
}
$unsafe_application = $api->post_v1('https://example.com', '/admissions/applications', 'synthetic-access-token', 'tenant-A', [
    'intakeId' => 'intake-1', 'applicantName' => 'Ada Lovelace', 'contactEmail' => 'ada@example.edu',
    'qualificationCode' => 'A_LEVEL', 'qualificationScore' => 92.5, 'applicantSubjectId' => 'attacker',
]);
if (!empty($unsafe_application['ok'])) {
    throw new RuntimeException('Admissions transport accepted a caller-supplied applicant identity.');
}
remove_filter('pre_http_request', $session_mock, 10);

// Standalone publishing is available without any ULMS API settings or account link.
$standalone = new ULMS_WP_Standalone();
$standalone->register_content_types();
do_action('init');
foreach (['ulms_announcement', 'ulms_program', 'ulms_department', 'ulms_event'] as $type) {
    if (!post_type_exists($type)) {
        throw new RuntimeException('Standalone university content type was not registered: ' . $type);
    }
}
foreach (['ulms_faculty', 'ulms_program_level', 'ulms_event_category'] as $taxonomy) {
    if (!taxonomy_exists($taxonomy)) {
        throw new RuntimeException('Standalone university taxonomy was not registered: ' . $taxonomy);
    }
}
if (!wp_script_is('ulms-wp-blocks-editor', 'registered')) {
    throw new RuntimeException('Standalone Gutenberg editor script was not registered.');
}
if (!WP_Block_Type_Registry::get_instance()->is_registered('ulms/university-identity')) {
    throw new RuntimeException('University identity Gutenberg block was not registered.');
}
foreach (['ulms/university-announcements', 'ulms/academic-programmes', 'ulms/university-departments', 'ulms/university-events'] as $block_name) {
    if (!WP_Block_Type_Registry::get_instance()->is_registered($block_name)) {
        throw new RuntimeException('Standalone university Gutenberg block was not registered: ' . $block_name);
    }
}
$date_validator = new ReflectionMethod(ULMS_WP_Standalone::class, 'is_valid_event_datetime');
if (!$date_validator->invoke($standalone, '2028-02-29T10:30', '/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/D') ||
    $date_validator->invoke($standalone, '2027-02-29T10:30', '/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/D')) {
    throw new RuntimeException('Standalone event date validation accepted or rejected an incorrect calendar date.');
}
$range_validator = new ReflectionMethod(ULMS_WP_Standalone::class, 'is_valid_event_range');
$date_pattern = '/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}$/D';
if (!$range_validator->invoke($standalone, '2028-02-29T10:30', '2028-02-29T10:30', $date_pattern) ||
    !$range_validator->invoke($standalone, '2028-02-29T10:30', '2028-02-29T11:30', $date_pattern) ||
    $range_validator->invoke($standalone, '2028-02-29T10:30', '2028-02-29T09:30', $date_pattern) ||
    $range_validator->invoke($standalone, 'not-a-date', '2099-01-01T12:00', $date_pattern) ||
    $range_validator->invoke($standalone, '2028-02-29T10:30', '2027-02-28T12:00', $date_pattern)) {
    throw new RuntimeException('Standalone event date-range validation accepted an invalid or reversed range.');
}
foreach (['ulms_announcements', 'ulms_programs', 'ulms_departments', 'ulms_events'] as $shortcode) {
    if (!shortcode_exists($shortcode)) {
        throw new RuntimeException('Standalone university shortcode was not registered: ' . $shortcode);
    }
}
$announcement_id = wp_insert_post([
    'post_type' => 'ulms_announcement',
    'post_status' => 'publish',
    'post_title' => 'Standalone announcement test',
    'post_content' => 'Public university notice.',
]);
$program_id = wp_insert_post([
    'post_type' => 'ulms_program',
    'post_status' => 'publish',
    'post_title' => 'Bachelor of Test Studies',
    'post_content' => 'Programme description.',
]);
update_post_meta($program_id, '_ulms_wp_program_award', 'Bachelor of Science');
update_post_meta($program_id, '_ulms_wp_program_duration', '4 years');
update_post_meta($program_id, '_ulms_wp_program_mode', 'full_time');
$department_id = wp_insert_post([
    'post_type' => 'ulms_department',
    'post_status' => 'publish',
    'post_title' => 'Department of Testing',
]);
$event_id = wp_insert_post([
    'post_type' => 'ulms_event',
    'post_status' => 'publish',
    'post_title' => 'Future University Open Day',
]);
if (is_wp_error($announcement_id) || is_wp_error($program_id) || is_wp_error($department_id) || is_wp_error($event_id)) {
    throw new RuntimeException('Standalone content fixtures could not be created.');
}
update_option('ulms_wp_settings', $clean);
$identity_html = do_shortcode('[ulms_university]');
if (strpos($identity_html, 'Example University') === false || strpos($identity_html, 'One Connected University Ecosystem') === false) {
    throw new RuntimeException('Configured public university identity did not render correctly.');
}
update_post_meta($event_id, '_ulms_wp_event_start', '2099-01-01T10:00');
update_post_meta($event_id, '_ulms_wp_event_end', '2099-01-01T12:00');
update_post_meta($event_id, '_ulms_wp_event_venue', 'Main Campus');
$announcements_html = do_shortcode('[ulms_announcements]');
$programs_html = do_shortcode('[ulms_programs]');
$departments_html = do_shortcode('[ulms_departments]');
$events_html = do_shortcode('[ulms_events]');
if (strpos($announcements_html, 'Standalone announcement test') === false ||
    strpos($programs_html, 'Bachelor of Test Studies') === false ||
    strpos($programs_html, 'Bachelor of Science') === false ||
    strpos($programs_html, '4 years') === false ||
    strpos($programs_html, 'Full time') === false ||
    strpos($departments_html, 'Department of Testing') === false ||
    strpos($events_html, 'Future University Open Day') === false ||
    strpos($events_html, 'Main Campus') === false) {
    throw new RuntimeException('Standalone university publishing shortcodes did not render their published content.');
}
if (strpos($announcements_html, '<script>') !== false) {
    throw new RuntimeException('Standalone shortcode output contains unescaped script markup.');
}

echo "ULMS integration portal and standalone university publishing runtime tests passed.\n";
