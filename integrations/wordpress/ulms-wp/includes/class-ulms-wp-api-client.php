<?php

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Minimal unauthenticated liveness client.
 *
 * This deliberately does not imply readiness, authentication or tenant access.
 */
final class ULMS_WP_API_Client
{
    /**
     * Validate an API base URL and return its normalized form.
     */
    public function normalize_base_url(string $url): string|false
    {
        $url = trim($url);
        if ($url === '' || preg_match('/[\r\n]/', $url)) {
            return false;
        }

        $parts = wp_parse_url($url);
        if (!is_array($parts)
            || ($parts['scheme'] ?? '') !== 'https'
            || empty($parts['host'])
            || isset($parts['user'])
            || isset($parts['pass'])
            || isset($parts['query'])
            || isset($parts['fragment'])
        ) {
            return false;
        }

        if (isset($parts['port']) && (int) $parts['port'] !== 443) {
            return false;
        }

        $host = strtolower((string) $parts['host']);
        if ($host === 'localhost' || str_ends_with($host, '.localhost') || filter_var($host, FILTER_VALIDATE_IP)) {
            return false;
        }

        $path = isset($parts['path']) ? untrailingslashit($parts['path']) : '';
        return 'https://' . $host . $path;
    }

    /**
     * Probe only the fixed liveness path. No credentials or redirects.
     *
     * @return array{ok: bool, message: string, status?: int}
     */
    public function check_liveness(string $base_url): array
    {
        $normalized = $this->normalize_base_url($base_url);
        if ($normalized === false) {
            return ['ok' => false, 'message' => __('Enter a valid HTTPS API base URL.', 'ulms-university-gateway')];
        }

        $response = wp_safe_remote_get($normalized . '/api/health/live', [
            'timeout'             => 5,
            'redirection'         => 0,
            'sslverify'           => true,
            'reject_unsafe_urls'  => true,
            'limit_response_size' => 4096,
            'headers'             => ['Accept' => 'application/json'],
        ]);

        if (is_wp_error($response)) {
            return ['ok' => false, 'message' => __('The ULMS liveness endpoint could not be reached.', 'ulms-university-gateway')];
        }

        $status = (int) wp_remote_retrieve_response_code($response);
        if ($status >= 200 && $status < 300) {
            return ['ok' => true, 'message' => __('The ULMS liveness endpoint responded successfully. This does not verify application readiness.', 'ulms-university-gateway'), 'status' => $status];
        }

        return ['ok' => false, 'message' => __('The ULMS liveness endpoint returned an unsuccessful response.', 'ulms-university-gateway'), 'status' => $status];
    }
    /**
     * Perform a tenant-authorized, read-only request against the stable v1 integration API.
     * The bearer token is supplied per call and is never persisted by this client.
     *
     * @param array<string, string|int> $query
     * @return array{ok: bool, message: string, data?: mixed, status?: int}
     */
    public function get_v1(
        string $base_url,
        string $path,
        string $access_token,
        string $tenant_id,
        array $query = []
    ): array {
        $normalized = $this->normalize_base_url($base_url);
        if ($normalized === false
            || !in_array($path, ['/academic/courses', '/academic/calendars', '/admissions/intakes', '/student/me/profile', '/student/me/enrollments', '/student/me/available-offerings', '/student/me/released-results', '/admissions/me/applications', '/notifications/me', '/notifications/preferences/me', '/communications/announcements'], true)
            || $access_token === ''
            || strlen($access_token) > 8192
            || !preg_match('/^[A-Za-z0-9._~+\\/-]+=*$/D', $access_token)
            || !preg_match('/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/D', $tenant_id)
        ) {
            return ['ok' => false, 'message' => __('The ULMS API request configuration is invalid.', 'ulms-university-gateway')];
        }

        $allowed_query_keys = ['limit', 'offset', 'status', 'programId'];
        foreach ($query as $key => $value) {
            if (!in_array($key, $allowed_query_keys, true)
                || (!is_string($value) && !is_int($value))
                || (is_string($value) && (strlen($value) > 128 || preg_match('/[\\r\\n]/', $value)))
            ) {
                return ['ok' => false, 'message' => __('The ULMS API query is invalid.', 'ulms-university-gateway')];
            }
        }

        $url = add_query_arg($query, $normalized . '/api/v1' . $path);
        $response = wp_safe_remote_get($url, [
            'timeout'             => 8,
            'redirection'         => 0,
            'sslverify'           => true,
            'reject_unsafe_urls'  => true,
            'limit_response_size' => 262144,
            'headers'             => [
                'Accept'        => 'application/json',
                'Authorization' => 'Bearer ' . $access_token,
                'X-Tenant-ID'   => $tenant_id,
            ],
        ]);

        if (is_wp_error($response)) {
            return ['ok' => false, 'message' => __('The ULMS API request could not be completed.', 'ulms-university-gateway')];
        }

        $status = (int) wp_remote_retrieve_response_code($response);
        if ($status < 200 || $status >= 300) {
            return ['ok' => false, 'message' => __('The ULMS API returned an unsuccessful response.', 'ulms-university-gateway'), 'status' => $status];
        }

        $body = wp_remote_retrieve_body($response);
        try {
            $data = json_decode($body, true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException $exception) {
            return ['ok' => false, 'message' => __('The ULMS API returned an invalid JSON response.', 'ulms-university-gateway'), 'status' => $status];
        }

        if (!is_array($data)) {
            return ['ok' => false, 'message' => __('The ULMS API response has an unsupported format.', 'ulms-university-gateway'), 'status' => $status];
        }

        return ['ok' => true, 'message' => __('The ULMS API request succeeded.', 'ulms-university-gateway'), 'data' => $data, 'status' => $status];
    }

    /**
     * Update only the authenticated subject's communication preferences.
     *
     * @param array<string, array<string, bool>> $preferences
     * @return array{ok: bool, message: string, data?: array<string, mixed>, status?: int}
     */
    public function put_notification_preferences(string $base_url, array $preferences, ?string $expected_updated_at, string $access_token, string $tenant_id): array
    {
        $normalized = $this->normalize_base_url($base_url);
        $categories = ['academic', 'finance', 'service', 'system'];
        $channels = ['inApp', 'email', 'push'];
        if ($normalized === false ||
            $access_token === '' || strlen($access_token) > 8192 ||
            !preg_match('/^[A-Za-z0-9._~+\\/-]+=*$/D', $access_token) ||
            !preg_match('/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/D', $tenant_id) ||
            array_diff(array_keys($preferences), $categories) !== [] ||
            count($preferences) !== count($categories)) {
            return ['ok' => false, 'message' => __('The notification preference request is invalid.', 'ulms-university-gateway')];
        }
        foreach ($categories as $category) {
            if (!is_array($preferences[$category] ?? null) ||
                array_diff(array_keys($preferences[$category]), $channels) !== [] ||
                count($preferences[$category]) !== count($channels)) {
                return ['ok' => false, 'message' => __('The notification preference request is invalid.', 'ulms-university-gateway')];
            }
            foreach ($channels as $channel) {
                if (!is_bool($preferences[$category][$channel] ?? null)) {
                    return ['ok' => false, 'message' => __('The notification preference request is invalid.', 'ulms-university-gateway')];
                }
            }
        }
        if ($preferences['system']['inApp'] !== true ||
            ($expected_updated_at !== null &&
                (!preg_match('/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$/D', $expected_updated_at) ||
                    strtotime($expected_updated_at) === false))) {
            return ['ok' => false, 'message' => __('The notification preference request is invalid.', 'ulms-university-gateway')];
        }
        $payload = ['preferences' => $preferences];
        if ($expected_updated_at !== null) {
            $payload['expectedUpdatedAt'] = $expected_updated_at;
        }
        $body = wp_json_encode($payload);
        if (!is_string($body)) {
            return ['ok' => false, 'message' => __('The notification preferences could not be prepared.', 'ulms-university-gateway')];
        }
        $response = wp_safe_remote_request($normalized . '/api/v1/notifications/preferences/me', [
            'method' => 'PUT',
            'timeout' => 8,
            'redirection' => 0,
            'sslverify' => true,
            'reject_unsafe_urls' => true,
            'limit_response_size' => 32768,
            'headers' => [
                'Accept' => 'application/json',
                'Content-Type' => 'application/json; charset=utf-8',
                'Authorization' => 'Bearer ' . $access_token,
                'X-Tenant-ID' => $tenant_id,
            ],
            'body' => $body,
        ]);
        if (is_wp_error($response)) {
            return ['ok' => false, 'message' => __('The notification preferences could not be updated.', 'ulms-university-gateway')];
        }
        $status = (int) wp_remote_retrieve_response_code($response);
        if ($status < 200 || $status >= 300) {
            return ['ok' => false, 'message' => $status === 409
                ? __('Your preferences changed elsewhere. Reload this page before saving again.', 'ulms-university-gateway')
                : __('ULMS did not accept the notification preference update.', 'ulms-university-gateway'), 'status' => $status];
        }
        try {
            $data = json_decode(wp_remote_retrieve_body($response), true, 32, JSON_THROW_ON_ERROR);
        } catch (JsonException $exception) {
            return ['ok' => false, 'message' => __('ULMS returned an invalid notification preference response.', 'ulms-university-gateway'), 'status' => $status];
        }
        return is_array($data)
            ? ['ok' => true, 'message' => __('Your notification preferences were updated.', 'ulms-university-gateway'), 'data' => $data, 'status' => $status]
            : ['ok' => false, 'message' => __('ULMS returned an unsupported notification preference response.', 'ulms-university-gateway'), 'status' => $status];
    }

    /**
     * Submit only the applicant's own admissions application. ULMS derives the
     * applicant subject from the access token and never trusts a caller-supplied subject ID.
     *
     * @param array{intakeId: string, applicantName: string, contactEmail: string, qualificationCode: string, qualificationScore: int|float} $input
     * @return array{ok: bool, message: string, data?: array<string, mixed>, status?: int}
     */
    public function post_v1(string $base_url, string $path, string $access_token, string $tenant_id, array $input): array
    {
        $normalized = $this->normalize_base_url($base_url);
        $allowed_keys = ['intakeId', 'applicantName', 'contactEmail', 'qualificationCode', 'qualificationScore'];
        if ($normalized === false || $path !== '/admissions/applications' ||
            $access_token === '' || strlen($access_token) > 8192 ||
            !preg_match('/^[A-Za-z0-9._~+\\/-]+=*$/D', $access_token) ||
            !preg_match('/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/D', $tenant_id) ||
            array_diff(array_keys($input), $allowed_keys) !== [] ||
            count($input) !== count($allowed_keys) ||
            !is_string($input['intakeId'] ?? null) || !preg_match('/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/D', $input['intakeId']) ||
            !is_string($input['applicantName'] ?? null) || strlen(trim($input['applicantName'])) < 2 || strlen(trim($input['applicantName'])) > 120 ||
            !is_string($input['contactEmail'] ?? null) || strlen(trim($input['contactEmail'])) > 255 ||
            !filter_var(trim($input['contactEmail']), FILTER_VALIDATE_EMAIL) ||
            !is_string($input['qualificationCode'] ?? null) || !preg_match('/^[A-Z0-9][A-Z0-9._-]{1,31}$/D', $input['qualificationCode']) ||
            (!is_int($input['qualificationScore'] ?? null) && !is_float($input['qualificationScore'] ?? null)) ||
            !is_finite((float) $input['qualificationScore']) || $input['qualificationScore'] < 0 || $input['qualificationScore'] > 100) {
            return ['ok' => false, 'message' => __('The admissions application request is invalid.', 'ulms-university-gateway')];
        }
        $body = wp_json_encode([
            'intakeId' => $input['intakeId'],
            'applicantName' => trim($input['applicantName']),
            'contactEmail' => strtolower(trim($input['contactEmail'])),
            'qualificationCode' => $input['qualificationCode'],
            'qualificationScore' => $input['qualificationScore'],
        ]);
        if (!is_string($body)) {
            return ['ok' => false, 'message' => __('The admissions application could not be prepared.', 'ulms-university-gateway')];
        }
        $response = wp_safe_remote_post($normalized . '/api/v1' . $path, [
            'timeout' => 10,
            'redirection' => 0,
            'sslverify' => true,
            'reject_unsafe_urls' => true,
            'limit_response_size' => 65536,
            'headers' => [
                'Accept' => 'application/json',
                'Content-Type' => 'application/json; charset=utf-8',
                'Authorization' => 'Bearer ' . $access_token,
                'X-Tenant-ID' => $tenant_id,
            ],
            'body' => $body,
        ]);
        if (is_wp_error($response)) {
            return ['ok' => false, 'message' => __('The admissions application could not be submitted.', 'ulms-university-gateway')];
        }
        $status = (int) wp_remote_retrieve_response_code($response);
        if ($status < 200 || $status >= 300) {
            return ['ok' => false, 'message' => __('ULMS did not accept the admissions application. Check eligibility and intake status.', 'ulms-university-gateway'), 'status' => $status];
        }
        try {
            $data = json_decode(wp_remote_retrieve_body($response), true, 64, JSON_THROW_ON_ERROR);
        } catch (JsonException $exception) {
            return ['ok' => false, 'message' => __('ULMS returned an invalid admissions application response.', 'ulms-university-gateway'), 'status' => $status];
        }
        return is_array($data)
            ? ['ok' => true, 'message' => __('Your admissions application was submitted to ULMS.', 'ulms-university-gateway'), 'data' => $data, 'status' => $status]
            : ['ok' => false, 'message' => __('ULMS returned an unsupported admissions application response.', 'ulms-university-gateway'), 'status' => $status];
    }

    /**
     * Mark only the authenticated subject's own notification as read.
     *
     * @return array{ok: bool, message: string, data?: array<string, mixed>, status?: int}
     */
    public function patch_notification_read(string $base_url, string $notification_id, string $access_token, string $tenant_id): array
    {
        $normalized = $this->normalize_base_url($base_url);
        if ($normalized === false ||
            !preg_match('/^[0-9a-f-]{36}$/iD', $notification_id) ||
            $access_token === '' || strlen($access_token) > 8192 ||
            !preg_match('/^[A-Za-z0-9._~+\\/-]+=*$/D', $access_token) ||
            !preg_match('/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/D', $tenant_id)) {
            return ['ok' => false, 'message' => __('The notification update request is invalid.', 'ulms-university-gateway')];
        }
        $response = wp_safe_remote_request($normalized . '/api/v1/notifications/me/' . rawurlencode($notification_id) . '/read', [
            'method' => 'PATCH',
            'timeout' => 8,
            'redirection' => 0,
            'sslverify' => true,
            'reject_unsafe_urls' => true,
            'limit_response_size' => 16384,
            'headers' => [
                'Accept' => 'application/json',
                'Authorization' => 'Bearer ' . $access_token,
                'X-Tenant-ID' => $tenant_id,
            ],
        ]);
        if (is_wp_error($response)) {
            return ['ok' => false, 'message' => __('The notification could not be updated.', 'ulms-university-gateway')];
        }
        $status = (int) wp_remote_retrieve_response_code($response);
        if ($status < 200 || $status >= 300) {
            return ['ok' => false, 'message' => __('ULMS did not accept the notification update.', 'ulms-university-gateway'), 'status' => $status];
        }
        try {
            $data = json_decode(wp_remote_retrieve_body($response), true, 32, JSON_THROW_ON_ERROR);
        } catch (JsonException $exception) {
            return ['ok' => false, 'message' => __('ULMS returned an invalid notification update response.', 'ulms-university-gateway'), 'status' => $status];
        }
        return is_array($data)
            ? ['ok' => true, 'message' => __('Notification marked as read.', 'ulms-university-gateway'), 'data' => $data, 'status' => $status]
            : ['ok' => false, 'message' => __('ULMS returned an unsupported notification update response.', 'ulms-university-gateway'), 'status' => $status];
    }

    /**
     * Ask ULMS for the authenticated subject's verified tenant memberships.
     * This route is explicitly allowed without selecting a tenant.
     *
     * @return array{ok: bool, message: string, data?: array<string, mixed>, status?: int}
     */
    public function get_auth_session(string $base_url, string $access_token): array
    {
        $normalized = $this->normalize_base_url($base_url);
        if ($normalized === false || $access_token === '' || strlen($access_token) > 8192 ||
            !preg_match('/^[A-Za-z0-9._~+\\/-]+=*$/D', $access_token)) {
            return ['ok' => false, 'message' => __('The ULMS session request configuration is invalid.', 'ulms-university-gateway')];
        }
        $response = wp_safe_remote_get($normalized . '/api/auth/session', [
            'timeout' => 8,
            'redirection' => 0,
            'sslverify' => true,
            'reject_unsafe_urls' => true,
            'limit_response_size' => 32768,
            'headers' => [
                'Accept' => 'application/json',
                'Authorization' => 'Bearer ' . $access_token,
            ],
        ]);
        if (is_wp_error($response)) {
            return ['ok' => false, 'message' => __('The ULMS identity session could not be retrieved.', 'ulms-university-gateway')];
        }
        $status = (int) wp_remote_retrieve_response_code($response);
        if ($status < 200 || $status >= 300) {
            return ['ok' => false, 'message' => __('The ULMS identity session could not be verified.', 'ulms-university-gateway'), 'status' => $status];
        }
        try {
            $data = json_decode(wp_remote_retrieve_body($response), true, 32, JSON_THROW_ON_ERROR);
        } catch (JsonException $exception) {
            return ['ok' => false, 'message' => __('The ULMS identity session response was invalid.', 'ulms-university-gateway'), 'status' => $status];
        }
        if (!is_array($data) || !is_string($data['subjectId'] ?? null) || $data['subjectId'] === '' ||
            strlen($data['subjectId']) > 128 || $data['subjectId'] !== trim($data['subjectId']) ||
            !is_array($data['tenantIds'] ?? null) || count($data['tenantIds']) < 1 ||
            count($data['tenantIds']) > 100 ||
            array_keys($data['tenantIds']) !== range(0, count($data['tenantIds']) - 1)) {
            return ['ok' => false, 'message' => __('The ULMS identity session response was incomplete.', 'ulms-university-gateway'), 'status' => $status];
        }
        $tenant_ids = [];
        foreach ($data['tenantIds'] as $tenant_id) {
            if (!is_string($tenant_id) || !preg_match('/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/D', $tenant_id) ||
                in_array($tenant_id, $tenant_ids, true)) {
                return ['ok' => false, 'message' => __('The ULMS identity session membership list was invalid.', 'ulms-university-gateway'), 'status' => $status];
            }
            $tenant_ids[] = $tenant_id;
        }
        if (isset($data['activeTenantId']) &&
            (!is_string($data['activeTenantId']) || !in_array($data['activeTenantId'], $tenant_ids, true))) {
            return ['ok' => false, 'message' => __('The ULMS active workspace was invalid.', 'ulms-university-gateway'), 'status' => $status];
        }
        $session_data = [
            'subjectId' => $data['subjectId'],
            'tenantIds' => $tenant_ids,
        ];
        if (isset($data['activeTenantId'])) {
            $session_data['activeTenantId'] = $data['activeTenantId'];
        }
        return [
            'ok' => true,
            'message' => __('The ULMS identity session was verified.', 'ulms-university-gateway'),
            'data' => $session_data,
            'status' => $status,
        ];
    }

    /**
     * Revoke the current access token using ULMS's authenticated logout route.
     */
    public function revoke_session(string $base_url, string $access_token): bool
    {
        $normalized = $this->normalize_base_url($base_url);
        if ($normalized === false || $access_token === '' || strlen($access_token) > 8192 ||
            !preg_match('/^[A-Za-z0-9._~+\\/-]+=*$/D', $access_token)) {
            return false;
        }
        $response = wp_safe_remote_post($normalized . '/api/auth/logout', [
            'timeout' => 8,
            'redirection' => 0,
            'sslverify' => true,
            'reject_unsafe_urls' => true,
            'limit_response_size' => 16384,
            'headers' => [
                'Accept' => 'application/json',
                'Authorization' => 'Bearer ' . $access_token,
            ],
        ]);
        if (is_wp_error($response)) {
            return false;
        }
        $status = (int) wp_remote_retrieve_response_code($response);
        return $status >= 200 && $status < 300;
    }

}
