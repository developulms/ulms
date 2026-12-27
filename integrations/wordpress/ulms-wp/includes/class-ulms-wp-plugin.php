<?php

if (!defined('ABSPATH')) {
    exit;
}

final class ULMS_WP_Plugin
{
    private const OPTION = 'ulms_wp_settings';
    private const SUBJECT_META = 'ulms_wp_oidc_subject';
    private const ISSUER_META = 'ulms_wp_oidc_issuer';
    private const TOKEN_META = 'ulms_wp_oidc_access_token';
    private const TOKEN_EXPIRY_META = 'ulms_wp_oidc_access_token_expires';
    private const TENANT_META = 'ulms_wp_tenant_id';
    private const LINK_REGISTRY_META = 'ulms_wp_oidc_link_registry_key';
    private const STATE_COOKIE = 'ulms_wp_oidc_state';

    public function register(): void
    {
        add_action('admin_menu', [$this, 'register_admin_page']);
        add_action('admin_init', [$this, 'register_settings']);
        add_action('admin_init', [$this, 'add_privacy_policy_content']);
        add_filter('wp_privacy_personal_data_exporters', [$this, 'register_privacy_exporter']);
        add_filter('wp_privacy_personal_data_erasers', [$this, 'register_privacy_eraser']);
        add_action('admin_post_ulms_wp_check_connection', [$this, 'handle_connection_check']);
        add_action('admin_post_ulms_wp_oidc_start', [$this, 'handle_oidc_start']);
        add_action('admin_post_ulms_wp_oidc_callback', [$this, 'handle_oidc_callback']);
        add_action('admin_post_ulms_wp_oidc_unlink', [$this, 'handle_oidc_unlink']);
        add_action('admin_post_ulms_wp_set_tenant', [$this, 'handle_set_tenant']);
        add_action('admin_post_ulms_wp_submit_application', [$this, 'handle_admissions_application']);
        add_action('admin_post_ulms_wp_mark_notification_read', [$this, 'handle_mark_notification_read']);
        add_action('admin_post_ulms_wp_save_notification_preferences', [$this, 'handle_save_notification_preferences']);
        add_action('wp_logout', [$this, 'handle_wordpress_logout'], 10, 1);
        add_action('delete_user', [$this, 'handle_wordpress_user_deletion'], 10, 1);
        add_action('wpmu_delete_user', [$this, 'handle_wordpress_user_deletion'], 10, 1);
        add_action('template_redirect', [$this, 'disable_portal_page_cache'], 0);
        add_shortcode('ulms_university', [$this, 'render_university_shortcode']);
        add_shortcode('ulms_portal', [$this, 'render_portal_shortcode']);
        add_shortcode('ulms_student_portal', [$this, 'render_student_portal_shortcode']);
        add_shortcode('ulms_applicant_portal', [$this, 'render_applicant_portal_shortcode']);
        add_shortcode('ulms_notifications', [$this, 'render_notifications_shortcode']);
        add_shortcode('ulms_notification_preferences', [$this, 'render_notification_preferences_shortcode']);
    }

    public function disable_portal_page_cache(): void
    {
        if (!is_singular()) {
            return;
        }
        $post = get_post();
        if (!$post || !is_string($post->post_content)) {
            return;
        }
        foreach (['ulms_portal', 'ulms_student_portal', 'ulms_applicant_portal', 'ulms_notifications', 'ulms_notification_preferences'] as $shortcode) {
            if (has_shortcode($post->post_content, $shortcode)) {
                if (!defined('DONOTCACHEPAGE')) {
                    // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedConstantFound -- Standard opt-out constant recognized by full-page cache plugins.
                    define('DONOTCACHEPAGE', true);
                }
                nocache_headers();
                return;
            }
        }
    }

    public function register_admin_page(): void
    {
        add_options_page(
            __('ULMS University Gateway', 'ulms-university-gateway'),
            __('ULMS University Gateway', 'ulms-university-gateway'),
            'manage_options',
            'ulms-university-gateway',
            [$this, 'render_settings_page']
        );
    }

    public function register_settings(): void
    {
        register_setting('ulms_wp_settings_group', self::OPTION, [
            'type' => 'array',
            'sanitize_callback' => [$this, 'sanitize_settings'],
            'default' => [
                'api_base_url' => '',
                'institution_name' => '',
                'institution_tagline' => '',
                'oidc_issuer' => '',
                'oidc_client_id' => '',
                'oidc_api_audience' => '',
            ],
        ]);
    }

    /**
     * @param mixed $input
     * @return array{api_base_url: string, institution_name: string, institution_tagline: string, oidc_issuer: string, oidc_client_id: string, oidc_api_audience: string}
     */
    public function sanitize_settings($input): array
    {
        $input = is_array($input) ? $input : [];
        $client = new ULMS_WP_API_Client();
        $oidc = new ULMS_WP_OIDC_Client();
        $raw_url = isset($input['api_base_url']) && is_string($input['api_base_url']) ? $input['api_base_url'] : '';
        $raw_issuer = isset($input['oidc_issuer']) && is_string($input['oidc_issuer']) ? $input['oidc_issuer'] : '';
        $client_id = isset($input['oidc_client_id']) && is_string($input['oidc_client_id'])
            ? sanitize_text_field($input['oidc_client_id'])
            : '';

        return [
            'api_base_url' => $client->normalize_base_url($raw_url) ?: '',
            'institution_name' => isset($input['institution_name']) && is_string($input['institution_name'])
                ? substr(sanitize_text_field($input['institution_name']), 0, 180)
                : '',
            'institution_tagline' => isset($input['institution_tagline']) && is_string($input['institution_tagline'])
                ? substr(sanitize_text_field($input['institution_tagline']), 0, 240)
                : '',
            'oidc_issuer' => $oidc->normalize_issuer($raw_issuer) ?: '',
            'oidc_client_id' => strlen($client_id) <= 512 ? $client_id : '',
            'oidc_api_audience' => isset($input['oidc_api_audience']) && is_string($input['oidc_api_audience'])
                ? substr(sanitize_text_field($input['oidc_api_audience']), 0, 512)
                : '',
        ];
    }

    private function callback_url(): string
    {
        return admin_url('admin-post.php?action=ulms_wp_oidc_callback', 'https');
    }

    private function settings(): array
    {
        $settings = get_option(self::OPTION, []);
        return is_array($settings) ? $settings : [];
    }

    public function handle_connection_check(): void
    {
        if (!current_user_can('manage_options')) {
            wp_die(esc_html__('You are not allowed to perform this action.', 'ulms-university-gateway'));
        }
        check_admin_referer('ulms_wp_check_connection');

        $settings = $this->settings();
        $url = isset($settings['api_base_url']) ? (string) $settings['api_base_url'] : '';
        $result = (new ULMS_WP_API_Client())->check_liveness($url);
        set_transient('ulms_wp_connection_result', $result, 60);

        wp_safe_redirect(add_query_arg(['page' => 'ulms-university-gateway'], admin_url('options-general.php')));
        exit;
    }

    /**
     * Start a user-bound institutional account link using OIDC Authorization Code + PKCE.
     */
    public function handle_oidc_start(): void
    {
        if (!is_user_logged_in() || !current_user_can('read')) {
            wp_die(esc_html__('Sign in to WordPress before linking an institutional account.', 'ulms-university-gateway'));
        }
        if (wp_parse_url(home_url(), PHP_URL_SCHEME) !== 'https') {
            wp_die(esc_html__('Institutional sign-in requires this WordPress website to use HTTPS.', 'ulms-university-gateway'));
        }
        check_admin_referer('ulms_wp_oidc_start');

        $settings = $this->settings();
        $state = $this->random_token(32);
        $nonce = $this->random_token(32);
        $verifier = $this->random_token(48);
        $encrypted_verifier = $this->encrypt_token($verifier);
        if ($encrypted_verifier === '') {
            wp_die(esc_html__('Secure institutional sign-in could not be initialized on this server.', 'ulms-university-gateway'));
        }
        $challenge = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');
        $redirect_uri = $this->callback_url();
        $url = (new ULMS_WP_OIDC_Client())->authorization_url($settings, $state, $nonce, $challenge, $redirect_uri);
        if ($url === false) {
            wp_die(esc_html__('Institutional sign-in is not configured or the identity provider metadata is invalid.', 'ulms-university-gateway'));
        }

        $return_url = wp_validate_redirect(wp_get_referer() ?: home_url('/'), home_url('/'));
        set_transient('ulms_wp_oidc_state_' . hash('sha256', $state), [
            'nonce' => $nonce,
            'verifier' => $encrypted_verifier,
            'user_id' => get_current_user_id(),
            'redirect_uri' => $redirect_uri,
            'return_url' => $return_url,
            'created_at' => time(),
        ], 600);

        $this->set_state_cookie($state, time() + 600);
        // Allow only the exact HTTPS host returned by validated OIDC discovery metadata.
        $authorization_host = wp_parse_url($url, PHP_URL_HOST);
        if (!is_string($authorization_host) || $authorization_host === '') {
            wp_die(esc_html__('The identity provider authorization host is invalid.', 'ulms-university-gateway'));
        }
        $allow_authorization_host = static function (array $hosts) use ($authorization_host): array {
            $hosts[] = $authorization_host;
            return array_values(array_unique($hosts));
        };
        add_filter('allowed_redirect_hosts', $allow_authorization_host);
        $redirected = wp_safe_redirect($url, 302, 'ULMS University Gateway');
        remove_filter('allowed_redirect_hosts', $allow_authorization_host);
        if (!$redirected) {
            wp_die(esc_html__('The identity provider redirect could not be started.', 'ulms-university-gateway'));
        }
        exit;
    }

    /**
     * Complete the OIDC callback. The callback is accepted only in the same
     * authenticated WordPress user session that initiated the link.
     */
    // OAuth callbacks are protected by the one-time OIDC state, PKCE verifier, nonce, and signed-token checks.
    // phpcs:disable WordPress.Security.NonceVerification.Recommended, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
    public function handle_oidc_callback(): void
    {
        if (!is_user_logged_in() || !current_user_can('read')) {
            wp_die(esc_html__('Your WordPress session expired. Sign in again and restart institutional linking.', 'ulms-university-gateway'));
        }

        $state = isset($_GET['state']) && is_string($_GET['state']) ? sanitize_text_field(wp_unslash($_GET['state'])) : '';
        $code = isset($_GET['code']) && is_string($_GET['code']) ? wp_unslash($_GET['code']) : '';
        $cookie_state = isset($_COOKIE[self::STATE_COOKIE]) && is_string($_COOKIE[self::STATE_COOKIE])
            ? wp_unslash($_COOKIE[self::STATE_COOKIE])
            : '';
        $transient_key = 'ulms_wp_oidc_state_' . hash('sha256', $state);
        $record = $state !== '' ? get_transient($transient_key) : false;
        delete_transient($transient_key);
        $this->clear_state_cookie();

        if ($state === '' || $cookie_state === '' || !hash_equals($state, $cookie_state) ||
            !is_array($record) || (int) ($record['user_id'] ?? 0) !== get_current_user_id() ||
            time() - (int) ($record['created_at'] ?? 0) > 600 ||
            isset($_GET['error']) || $code === '') {
            wp_die(esc_html__('Institutional sign-in could not be verified. Restart the linking process.', 'ulms-university-gateway'));
        }

        $tokens = (new ULMS_WP_OIDC_Client())->exchange_code(
            $this->settings(),
            $code,
            $this->decrypt_token((string) ($record['verifier'] ?? '')) ?: '',
            (string) ($record['redirect_uri'] ?? ''),
            (string) ($record['nonce'] ?? '')
        );
        if ($tokens === false) {
            wp_die(esc_html__('The identity provider response could not be verified. No account was linked.', 'ulms-university-gateway'));
        }

        $user_id = get_current_user_id();
        $settings = $this->settings();
        $issuer = (string) ($settings['oidc_issuer'] ?? '');
        $existing_subject = (string) get_user_meta($user_id, self::SUBJECT_META, true);
        $existing_issuer = (string) get_user_meta($user_id, self::ISSUER_META, true);
        if ($existing_subject !== '' && ($existing_subject !== $tokens['sub'] || $existing_issuer !== $issuer)) {
            wp_die(esc_html__('This WordPress account is already linked to another institutional identity. Unlink it first.', 'ulms-university-gateway'));
        }

        $encrypted_access_token = $this->encrypt_token($tokens['access_token']);
        if ($encrypted_access_token === '') {
            wp_die(esc_html__('The institutional session could not be stored securely. No account was linked.', 'ulms-university-gateway'));
        }
        // Reserve the issuer/subject mapping atomically via WordPress's unique option_name index.
        $registry_key = 'ulms_wp_oidc_link_' . hash('sha256', $issuer . "\0" . $tokens['sub']);
        $registry_owner = get_option($registry_key, false);
        if ($registry_owner === false) {
            add_option($registry_key, $user_id, '', false);
            $registry_owner = get_option($registry_key, false);
        }
        if ((int) $registry_owner !== $user_id) {
            wp_die(esc_html__('This institutional identity is already linked to another WordPress account.', 'ulms-university-gateway'));
        }
        update_user_meta($user_id, self::LINK_REGISTRY_META, $registry_key);
        $this->revoke_user_token($user_id);
        update_user_meta($user_id, self::SUBJECT_META, $tokens['sub']);
        update_user_meta($user_id, self::ISSUER_META, $issuer);
        update_user_meta($user_id, self::TOKEN_META, $encrypted_access_token);
        update_user_meta($user_id, self::TOKEN_EXPIRY_META, (int) $tokens['expires_at']);
        $return_url = isset($record['return_url']) ? wp_validate_redirect((string) $record['return_url'], home_url('/')) : home_url('/');
        wp_safe_redirect($return_url);
        exit;
    }

    // phpcs:enable WordPress.Security.NonceVerification.Recommended, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized

    public function handle_oidc_unlink(): void
    {
        if (!is_user_logged_in() || !current_user_can('read')) {
            wp_die(esc_html__('Sign in to manage your linked institutional account.', 'ulms-university-gateway'));
        }
        check_admin_referer('ulms_wp_oidc_unlink');
        $user_id = get_current_user_id();
        $this->revoke_user_token($user_id);
        $registry_key = (string) get_user_meta($user_id, self::LINK_REGISTRY_META, true);
        if ($registry_key !== '' && (int) get_option($registry_key, 0) === $user_id) {
            delete_option($registry_key);
        }
        delete_user_meta($user_id, self::LINK_REGISTRY_META);
        delete_user_meta($user_id, self::SUBJECT_META);
        delete_user_meta($user_id, self::ISSUER_META);
        delete_user_meta($user_id, self::TOKEN_META);
        delete_user_meta($user_id, self::TOKEN_EXPIRY_META);
        delete_user_meta($user_id, self::TENANT_META);
        wp_safe_redirect(wp_validate_redirect(wp_get_referer() ?: home_url('/'), home_url('/')));
        exit;
    }

    public function handle_set_tenant(): void
    {
        if (!is_user_logged_in() || !current_user_can('read')) {
            wp_die(esc_html__('Sign in to select your institutional workspace.', 'ulms-university-gateway'));
        }
        check_admin_referer('ulms_wp_set_tenant');
        $user_id = get_current_user_id();
        $token = $this->get_access_token($user_id);
        if ($token === false) {
            wp_die(esc_html__('Link a valid institutional account before selecting a workspace.', 'ulms-university-gateway'));
        }
        $tenant_id = isset($_POST['tenant_id']) && is_string($_POST['tenant_id'])
            ? trim(sanitize_text_field(wp_unslash($_POST['tenant_id'])))
            : '';
        if (!preg_match('/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/D', $tenant_id)) {
            wp_die(esc_html__('Select a valid institution workspace.', 'ulms-university-gateway'));
        }
        $settings = $this->settings();
        $session = (new ULMS_WP_API_Client())->get_auth_session((string) ($settings['api_base_url'] ?? ''), $token);
        if (empty($session['ok']) || ($session['data']['subjectId'] ?? '') !== (string) get_user_meta($user_id, self::SUBJECT_META, true) || !in_array($tenant_id, $session['data']['tenantIds'] ?? [], true)) {
            wp_die(esc_html__('The selected workspace is not in your verified ULMS membership list.', 'ulms-university-gateway'));
        }
        update_user_meta($user_id, self::TENANT_META, $tenant_id);
        wp_safe_redirect(wp_validate_redirect(wp_get_referer() ?: home_url('/'), home_url('/')));
        exit;
    }

    public function handle_admissions_application(): void
    {
        if (!is_user_logged_in() || !current_user_can('read')) {
            wp_die(esc_html__('Sign in before submitting an admissions application.', 'ulms-university-gateway'));
        }
        check_admin_referer('ulms_wp_submit_application');
        $confirmation = isset($_POST['confirm_details']) && is_string($_POST['confirm_details'])
            ? sanitize_text_field(wp_unslash($_POST['confirm_details']))
            : '';
        $confirmed = $confirmation === '1';
        if (!$confirmed) {
            wp_die(esc_html__('Confirm that the application details are accurate before submitting.', 'ulms-university-gateway'));
        }
        $user_id = get_current_user_id();
        $token = $this->get_access_token($user_id);
        $settings = $this->settings();
        $tenant_id = (string) get_user_meta($user_id, self::TENANT_META, true);
        $session = $token !== false
            ? (new ULMS_WP_API_Client())->get_auth_session((string) ($settings['api_base_url'] ?? ''), $token)
            : ['ok' => false];
        $subject = (string) get_user_meta($user_id, self::SUBJECT_META, true);
        if ($token === false || empty($session['ok']) ||
            ($session['data']['subjectId'] ?? '') !== $subject ||
            !in_array($tenant_id, $session['data']['tenantIds'] ?? [], true)) {
            wp_die(esc_html__('Your institutional identity or selected workspace could not be verified. Reconnect and try again.', 'ulms-university-gateway'));
        }

        $raw_score = isset($_POST['qualification_score']) && is_string($_POST['qualification_score'])
            ? trim(sanitize_text_field(wp_unslash($_POST['qualification_score'])))
            : '';
        $score = preg_match('/^(?:[0-9]{1,3})(?:\\.[0-9]{1,2})?$/D', $raw_score) ? (float) $raw_score : -1;
        $input = [
            'intakeId' => isset($_POST['intake_id']) && is_string($_POST['intake_id']) ? sanitize_text_field(wp_unslash($_POST['intake_id'])) : '',
            'applicantName' => isset($_POST['applicant_name']) && is_string($_POST['applicant_name']) ? sanitize_text_field(wp_unslash($_POST['applicant_name'])) : '',
            'contactEmail' => isset($_POST['contact_email']) && is_string($_POST['contact_email']) ? sanitize_email(wp_unslash($_POST['contact_email'])) : '',
            'qualificationCode' => isset($_POST['qualification_code']) && is_string($_POST['qualification_code']) ? strtoupper(sanitize_text_field(wp_unslash($_POST['qualification_code']))) : '',
            'qualificationScore' => $score,
        ];
        $result = (new ULMS_WP_API_Client())->post_v1(
            (string) ($settings['api_base_url'] ?? ''),
            '/admissions/applications',
            $token,
            $tenant_id,
            $input
        );
        set_transient('ulms_wp_admissions_result_' . $user_id, [
            'ok' => !empty($result['ok']),
            'message' => (string) ($result['message'] ?? __('The admissions application could not be submitted.', 'ulms-university-gateway')),
        ], 90);
        wp_safe_redirect(wp_validate_redirect(wp_get_referer() ?: home_url('/'), home_url('/')));
        exit;
    }

    public function handle_mark_notification_read(): void
    {
        if (!is_user_logged_in() || !current_user_can('read')) {
            wp_die(esc_html__('Sign in to update your institutional notifications.', 'ulms-university-gateway'));
        }
        $notification_id = isset($_POST['notification_id']) && is_string($_POST['notification_id'])
            ? sanitize_text_field(wp_unslash($_POST['notification_id']))
            : '';
        if (!preg_match('/^[0-9a-f-]{36}$/iD', $notification_id)) {
            wp_die(esc_html__('The notification identifier is invalid.', 'ulms-university-gateway'));
        }
        check_admin_referer('ulms_wp_mark_notification_read_' . $notification_id);
        $user_id = get_current_user_id();
        $subject = (string) get_user_meta($user_id, self::SUBJECT_META, true);
        $issuer = (string) get_user_meta($user_id, self::ISSUER_META, true);
        $settings = $this->settings();
        if ($subject === '' || $issuer !== (string) ($settings['oidc_issuer'] ?? '')) {
            wp_die(esc_html__('Link your institutional account before updating notifications.', 'ulms-university-gateway'));
        }
        $token = $this->get_access_token($user_id);
        if ($token === false) {
            wp_die(esc_html__('Your institutional session expired. Reconnect and try again.', 'ulms-university-gateway'));
        }
        $api = new ULMS_WP_API_Client();
        $base_url = (string) ($settings['api_base_url'] ?? '');
        $session = $api->get_auth_session($base_url, $token);
        $tenant_id = (string) get_user_meta($user_id, self::TENANT_META, true);
        if (empty($session['ok']) || ($session['data']['subjectId'] ?? '') !== $subject ||
            !is_array($session['data']['tenantIds'] ?? null) ||
            !in_array($tenant_id, $session['data']['tenantIds'], true)) {
            wp_die(esc_html__('ULMS could not verify your current institutional workspace.', 'ulms-university-gateway'));
        }
        $result = $api->patch_notification_read($base_url, $notification_id, $token, $tenant_id);
        set_transient('ulms_wp_notification_update_' . $user_id, [
            'ok' => !empty($result['ok']),
            'message' => (string) ($result['message'] ?? __('The notification could not be updated.', 'ulms-university-gateway')),
        ], 90);
        wp_safe_redirect(wp_validate_redirect(wp_get_referer() ?: home_url('/'), home_url('/')));
        exit;
    }

    public function add_privacy_policy_content(): void
    {
        if (!function_exists('wp_add_privacy_policy_content')) {
            return;
        }
        $content = '<p>' . esc_html__(
            'When a user links an institutional account, this plugin stores the OIDC issuer and subject identifier, a selected institution workspace identifier, and a short-lived access token encrypted with AES-256-GCM using the site authentication salt. The access token is used only for server-side requests to the configured ULMS API. The plugin does not store a client secret or refresh token and does not cache academic API responses. Applicant name, contact email and qualification details entered in the applicant portal are transmitted to ULMS for application processing and are not retained by this plugin after the request. Users can unlink their institutional account from the portal; uninstalling the plugin removes its user identity and token metadata. Changing WordPress authentication salts requires users to reconnect.',
            'ulms-university-gateway'
        ) . '</p>';
        wp_add_privacy_policy_content('ULMS University Gateway', $content);
    }

    public function register_privacy_exporter(array $exporters): array
    {
        $exporters['ulms-university-gateway'] = [
            'exporter_friendly_name' => __('ULMS University Gateway institutional link', 'ulms-university-gateway'),
            'callback' => [$this, 'export_personal_data'],
        ];
        return $exporters;
    }

    public function register_privacy_eraser(array $erasers): array
    {
        $erasers['ulms-university-gateway'] = [
            'eraser_friendly_name' => __('ULMS University Gateway institutional link', 'ulms-university-gateway'),
            'callback' => [$this, 'erase_personal_data'],
        ];
        return $erasers;
    }

    /**
     * @return array{data: array<int, array{name: string, value: string}>, done: bool}
     */
    public function export_personal_data(string $email_address, int $page = 1): array
    {
        $user = get_user_by('email', $email_address);
        if (!$user || $page > 1) {
            return ['data' => [], 'done' => true];
        }
        $user_id = (int) $user->ID;
        $data = [];
        $issuer = (string) get_user_meta($user_id, self::ISSUER_META, true);
        $subject = (string) get_user_meta($user_id, self::SUBJECT_META, true);
        $tenant = (string) get_user_meta($user_id, self::TENANT_META, true);
        if ($issuer !== '') {
            $data[] = ['name' => __('Institutional identity provider', 'ulms-university-gateway'), 'value' => $issuer];
        }
        if ($subject !== '') {
            $data[] = ['name' => __('Institutional subject identifier', 'ulms-university-gateway'), 'value' => $subject];
        }
        if ($tenant !== '') {
            $data[] = ['name' => __('Selected institution workspace', 'ulms-university-gateway'), 'value' => $tenant];
        }
        if (get_user_meta($user_id, self::TOKEN_META, true) !== '') {
            $data[] = ['name' => __('Encrypted institutional access token', 'ulms-university-gateway'), 'value' => __('A short-lived token is stored encrypted and is not included in this export.', 'ulms-university-gateway')];
        }
        return ['data' => $data, 'done' => true];
    }

    /**
     * @return array{items_removed: bool, items_retained: bool, messages: array<int, string>, done: bool}
     */
    public function erase_personal_data(string $email_address, int $page = 1): array
    {
        $user = get_user_by('email', $email_address);
        if (!$user || $page > 1) {
            return ['items_removed' => false, 'items_retained' => false, 'messages' => [], 'done' => true];
        }
        $user_id = (int) $user->ID;
        $this->revoke_user_token($user_id);
        delete_transient('ulms_wp_admissions_result_' . $user_id);
        $registry_key = (string) get_user_meta($user_id, self::LINK_REGISTRY_META, true);
        if ($registry_key !== '' && (int) get_option($registry_key, 0) === $user_id) {
            delete_option($registry_key);
        }
        foreach ([self::LINK_REGISTRY_META, self::SUBJECT_META, self::ISSUER_META, self::TOKEN_META, self::TOKEN_EXPIRY_META, self::TENANT_META] as $meta_key) {
            delete_user_meta($user_id, $meta_key);
        }
        return ['items_removed' => true, 'items_retained' => false, 'messages' => [], 'done' => true];
    }

    /**
     * Revoke the current ULMS access token when possible, then clear the local
     * token. WordPress logout keeps the issuer/subject link for later re-login.
     */
    private function revoke_user_token(int $user_id): void
    {
        $token = $this->get_access_token($user_id);
        if ($token !== false) {
            $settings = $this->settings();
            (new ULMS_WP_API_Client())->revoke_session((string) ($settings['api_base_url'] ?? ''), $token);
        }
        delete_user_meta($user_id, self::TOKEN_META);
        delete_user_meta($user_id, self::TOKEN_EXPIRY_META);
    }

    public function handle_wordpress_user_deletion(int $user_id): void
    {
        if ($user_id <= 0) {
            return;
        }
        $this->revoke_user_token($user_id);
        $registry_key = (string) get_user_meta($user_id, self::LINK_REGISTRY_META, true);
        if ($registry_key !== '' && (int) get_option($registry_key, 0) === $user_id) {
            delete_option($registry_key);
        }
    }

    public function handle_wordpress_logout(int $user_id): void
    {
        if ($user_id > 0) {
            $this->revoke_user_token($user_id);
        }
    }

    private function random_token(int $bytes): string
    {
        return rtrim(strtr(base64_encode(random_bytes($bytes)), '+/', '-_'), '=');
    }

    private function set_state_cookie(string $state, int $expires): void
    {
        setcookie(self::STATE_COOKIE, $state, [
            'expires' => $expires,
            'path' => COOKIEPATH ?: '/',
            'domain' => COOKIE_DOMAIN ?: '',
            'secure' => true,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        $_COOKIE[self::STATE_COOKIE] = $state;
    }

    private function clear_state_cookie(): void
    {
        setcookie(self::STATE_COOKIE, '', [
            'expires' => time() - 3600,
            'path' => COOKIEPATH ?: '/',
            'domain' => COOKIE_DOMAIN ?: '',
            'secure' => true,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        unset($_COOKIE[self::STATE_COOKIE]);
    }

    private function encryption_key(): string
    {
        return hash_hmac('sha256', 'ulms-wp-access-token-v1', wp_salt('auth'), true);
    }

    private function encrypt_token(string $token): string
    {
        if (!function_exists('openssl_encrypt')) {
            return '';
        }
        $iv = random_bytes(12);
        $tag = '';
        $ciphertext = openssl_encrypt($token, 'aes-256-gcm', $this->encryption_key(), OPENSSL_RAW_DATA, $iv, $tag);
        if ($ciphertext === false || strlen($tag) !== 16) {
            return '';
        }
        return base64_encode($iv . $tag . $ciphertext);
    }

    private function decrypt_token(string $encrypted): string|bool
    {
        if (!function_exists('openssl_decrypt')) {
            return false;
        }
        $raw = base64_decode($encrypted, true);
        if ($raw === false || strlen($raw) < 29) {
            return false;
        }
        $iv = substr($raw, 0, 12);
        $tag = substr($raw, 12, 16);
        $ciphertext = substr($raw, 28);
        $token = openssl_decrypt($ciphertext, 'aes-256-gcm', $this->encryption_key(), OPENSSL_RAW_DATA, $iv, $tag);
        return is_string($token) && $token !== '' ? $token : false;
    }

    private function get_access_token(int $user_id): string|bool
    {
        $expiry = (int) get_user_meta($user_id, self::TOKEN_EXPIRY_META, true);
        if ($expiry <= time() + 60) {
            delete_user_meta($user_id, self::TOKEN_META);
            return false;
        }
        $encrypted = (string) get_user_meta($user_id, self::TOKEN_META, true);
        return $encrypted !== '' ? $this->decrypt_token($encrypted) : false;
    }

    public function render_settings_page(): void
    {
        if (!current_user_can('manage_options')) {
            return;
        }

        $settings = $this->settings();
        $result = get_transient('ulms_wp_connection_result');
        delete_transient('ulms_wp_connection_result');
        ?>
        <div class="wrap">
            <h1><?php echo esc_html__('ULMS University Gateway', 'ulms-university-gateway'); ?></h1>
            <p><?php echo esc_html__('Configure the ULMS API and institutional OpenID Connect public client. No client secret is required or stored.', 'ulms-university-gateway'); ?></p>
            <form method="post" action="options.php">
                <?php settings_fields('ulms_wp_settings_group'); ?>
                <table class="form-table" role="presentation">
                    <tr>
                        <th scope="row"><label for="ulms-wp-api-url"><?php echo esc_html__('ULMS API base URL', 'ulms-university-gateway'); ?></label></th>
                        <td><input id="ulms-wp-api-url" class="regular-text" type="url" name="<?php echo esc_attr(self::OPTION); ?>[api_base_url]" value="<?php echo esc_attr((string) ($settings['api_base_url'] ?? '')); ?>" placeholder="https://api.example.edu" /></td>
                    </tr>
                    <tr>
                        <th scope="row"><label for="ulms-wp-institution-name"><?php echo esc_html__('Public institution name', 'ulms-university-gateway'); ?></label></th>
                        <td><input id="ulms-wp-institution-name" class="regular-text" type="text" name="<?php echo esc_attr(self::OPTION); ?>[institution_name]" value="<?php echo esc_attr((string) ($settings['institution_name'] ?? '')); ?>" /></td>
                    </tr>
                    <tr>
                        <th scope="row"><label for="ulms-wp-institution-tagline"><?php echo esc_html__('Public institution tagline', 'ulms-university-gateway'); ?></label></th>
                        <td><input id="ulms-wp-institution-tagline" class="regular-text" type="text" maxlength="240" name="<?php echo esc_attr(self::OPTION); ?>[institution_tagline]" value="<?php echo esc_attr((string) ($settings['institution_tagline'] ?? '')); ?>" /></td>
                    </tr>
                    <tr>
                        <th scope="row"><label for="ulms-wp-oidc-issuer"><?php echo esc_html__('Institutional OIDC issuer', 'ulms-university-gateway'); ?></label></th>
                        <td><input id="ulms-wp-oidc-issuer" class="regular-text code" type="url" name="<?php echo esc_attr(self::OPTION); ?>[oidc_issuer]" value="<?php echo esc_attr((string) ($settings['oidc_issuer'] ?? '')); ?>" placeholder="https://identity.example.edu/realms/university" /></td>
                    </tr>
                    <tr>
                        <th scope="row"><label for="ulms-wp-oidc-audience"><?php echo esc_html__('ULMS API token audience', 'ulms-university-gateway'); ?></label></th>
                        <td><input id="ulms-wp-oidc-audience" class="regular-text" type="text" name="<?php echo esc_attr(self::OPTION); ?>[oidc_api_audience]" value="<?php echo esc_attr((string) ($settings['oidc_api_audience'] ?? '')); ?>" placeholder="https://api.example.edu" /></td>
                    </tr>
                    <tr>
                        <th scope="row"><label for="ulms-wp-oidc-client"><?php echo esc_html__('OIDC public client ID', 'ulms-university-gateway'); ?></label></th>
                        <td><input id="ulms-wp-oidc-client" class="regular-text" type="text" name="<?php echo esc_attr(self::OPTION); ?>[oidc_client_id]" value="<?php echo esc_attr((string) ($settings['oidc_client_id'] ?? '')); ?>" /></td>
                    </tr>
                </table>
                <p><strong><?php echo esc_html__('Required identity-provider registration', 'ulms-university-gateway'); ?></strong></p>
                <p><?php echo esc_html__('Register this as a public OpenID Connect client with Authorization Code, PKCE S256 and the exact redirect URI below. Configure the requested resource/audience above to match the API server OIDC_AUDIENCE. The API server OIDC_ISSUER must match the configured issuer, and OIDC_JWKS_URI must match the provider\'s published JWKS URI. Access tokens must be RS256 JWTs with sub, jti, exp and iat claims.', 'ulms-university-gateway'); ?></p>
                <code><?php echo esc_html($this->callback_url()); ?></code>
                <?php submit_button(); ?>
            </form>
            <hr />
            <h2><?php echo esc_html__('Connection check', 'ulms-university-gateway'); ?></h2>
            <p><?php echo esc_html__('The check calls only /api/health/live and does not verify API readiness or authentication.', 'ulms-university-gateway'); ?></p>
            <form method="post" action="<?php echo esc_url(admin_url('admin-post.php')); ?>">
                <input type="hidden" name="action" value="ulms_wp_check_connection" />
                <?php wp_nonce_field('ulms_wp_check_connection'); ?>
                <?php submit_button(__('Check ULMS connection', 'ulms-university-gateway'), 'secondary', 'submit', false); ?>
            </form>
            <?php if (is_array($result)) : ?>
                <div class="notice <?php echo !empty($result['ok']) ? 'notice-success' : 'notice-warning'; ?> is-dismissible"><p><?php echo esc_html((string) ($result['message'] ?? '')); ?></p></div>
            <?php endif; ?>
            <p><?php echo esc_html__('Shortcodes: [ulms_university], [ulms_portal], [ulms_student_portal] and [ulms_applicant_portal]. The portals require a signed-in WordPress account linked to an institutional identity.', 'ulms-university-gateway'); ?></p>
        </div>
        <?php
    }

    public function render_university_shortcode(): string
    {
        $settings = $this->settings();
        if (empty($settings['institution_name'])) {
            return '';
        }
         $tagline = isset($settings['institution_tagline']) && is_string($settings['institution_tagline']) ? $settings['institution_tagline'] : '';
        return '<section class="ulms-wp-university" aria-label="' . esc_attr__('University identity', 'ulms-university-gateway') . '"><h2>' . esc_html((string) $settings['institution_name']) . '</h2>' . ($tagline !== '' ? '<p>' . esc_html($tagline) . '</p>' : '') . '</section>';
    }

    public function render_portal_shortcode(): string
    {
        if (!is_user_logged_in()) {
            return '<div class="ulms-wp-portal"><p>' .
                esc_html__('Sign in to this website to access your institutional portal.', 'ulms-university-gateway') .
                ' <a href="' . esc_url(wp_login_url(get_permalink())) . '">' .
                esc_html__('Sign in', 'ulms-university-gateway') . '</a></p></div>';
        }

        nocache_headers();
        $user_id = get_current_user_id();
        $subject = (string) get_user_meta($user_id, self::SUBJECT_META, true);
        $issuer = (string) get_user_meta($user_id, self::ISSUER_META, true);
        $settings = $this->settings();
        $configured_issuer = (string) ($settings['oidc_issuer'] ?? '');
        if ($subject === '' || $issuer !== $configured_issuer) {
            return $this->render_link_prompt();
        }

        $token = $this->get_access_token($user_id);
        if ($token === false) {
            return $this->render_link_prompt(__('Your institutional session expired. Reconnect your account to continue.', 'ulms-university-gateway'));
        }

        $api = new ULMS_WP_API_Client();
        $base_url = (string) ($settings['api_base_url'] ?? '');
        $session = $api->get_auth_session($base_url, $token);
        if (empty($session['ok']) || ($session['data']['subjectId'] ?? '') !== $subject || !is_array($session['data']['tenantIds'] ?? null)) {
            return $this->render_link_prompt(__('ULMS could not verify your current institutional session. Reconnect or contact your institution administrator.', 'ulms-university-gateway'));
        }
        $tenant_ids = $session['data']['tenantIds'];
        if ($tenant_ids === []) {
            return '<div class="ulms-wp-portal"><p>' .
                esc_html__('The verified institutional identity has no active ULMS institution memberships.', 'ulms-university-gateway') .
                '</p></div>';
        }

        $tenant_id = (string) get_user_meta($user_id, self::TENANT_META, true);
        if ($tenant_id !== '' && !in_array($tenant_id, $tenant_ids, true)) {
            delete_user_meta($user_id, self::TENANT_META);
            $tenant_id = '';
        }
        if ($tenant_id === '') {
            $active_tenant = (string) ($session['data']['activeTenantId'] ?? '');
            if ($active_tenant !== '' && in_array($active_tenant, $tenant_ids, true)) {
                $tenant_id = $active_tenant;
                update_user_meta($user_id, self::TENANT_META, $tenant_id);
            } elseif (count($tenant_ids) === 1) {
                $tenant_id = (string) $tenant_ids[0];
                update_user_meta($user_id, self::TENANT_META, $tenant_id);
            }
        }

        $html = '<div class="ulms-wp-portal">';
        $html .= '<p>' . esc_html__('Institutional account linked. ULMS verifies your membership and permissions for every request.', 'ulms-university-gateway') . '</p>';
        $html .= '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
        $html .= '<input type="hidden" name="action" value="ulms_wp_oidc_unlink" />';
        $html .= wp_nonce_field('ulms_wp_oidc_unlink', '_wpnonce', true, false);
        $html .= '<button type="submit">' . esc_html__('Unlink institutional account', 'ulms-university-gateway') . '</button>';
        $html .= '</form>';

        if ($tenant_id === '') {
            $html .= $this->render_tenant_selector($tenant_ids, '');
            $html .= '</div>';
            return $html;
        }

        $html .= '<p>' . esc_html__('Selected institution workspace:', 'ulms-university-gateway') . ' ' . esc_html($tenant_id) . '</p>';
        $html .= $this->render_tenant_selector($tenant_ids, $tenant_id);
        $html .= $this->render_api_section(
            __('Academic catalogue', 'ulms-university-gateway'),
            $api->get_v1($base_url, '/academic/courses', $token, $tenant_id, ['status' => 'active', 'limit' => 25]),
            ['code', 'title', 'description', 'status', 'credits']
        );
        $html .= $this->render_api_section(
            __('Academic calendars', 'ulms-university-gateway'),
            $api->get_v1($base_url, '/academic/calendars', $token, $tenant_id, ['limit' => 25]),
            ['name', 'academicYearCode', 'startDate', 'endDate', 'status', 'timezone']
        );
        $html .= $this->render_api_section(
            __('Open admissions intakes', 'ulms-university-gateway'),
            $api->get_v1($base_url, '/admissions/intakes', $token, $tenant_id, ['status' => 'open', 'limit' => 25]),
            ['code', 'name', 'programId', 'status', 'opensAt', 'closesAt']
        );
        $html .= '</div>';
        return $html;
    }

    /**
     * Render a workspace selector populated only from the ULMS-verified session.
     *
     * @param string[] $tenant_ids
     */
    private function render_tenant_selector(array $tenant_ids, string $selected): string
    {
        $html = '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
        $html .= '<input type="hidden" name="action" value="ulms_wp_set_tenant" />';
        $html .= wp_nonce_field('ulms_wp_set_tenant', '_wpnonce', true, false);
        $html .= '<label for="ulms-wp-tenant">' . esc_html__('Institution workspace', 'ulms-university-gateway') . '</label> ';
        $html .= '<select id="ulms-wp-tenant" name="tenant_id" required>';
        $html .= '<option value="">' . esc_html__('Choose a workspace', 'ulms-university-gateway') . '</option>';
        foreach ($tenant_ids as $tenant_id) {
            if (!is_string($tenant_id)) {
                continue;
            }
            $html .= '<option value="' . esc_attr($tenant_id) . '"' . selected($selected, $tenant_id, false) . '>' . esc_html($tenant_id) . '</option>';
        }
        $html .= '</select> ';
        $html .= '<button type="submit">' . esc_html__('Select workspace', 'ulms-university-gateway') . '</button>';
        $html .= '</form>';
        return $html;
    }

    /**
     * Student-only self-service view. Each API route resolves the student's own
     * record from the active identity link and never accepts a student ID.
     */
    public function render_student_portal_shortcode(): string
    {
        if (!is_user_logged_in()) {
            return '<div class="ulms-wp-student-portal"><p>' .
                esc_html__('Sign in to this website to access student services.', 'ulms-university-gateway') .
                ' <a href="' . esc_url(wp_login_url(get_permalink())) . '">' .
                esc_html__('Sign in', 'ulms-university-gateway') . '</a></p></div>';
        }
        nocache_headers();
        $user_id = get_current_user_id();
        $subject = (string) get_user_meta($user_id, self::SUBJECT_META, true);
        $issuer = (string) get_user_meta($user_id, self::ISSUER_META, true);
        $settings = $this->settings();
        if ($subject === '' || $issuer !== (string) ($settings['oidc_issuer'] ?? '')) {
            return $this->render_link_prompt(__('Link your institutional account before opening student services.', 'ulms-university-gateway'));
        }
        $token = $this->get_access_token($user_id);
        if ($token === false) {
            return $this->render_link_prompt(__('Your institutional session expired. Reconnect your account to continue.', 'ulms-university-gateway'));
        }
        $api = new ULMS_WP_API_Client();
        $base_url = (string) ($settings['api_base_url'] ?? '');
        $session = $api->get_auth_session($base_url, $token);
        if (empty($session['ok']) || ($session['data']['subjectId'] ?? '') !== $subject ||
            !is_array($session['data']['tenantIds'] ?? null)) {
            return $this->render_link_prompt(__('ULMS could not verify your current institutional session.', 'ulms-university-gateway'));
        }
        $tenant_ids = $session['data']['tenantIds'];
        if ($tenant_ids === []) {
            return '<div class="ulms-wp-student-portal"><p>' .
                esc_html__('No active ULMS institution memberships were found for this identity.', 'ulms-university-gateway') .
                '</p></div>';
        }
        $tenant_id = (string) get_user_meta($user_id, self::TENANT_META, true);
        if ($tenant_id !== '' && !in_array($tenant_id, $tenant_ids, true)) {
            delete_user_meta($user_id, self::TENANT_META);
            $tenant_id = '';
        }
        if ($tenant_id === '') {
            $active_tenant = (string) ($session['data']['activeTenantId'] ?? '');
            if ($active_tenant !== '' && in_array($active_tenant, $tenant_ids, true)) {
                $tenant_id = $active_tenant;
                update_user_meta($user_id, self::TENANT_META, $tenant_id);
            } elseif (count($tenant_ids) === 1) {
                $tenant_id = (string) $tenant_ids[0];
                update_user_meta($user_id, self::TENANT_META, $tenant_id);
            }
        }
        $html = '<div class="ulms-wp-student-portal"><h2>' . esc_html__('Student services', 'ulms-university-gateway') . '</h2>';
        $html .= '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
        $html .= '<input type="hidden" name="action" value="ulms_wp_oidc_unlink" />';
        $html .= wp_nonce_field('ulms_wp_oidc_unlink', '_wpnonce', true, false);
        $html .= '<button type="submit">' . esc_html__('Unlink institutional account', 'ulms-university-gateway') . '</button>';
        $html .= '</form>';
        if ($tenant_id === '') {
            $html .= '<p>' . esc_html__('Choose an institution in which your verified account has an active membership.', 'ulms-university-gateway') . '</p>';
            $html .= $this->render_tenant_selector($tenant_ids, '');
            return $html . '</div>';
        }
        $html .= '<p>' . esc_html__('Your student information is retrieved using your verified institutional identity and active student record link.', 'ulms-university-gateway') . '</p>';
        $html .= '<p>' . esc_html__('Selected institution workspace:', 'ulms-university-gateway') . ' ' . esc_html($tenant_id) . '</p>';
        $html .= $this->render_tenant_selector($tenant_ids, $tenant_id);
        $html .= $this->render_api_record_section(
            __('My student profile', 'ulms-university-gateway'),
            $api->get_v1($base_url, '/student/me/profile', $token, $tenant_id),
            ['preferredName', 'legalGivenName', 'legalFamilyName', 'email', 'phone', 'dateOfBirth', 'status']
        );
        $html .= $this->render_api_section(
            __('My enrollments', 'ulms-university-gateway'),
            $api->get_v1($base_url, '/student/me/enrollments', $token, $tenant_id),
            ['displayName', 'parentResourceId', 'status', 'createdAt']
        );
        $html .= $this->render_api_section(
            __('Available course offerings', 'ulms-university-gateway'),
            $api->get_v1($base_url, '/student/me/available-offerings', $token, $tenant_id),
            ['code', 'title', 'academicTermId', 'status']
        );
        $html .= $this->render_student_results_section(
            __('My released academic results', 'ulms-university-gateway'),
            $api->get_v1($base_url, '/student/me/released-results', $token, $tenant_id)
        );
        return $html . '</div>';
    }

    /**
     * @param array<string, mixed> $result
     * @param string[] $fields
     */
    private function render_api_record_section(string $title, array $result, array $fields): string
    {
        if (empty($result['ok']) || !isset($result['data']) || !is_array($result['data'])) {
            return '<section class="ulms-wp-section"><h2>' . esc_html($title) . '</h2><p>' .
                esc_html__('This information is not available to the current institutional identity.', 'ulms-university-gateway') .
                '</p></section>';
        }
        return $this->render_api_section($title, [
            'ok' => true,
            'data' => ['items' => [$result['data']]],
        ], $fields);
    }

    /**
     * Render only the student's own released result projection.
     *
     * @param array<string, mixed> $result
     */
    private function render_student_results_section(string $title, array $result): string
    {
        $html = '<section class="ulms-wp-section"><h2>' . esc_html($title) . '</h2>';
        if (empty($result['ok']) || !is_array($result['data']['items'] ?? null)) {
            return $html . '<p>' . esc_html__('Released results are not available to this institutional identity.', 'ulms-university-gateway') . '</p></section>';
        }
        if ($result['data']['items'] === []) {
            return $html . '<p>' . esc_html__('No released results are currently available.', 'ulms-university-gateway') . '</p></section>';
        }
        $html .= '<ul>';
        foreach (array_slice($result['data']['items'], 0, 50) as $snapshot) {
            if (!is_array($snapshot)) {
                continue;
            }
            $html .= '<li><strong>' . esc_html__('Course offering:', 'ulms-university-gateway') . '</strong> ' .
                esc_html((string) ($snapshot['courseOfferingId'] ?? '')) . '<ul>';
            if (isset($snapshot['release']['releasedAt']) && is_string($snapshot['release']['releasedAt'])) {
                $html .= '<li>' . esc_html__('Released:', 'ulms-university-gateway') . ' ' . esc_html($snapshot['release']['releasedAt']) . '</li>';
            }
            if (isset($snapshot['items']) && is_array($snapshot['items'])) {
                foreach (array_slice($snapshot['items'], 0, 100) as $item) {
                    if (!is_array($item)) {
                        continue;
                    }
                    $parts = [];
                    if (isset($item['weightedPercentage']) && is_numeric($item['weightedPercentage'])) {
                        $parts[] = esc_html__('Weighted result:', 'ulms-university-gateway') . ' ' . esc_html((string) $item['weightedPercentage']) . '%';
                    }
                    if (isset($item['grade']) && is_string($item['grade'])) {
                        $parts[] = esc_html__('Grade:', 'ulms-university-gateway') . ' ' . esc_html($item['grade']);
                    }
                    if (isset($item['gradePoint']) && is_numeric($item['gradePoint'])) {
                        $parts[] = esc_html__('Grade point:', 'ulms-university-gateway') . ' ' . esc_html((string) $item['gradePoint']);
                    }
                    if ($parts !== []) {
                        $html .= '<li>' . implode(' · ', $parts) . '</li>';
                    }
                }
            }
            $html .= '</ul></li>';
        }
        return $html . '</ul></section>';
    }

    /**
     * Applicant portal: submit an application to an open intake and view only
     * the current institutional subject's own application history.
     */
    /**
     * Render the authenticated subject's own in-app notifications.
     * The ULMS API performs recipient scoping; WordPress only renders the returned projection.
     */
    public function render_notifications_shortcode(): string
    {
        if (!is_user_logged_in()) {
            return '<div class="ulms-wp-notifications"><p>' .
                esc_html__('Sign in to view your institutional notifications.', 'ulms-university-gateway') .
                ' <a href="' . esc_url(wp_login_url(get_permalink())) . '">' .
                esc_html__('Sign in', 'ulms-university-gateway') . '</a></p></div>';
        }
        nocache_headers();
        $user_id = get_current_user_id();
        $subject = (string) get_user_meta($user_id, self::SUBJECT_META, true);
        $issuer = (string) get_user_meta($user_id, self::ISSUER_META, true);
        $settings = $this->settings();
        if ($subject === '' || $issuer !== (string) ($settings['oidc_issuer'] ?? '')) {
            return $this->render_link_prompt(__('Link your institutional account to view notifications.', 'ulms-university-gateway'));
        }
        $token = $this->get_access_token($user_id);
        if ($token === false) {
            return $this->render_link_prompt(__('Your institutional session expired. Reconnect your account to view notifications.', 'ulms-university-gateway'));
        }
        $api = new ULMS_WP_API_Client();
        $base_url = (string) ($settings['api_base_url'] ?? '');
        $session = $api->get_auth_session($base_url, $token);
        if (empty($session['ok']) || ($session['data']['subjectId'] ?? '') !== $subject ||
            !is_array($session['data']['tenantIds'] ?? null)) {
            return $this->render_link_prompt(__('ULMS could not verify your current institutional session.', 'ulms-university-gateway'));
        }
        $tenant_ids = $session['data']['tenantIds'];
        $tenant_id = (string) get_user_meta($user_id, self::TENANT_META, true);
        if ($tenant_id !== '' && !in_array($tenant_id, $tenant_ids, true)) {
            delete_user_meta($user_id, self::TENANT_META);
            $tenant_id = '';
        }
        if ($tenant_id === '') {
            $active_tenant = (string) ($session['data']['activeTenantId'] ?? '');
            if ($active_tenant !== '' && in_array($active_tenant, $tenant_ids, true)) {
                $tenant_id = $active_tenant;
                update_user_meta($user_id, self::TENANT_META, $tenant_id);
            } elseif (count($tenant_ids) === 1) {
                $tenant_id = (string) $tenant_ids[0];
                update_user_meta($user_id, self::TENANT_META, $tenant_id);
            }
        }
        if ($tenant_id === '') {
            return '<div class="ulms-wp-notifications"><p>' .
                esc_html__('Select an institution workspace before viewing notifications.', 'ulms-university-gateway') .
                '</p>' . $this->render_tenant_selector($tenant_ids, '') . '</div>';
        }
        $result = $api->get_v1($base_url, '/notifications/me', $token, $tenant_id, ['limit' => 20]);
        $html = $this->render_notifications_section($result);
        $notice = get_transient('ulms_wp_notification_update_' . $user_id);
        delete_transient('ulms_wp_notification_update_' . $user_id);
        if (is_array($notice) && isset($notice['message']) && is_string($notice['message'])) {
            $html = '<div class="ulms-wp-notification-notice" role="status">' . esc_html($notice['message']) . '</div>' . $html;
        }
        return $html;
    }

    public function render_notification_preferences_shortcode(): string
    {
        if (!is_user_logged_in()) {
            return '<div class="ulms-wp-notification-preferences"><p>' .
                esc_html__('Sign in to manage your institutional notification preferences.', 'ulms-university-gateway') .
                ' <a href="' . esc_url(wp_login_url(get_permalink())) . '">' .
                esc_html__('Sign in', 'ulms-university-gateway') . '</a></p></div>';
        }
        nocache_headers();
        $user_id = get_current_user_id();
        $subject = (string) get_user_meta($user_id, self::SUBJECT_META, true);
        $issuer = (string) get_user_meta($user_id, self::ISSUER_META, true);
        $settings = $this->settings();
        if ($subject === '' || $issuer !== (string) ($settings['oidc_issuer'] ?? '')) {
            return $this->render_link_prompt(__('Link your institutional account to manage notification preferences.', 'ulms-university-gateway'));
        }
        $token = $this->get_access_token($user_id);
        if ($token === false) {
            return $this->render_link_prompt(__('Your institutional session expired. Reconnect your account to manage notification preferences.', 'ulms-university-gateway'));
        }
        $api = new ULMS_WP_API_Client();
        $base_url = (string) ($settings['api_base_url'] ?? '');
        $session = $api->get_auth_session($base_url, $token);
        if (empty($session['ok']) || ($session['data']['subjectId'] ?? '') !== $subject ||
            !is_array($session['data']['tenantIds'] ?? null)) {
            return $this->render_link_prompt(__('ULMS could not verify your current institutional session.', 'ulms-university-gateway'));
        }
        $tenant_ids = $session['data']['tenantIds'];
        $tenant_id = (string) get_user_meta($user_id, self::TENANT_META, true);
        if ($tenant_id !== '' && !in_array($tenant_id, $tenant_ids, true)) {
            delete_user_meta($user_id, self::TENANT_META);
            $tenant_id = '';
        }
        if ($tenant_id === '') {
            $active_tenant = (string) ($session['data']['activeTenantId'] ?? '');
            if ($active_tenant !== '' && in_array($active_tenant, $tenant_ids, true)) {
                $tenant_id = $active_tenant;
                update_user_meta($user_id, self::TENANT_META, $tenant_id);
            } elseif (count($tenant_ids) === 1) {
                $tenant_id = (string) $tenant_ids[0];
                update_user_meta($user_id, self::TENANT_META, $tenant_id);
            }
        }
        if ($tenant_id === '') {
            return '<div class="ulms-wp-notification-preferences"><p>' .
                esc_html__('Select an institution workspace before managing preferences.', 'ulms-university-gateway') .
                '</p>' . $this->render_tenant_selector($tenant_ids, '') . '</div>';
        }
        $result = $api->get_v1($base_url, '/notifications/preferences/me', $token, $tenant_id);
        $notice = get_transient('ulms_wp_notification_preferences_' . $user_id);
        delete_transient('ulms_wp_notification_preferences_' . $user_id);
        if (empty($result['ok']) || !is_array($result['data']['preferences'] ?? null)) {
            return '<section class="ulms-wp-notification-preferences"><p>' .
                esc_html__('Your notification preferences are not available for this institutional account.', 'ulms-university-gateway') .
                '</p></section>';
        }
        $preferences = $result['data']['preferences'];
        $categories = [
            'academic' => __('Academic', 'ulms-university-gateway'),
            'finance' => __('Finance', 'ulms-university-gateway'),
            'service' => __('Services', 'ulms-university-gateway'),
            'system' => __('System and security', 'ulms-university-gateway'),
        ];
        $channels = [
            'inApp' => __('In-app', 'ulms-university-gateway'),
            'email' => __('Email', 'ulms-university-gateway'),
            'push' => __('Push', 'ulms-university-gateway'),
        ];
        $html = '<section class="ulms-wp-notification-preferences"><h2>' .
            esc_html__('Notification preferences', 'ulms-university-gateway') . '</h2>';
        if (is_array($notice) && isset($notice['message']) && is_string($notice['message'])) {
            $html .= '<p role="status">' . esc_html($notice['message']) . '</p>';
        }
        $html .= '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
        $html .= '<input type="hidden" name="action" value="ulms_wp_save_notification_preferences" />';
        $html .= wp_nonce_field('ulms_wp_save_notification_preferences', '_wpnonce', true, false);
        $html .= '<table><thead><tr><th scope="col">' . esc_html__('Category', 'ulms-university-gateway') . '</th>';
        foreach ($channels as $label) {
            $html .= '<th scope="col">' . esc_html($label) . '</th>';
        }
        $html .= '</tr></thead><tbody>';
        foreach ($categories as $category => $category_label) {
            $html .= '<tr><th scope="row">' . esc_html($category_label) . '</th>';
            foreach ($channels as $channel => $channel_label) {
                $enabled = $category === 'system' && $channel === 'inApp'
                    ? true
                    : (($preferences[$category][$channel] ?? false) === true);
                $disabled = $category === 'system' && $channel === 'inApp';
                $html .= '<td><label><input type="checkbox" name="preferences[' . esc_attr($category) . '][' . esc_attr($channel) . ']" value="1" ' .
                    checked($enabled, true, false) . disabled($disabled, true, false) . ' /> ' . esc_html($channel_label) . '</label></td>';
            }
            $html .= '</tr>';
        }
        $html .= '</tbody></table><p>' .
            esc_html__('Essential system and security notices always remain available in your in-app inbox.', 'ulms-university-gateway') .
            '</p><button type="submit">' . esc_html__('Save notification preferences', 'ulms-university-gateway') . '</button></form></section>';
        return $html;
    }

    public function handle_save_notification_preferences(): void
    {
        if (!is_user_logged_in() || !current_user_can('read')) {
            wp_die(esc_html__('Sign in to update your institutional notification preferences.', 'ulms-university-gateway'));
        }
        check_admin_referer('ulms_wp_save_notification_preferences');
        $categories = ['academic', 'finance', 'service', 'system'];
        $channels = ['inApp', 'email', 'push'];
        if (isset($_POST['preferences']) && !is_array($_POST['preferences'])) {
            wp_die(esc_html__('The notification preference form has an invalid structure.', 'ulms-university-gateway'));
        }
        // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Nested input is shape/allowlist checked; each scalar is sanitized below before use.
        $raw_preferences = isset($_POST['preferences']) ? wp_unslash($_POST['preferences']) : [];
        if (array_diff(array_keys($raw_preferences), $categories) !== []) {
            wp_die(esc_html__('The notification preference form contains unsupported categories.', 'ulms-university-gateway'));
        }

        // Rebuild a strictly allowlisted scalar structure; never pass arbitrary posted arrays downstream.
        $submitted = [];
        foreach ($categories as $category) {
            if (!array_key_exists($category, $raw_preferences)) {
                continue;
            }
            $raw_row = $raw_preferences[$category];
            if (!is_array($raw_row) || array_diff(array_keys($raw_row), $channels) !== []) {
                wp_die(esc_html__('The notification preference form contains unsupported channels.', 'ulms-university-gateway'));
            }
            foreach ($channels as $channel) {
                if (!array_key_exists($channel, $raw_row)) {
                    continue;
                }
                if (!is_string($raw_row[$channel])) {
                    wp_die(esc_html__('The notification preference form contains an invalid value.', 'ulms-university-gateway'));
                }
                $value = sanitize_text_field($raw_row[$channel]);
                if ($value !== '1') {
                    wp_die(esc_html__('The notification preference form contains an invalid value.', 'ulms-university-gateway'));
                }
                $submitted[$category][$channel] = $value;
            }
        }

        $preferences = [];
        foreach ($categories as $category) {
            $row = $submitted[$category] ?? [];
            foreach ($channels as $channel) {
                $preferences[$category][$channel] = $category === 'system' && $channel === 'inApp'
                    ? true
                    : (isset($row[$channel]) && $row[$channel] === '1');
            }
        }
        $user_id = get_current_user_id();
        $subject = (string) get_user_meta($user_id, self::SUBJECT_META, true);
        $issuer = (string) get_user_meta($user_id, self::ISSUER_META, true);
        $settings = $this->settings();
        if ($subject === '' || $issuer !== (string) ($settings['oidc_issuer'] ?? '')) {
            wp_die(esc_html__('Link your institutional account before updating notification preferences.', 'ulms-university-gateway'));
        }
        $token = $this->get_access_token($user_id);
        if ($token === false) {
            wp_die(esc_html__('Your institutional session expired. Reconnect and try again.', 'ulms-university-gateway'));
        }
        $api = new ULMS_WP_API_Client();
        $base_url = (string) ($settings['api_base_url'] ?? '');
        $session = $api->get_auth_session($base_url, $token);
        $tenant_id = (string) get_user_meta($user_id, self::TENANT_META, true);
        if (empty($session['ok']) || ($session['data']['subjectId'] ?? '') !== $subject ||
            !is_array($session['data']['tenantIds'] ?? null) ||
            !in_array($tenant_id, $session['data']['tenantIds'], true)) {
            wp_die(esc_html__('ULMS could not verify your current institutional workspace.', 'ulms-university-gateway'));
        }
        $current = $api->get_v1($base_url, '/notifications/preferences/me', $token, $tenant_id);
        if (empty($current['ok']) || !is_array($current['data']['preferences'] ?? null)) {
            wp_die(esc_html__('ULMS could not load your current notification preferences. Reload and try again.', 'ulms-university-gateway'));
        }
        $updated_at = $current['data']['updatedAt'] ?? null;
        if ($updated_at !== null && !is_string($updated_at)) {
            wp_die(esc_html__('ULMS returned an invalid preference version. Reload and try again.', 'ulms-university-gateway'));
        }
        $result = $api->put_notification_preferences($base_url, $preferences, $updated_at, $token, $tenant_id);
        set_transient('ulms_wp_notification_preferences_' . $user_id, [
            'ok' => !empty($result['ok']),
            'message' => (string) ($result['message'] ?? __('The notification preferences could not be updated.', 'ulms-university-gateway')),
        ], 90);
        wp_safe_redirect(wp_validate_redirect(wp_get_referer() ?: home_url('/'), home_url('/')));
        exit;
    }

    /**
     * @param array<string, mixed> $result
     */
    private function render_notifications_section(array $result): string
    {
        $html = '<section class="ulms-wp-notifications" aria-label="' . esc_attr__('My institutional notifications', 'ulms-university-gateway') . '"><h2>' .
            esc_html__('My notifications', 'ulms-university-gateway') . '</h2>';
        if (empty($result['ok']) || !is_array($result['data']['items'] ?? null)) {
            return $html . '<p>' . esc_html__('Notifications are not available to this institutional identity.', 'ulms-university-gateway') . '</p></section>';
        }
        $unread = $result['data']['unreadCount'] ?? 0;
        if (!is_int($unread) || $unread < 0) {
            $unread = 0;
        }
        $html .= '<p>' . esc_html(sprintf(
            /* translators: %d is the number of unread notifications. */
            __('%d unread notifications', 'ulms-university-gateway'),
            $unread
        )) . '</p>';
        if ($result['data']['items'] === []) {
            return $html . '<p>' . esc_html__('You have no notifications.', 'ulms-university-gateway') . '</p></section>';
        }
        $html .= '<ul>';
        foreach (array_slice($result['data']['items'], 0, 20) as $item) {
            if (!is_array($item) || !is_string($item['title'] ?? null) ||
                !is_string($item['body'] ?? null) || !is_string($item['createdAt'] ?? null)) {
                continue;
            }
            $timestamp = strtotime($item['createdAt']);
            $html .= '<li><article><h3>' . esc_html($item['title']) . '</h3><p>' . esc_html($item['body']) . '</p>';
            if ($timestamp !== false) {
                $html .= '<time datetime="' . esc_attr($item['createdAt']) . '">' .
                    esc_html(wp_date(get_option('date_format') . ' ' . get_option('time_format'), $timestamp)) . '</time>';
            }
            if (($item['readAt'] ?? null) === null) {
                $html .= '<span class="ulms-wp-notification-unread">' . esc_html__('Unread', 'ulms-university-gateway') . '</span>';
                $notification_id = is_string($item['notificationId'] ?? null) ? $item['notificationId'] : '';
                if (preg_match('/^[0-9a-f-]{36}$/iD', $notification_id)) {
                    $html .= '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
                    $html .= '<input type="hidden" name="action" value="ulms_wp_mark_notification_read" />';
                    $html .= '<input type="hidden" name="notification_id" value="' . esc_attr($notification_id) . '" />';
                    $html .= wp_nonce_field('ulms_wp_mark_notification_read_' . $notification_id, '_wpnonce', true, false);
                    $html .= '<button type="submit">' . esc_html__('Mark as read', 'ulms-university-gateway') . '</button></form>';
                }
            }
            $html .= '</article></li>';
        }
        return $html . '</ul></section>';
    }

    public function render_applicant_portal_shortcode(): string
    {
        if (!is_user_logged_in()) {
            return '<div class="ulms-wp-applicant-portal"><p>' .
                esc_html__('Sign in to access admissions services.', 'ulms-university-gateway') .
                ' <a href="' . esc_url(wp_login_url(get_permalink())) . '">' .
                esc_html__('Sign in', 'ulms-university-gateway') . '</a></p></div>';
        }
        nocache_headers();
        $user_id = get_current_user_id();
        $subject = (string) get_user_meta($user_id, self::SUBJECT_META, true);
        $issuer = (string) get_user_meta($user_id, self::ISSUER_META, true);
        $settings = $this->settings();
        if ($subject === '' || $issuer !== (string) ($settings['oidc_issuer'] ?? '')) {
            return $this->render_link_prompt(__('Link your institutional account before opening admissions services.', 'ulms-university-gateway'));
        }
        $token = $this->get_access_token($user_id);
        if ($token === false) {
            return $this->render_link_prompt(__('Your institutional session expired. Reconnect your account to continue.', 'ulms-university-gateway'));
        }
        $api = new ULMS_WP_API_Client();
        $base_url = (string) ($settings['api_base_url'] ?? '');
        $session = $api->get_auth_session($base_url, $token);
        if (empty($session['ok']) || ($session['data']['subjectId'] ?? '') !== $subject ||
            !is_array($session['data']['tenantIds'] ?? null) || $session['data']['tenantIds'] === []) {
            return $this->render_link_prompt(__('ULMS could not verify your admissions identity or institution membership.', 'ulms-university-gateway'));
        }
        $tenant_ids = $session['data']['tenantIds'];
        $tenant_id = (string) get_user_meta($user_id, self::TENANT_META, true);
        if ($tenant_id !== '' && !in_array($tenant_id, $tenant_ids, true)) {
            delete_user_meta($user_id, self::TENANT_META);
            $tenant_id = '';
        }
        if ($tenant_id === '') {
            $active_tenant = (string) ($session['data']['activeTenantId'] ?? '');
            if ($active_tenant !== '' && in_array($active_tenant, $tenant_ids, true)) {
                $tenant_id = $active_tenant;
                update_user_meta($user_id, self::TENANT_META, $tenant_id);
            } elseif (count($tenant_ids) === 1) {
                $tenant_id = (string) $tenant_ids[0];
                update_user_meta($user_id, self::TENANT_META, $tenant_id);
            }
        }
        $html = '<div class="ulms-wp-applicant-portal"><h2>' . esc_html__('Admissions services', 'ulms-university-gateway') . '</h2>';
        $notice = get_transient('ulms_wp_admissions_result_' . $user_id);
        delete_transient('ulms_wp_admissions_result_' . $user_id);
        if (is_array($notice) && isset($notice['message'])) {
            $html .= '<p class="' . (!empty($notice['ok']) ? 'ulms-wp-success' : 'ulms-wp-notice') . '">' . esc_html((string) $notice['message']) . '</p>';
        }
        if ($tenant_id === '') {
            $html .= '<p>' . esc_html__('Choose an institution in which your verified account has an active membership.', 'ulms-university-gateway') . '</p>';
            return $html . $this->render_tenant_selector($tenant_ids, '') . '</div>';
        }

        $html .= '<p>' . esc_html__('Selected institution workspace:', 'ulms-university-gateway') . ' ' . esc_html($tenant_id) . '</p>';
        $html .= $this->render_tenant_selector($tenant_ids, $tenant_id);
        $html .= '<p>' . esc_html__('Application details are submitted to your institution and processed under its admissions rules. ULMS checks intake status, application dates, qualification requirements and duplicate submissions.', 'ulms-university-gateway') . '</p>';
        $intakes = $api->get_v1($base_url, '/admissions/intakes', $token, $tenant_id, ['status' => 'open', 'limit' => 25]);
        $html .= $this->render_admissions_intake_forms($intakes, $user_id);
        $applications = $api->get_v1($base_url, '/admissions/me/applications', $token, $tenant_id, ['limit' => 50]);
        $html .= $this->render_api_section(
            __('My submitted applications', 'ulms-university-gateway'),
            $applications,
            ['intakeId', 'programId', 'status', 'eligibilityStatus', 'qualificationCode', 'qualificationScore', 'submittedAt']
        );
        return $html . '</div>';
    }

    /**
     * @param array<string, mixed> $result
     */
    private function render_admissions_intake_forms(array $result, int $user_id): string
    {
        $html = '<section class="ulms-wp-section"><h2>' . esc_html__('Open admissions intakes', 'ulms-university-gateway') . '</h2>';
        if (empty($result['ok']) || !is_array($result['data']['items'] ?? null)) {
            return $html . '<p>' . esc_html__('Open admissions intakes are not available to this institutional identity.', 'ulms-university-gateway') . '</p></section>';
        }
        if ($result['data']['items'] === []) {
            return $html . '<p>' . esc_html__('There are no open admissions intakes at this institution.', 'ulms-university-gateway') . '</p></section>';
        }
        $user = get_userdata($user_id);
        $default_name = $user ? (string) $user->display_name : '';
        $default_email = $user ? (string) $user->user_email : '';
        foreach (array_slice($result['data']['items'], 0, 25) as $intake) {
            if (!is_array($intake) || !is_string($intake['_id'] ?? null) ||
                !is_array($intake['acceptedQualificationCodes'] ?? null)) {
                continue;
            }
            $html .= '<article class="ulms-wp-intake"><h3>' .
                esc_html((string) ($intake['code'] ?? '')) . ' — ' .
                esc_html((string) ($intake['name'] ?? '')) . '</h3>';
            $opens_at = isset($intake['opensAt']) && is_string($intake['opensAt']) ? strtotime($intake['opensAt']) : false;
            $closes_at = isset($intake['closesAt']) && is_string($intake['closesAt']) ? strtotime($intake['closesAt']) : false;
            if ($opens_at === false || $closes_at === false) {
                $html .= '<p>' . esc_html__('The application window is not available for this intake.', 'ulms-university-gateway') . '</p></article>';
                continue;
            }
            $html .= '<p>' . esc_html__('Application window:', 'ulms-university-gateway') . ' ' .
                esc_html((string) $intake['opensAt']) . ' – ' . esc_html((string) $intake['closesAt']) . '</p>';
            $qualification_codes = [];
            foreach (array_slice($intake['acceptedQualificationCodes'], 0, 30) as $qualification_code) {
                if (is_string($qualification_code) && preg_match('/^[A-Z0-9][A-Z0-9._-]{1,31}$/D', $qualification_code)) {
                    $qualification_codes[] = $qualification_code;
                }
            }
            if ($qualification_codes === []) {
                $html .= '<p>' . esc_html__('This intake has no accepted qualification codes configured.', 'ulms-university-gateway') . '</p></article>';
                continue;
            }
            if (current_time('timestamp', true) < $opens_at || current_time('timestamp', true) >= $closes_at) {
                $html .= '<p>' . esc_html__('The application window is not currently open for submissions.', 'ulms-university-gateway') . '</p></article>';
                continue;
            }
            if (isset($intake['minimumQualificationScore']) && is_numeric($intake['minimumQualificationScore'])) {
                $html .= '<p>' . esc_html__('Minimum qualification score:', 'ulms-university-gateway') . ' ' .
                    esc_html((string) $intake['minimumQualificationScore']) . '</p>';
            }
            $html .= '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
            $html .= '<input type="hidden" name="action" value="ulms_wp_submit_application" />';
            $html .= '<input type="hidden" name="intake_id" value="' . esc_attr($intake['_id']) . '" />';
            $html .= wp_nonce_field('ulms_wp_submit_application', '_wpnonce', true, false);
            $html .= '<p><label>' . esc_html__('Applicant name', 'ulms-university-gateway') .
                ' <input name="applicant_name" type="text" maxlength="120" required value="' . esc_attr($default_name) . '" /></label></p>';
            $html .= '<p><label>' . esc_html__('Contact email', 'ulms-university-gateway') .
                ' <input name="contact_email" type="email" maxlength="255" required value="' . esc_attr($default_email) . '" /></label></p>';
            $html .= '<p><label>' . esc_html__('Prior qualification', 'ulms-university-gateway') . ' <select name="qualification_code" required>';
            $html .= '<option value="">' . esc_html__('Choose a qualification', 'ulms-university-gateway') . '</option>';
            foreach ($qualification_codes as $qualification_code) {
                $html .= '<option value="' . esc_attr($qualification_code) . '">' . esc_html($qualification_code) . '</option>';
            }
            $html .= '</select></label></p>';
            $html .= '<p><label>' . esc_html__('Qualification score (0–100)', 'ulms-university-gateway') .
                ' <input name="qualification_score" type="number" min="0" max="100" step="0.01" required /></label></p>';
            $html .= '<p><label><input name="confirm_details" type="checkbox" value="1" required /> ' .
                esc_html__('I confirm that the information in this application is accurate.', 'ulms-university-gateway') . '</label></p>';
            $html .= '<button type="submit">' . esc_html__('Submit application', 'ulms-university-gateway') . '</button>';
            $html .= '</form></article>';
        }
        return $html . '</section>';
    }

    private function render_link_prompt(string $message = ''): string
    {
        $url = wp_nonce_url(admin_url('admin-post.php?action=ulms_wp_oidc_start'), 'ulms_wp_oidc_start');
        $html = '<div class="ulms-wp-portal">';
        if ($message !== '') {
            $html .= '<p>' . esc_html($message) . '</p>';
        }
        $html .= '<p>' . esc_html__('Connect your institutional account to view the academic services available to your role.', 'ulms-university-gateway') . '</p>';
        $html .= '<p><a href="' . esc_url($url) . '">' . esc_html__('Connect institutional account', 'ulms-university-gateway') . '</a></p>';
        if (is_user_logged_in() && get_user_meta(get_current_user_id(), self::SUBJECT_META, true) !== '') {
            $html .= '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
            $html .= '<input type="hidden" name="action" value="ulms_wp_oidc_unlink" />';
            $html .= wp_nonce_field('ulms_wp_oidc_unlink', '_wpnonce', true, false);
            $html .= '<button type="submit">' . esc_html__('Unlink previous institutional account', 'ulms-university-gateway') . '</button>';
            $html .= '</form>';
        }
        $html .= '</div>';
        return $html;
    }

    /**
     * Render only an explicit allowlist of public catalogue/intake fields.
     *
     * @param array<string, mixed> $result
     * @param string[] $fields
     */
    private function render_api_section(string $title, array $result, array $fields): string
    {
        $html = '<section class="ulms-wp-section"><h2>' . esc_html($title) . '</h2>';
        if (empty($result['ok']) || !isset($result['data']) || !is_array($result['data'])) {
            $html .= '<p>' . esc_html__('This information is unavailable to the current institutional account or the ULMS API could not be reached.', 'ulms-university-gateway') . '</p></section>';
            return $html;
        }
        $data = $result['data'];
        if (isset($data['items']) && is_array($data['items'])) {
            $records = $data['items'];
        } elseif ($data === [] || array_keys($data) === range(0, count($data) - 1)) {
            // The calendar API returns a bounded array; course and intake APIs return an items envelope.
            $records = $data;
        } else {
            $html .= '<p>' . esc_html__('The ULMS API returned an unsupported response format.', 'ulms-university-gateway') . '</p></section>';
            return $html;
        }
        if ($records === []) {
            $html .= '<p>' . esc_html__('No records are currently available.', 'ulms-university-gateway') . '</p></section>';
            return $html;
        }
        $html .= '<ul>';
        foreach (array_slice($records, 0, 25) as $record) {
            if (!is_array($record)) {
                continue;
            }
            $parts = [];
            foreach ($fields as $field) {
                if (isset($record[$field]) && (is_string($record[$field]) || is_int($record[$field]) || is_float($record[$field]))) {
                    $value = trim(substr((string) $record[$field], 0, 500));
                    if ($value !== '') {
                        $parts[] = '<span class="ulms-wp-field"><strong>' . esc_html(ucwords(preg_replace('/([a-z])([A-Z])/', '$1 $2', $field))) . ':</strong> ' . esc_html($value) . '</span>';
                    }
                }
            }
            if ($parts !== []) {
                $html .= '<li>' . implode(' · ', $parts) . '</li>';
            }
        }
        $html .= '</ul></section>';
        return $html;
    }
}
