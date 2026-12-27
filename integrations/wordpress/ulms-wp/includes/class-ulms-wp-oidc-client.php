<?php

if (!defined('ABSPATH')) {
    exit;
}

/**
 * OIDC Authorization Code + PKCE client for a public WordPress client.
 *
 * No client secret or refresh token is accepted or persisted. ID tokens are
 * verified locally; ULMS independently verifies access tokens and resolves
 * permissions and tenant membership from its trusted identity directory.
 */
final class ULMS_WP_OIDC_Client
{
    private const MAX_RESPONSE_BYTES = 131072;

    public function normalize_issuer(string $issuer): string|false
    {
        $issuer = trim($issuer);
        if ($issuer === '' || preg_match('/[\r\n]/', $issuer)) {
            return false;
        }
        $parts = wp_parse_url($issuer);
        if (!is_array($parts) || ($parts['scheme'] ?? '') !== 'https' ||
            empty($parts['host']) || isset($parts['user']) || isset($parts['pass']) ||
            isset($parts['query']) || isset($parts['fragment']) ||
            (isset($parts['port']) && (int) $parts['port'] !== 443)) {
            return false;
        }
        $host = strtolower((string) $parts['host']);
        if ($host === 'localhost' || str_ends_with($host, '.localhost') ||
            filter_var($host, FILTER_VALIDATE_IP)) {
            return false;
        }
        return $issuer;
    }

    private function valid_endpoint(string $url): bool
    {
        $parts = wp_parse_url($url);
        if (!is_array($parts) || ($parts['scheme'] ?? '') !== 'https' ||
            empty($parts['host']) || isset($parts['user']) || isset($parts['pass']) ||
            isset($parts['fragment']) ||
            (isset($parts['port']) && (int) $parts['port'] !== 443)) {
            return false;
        }
        $host = strtolower((string) $parts['host']);
        return $host !== 'localhost' && !str_ends_with($host, '.localhost') &&
            !filter_var($host, FILTER_VALIDATE_IP);
    }

    /**
     * @return array<string, mixed>|false
     */
    public function discovery(string $issuer): array|false
    {
        $issuer = $this->normalize_issuer($issuer);
        if ($issuer === false) {
            return false;
        }

        $url = rtrim($issuer, '/') . '/.well-known/openid-configuration';
        $response = wp_safe_remote_get($url, [
            'timeout' => 8,
            'redirection' => 0,
            'sslverify' => true,
            'reject_unsafe_urls' => true,
            'limit_response_size' => self::MAX_RESPONSE_BYTES,
            'headers' => ['Accept' => 'application/json'],
        ]);
        $data = $this->decode_response($response);
        if (!is_array($data) || ($data['issuer'] ?? null) !== $issuer) {
            return false;
        }
        foreach (['authorization_endpoint', 'token_endpoint', 'jwks_uri'] as $key) {
            if (!isset($data[$key]) || !is_string($data[$key]) || !$this->valid_endpoint($data[$key])) {
                return false;
            }
        }
        $methods = $data['code_challenge_methods_supported'] ?? [];
        if (!is_array($methods) || (isset($data['code_challenge_methods_supported']) && !in_array('S256', $methods, true))) {
            return false;
        }
        $responses = $data['response_types_supported'] ?? [];
        if (!is_array($responses) || !in_array('code', $responses, true)) {
            return false;
        }
        $grants = $data['grant_types_supported'] ?? ['authorization_code'];
        if (!is_array($grants) || !in_array('authorization_code', $grants, true)) {
            return false;
        }
        return $data;
    }

    public function authorization_url(
        array $settings,
        string $state,
        string $nonce,
        string $challenge,
        string $redirect_uri
    ): string|false {
        $issuer = (string) ($settings['oidc_issuer'] ?? '');
        $client_id = (string) ($settings['oidc_client_id'] ?? '');
        $api_audience = trim((string) ($settings['oidc_api_audience'] ?? ''));
        if ($client_id === '' || strlen($client_id) > 512 || $api_audience === '' || strlen($api_audience) > 512 || !$this->valid_endpoint($redirect_uri)) {
            return false;
        }
        $metadata = $this->discovery($issuer);
        if ($metadata === false) {
            return false;
        }
        return add_query_arg([
            'client_id' => $client_id,
            'redirect_uri' => $redirect_uri,
            'response_type' => 'code',
            'scope' => 'openid',
            'resource' => $api_audience,
            'state' => $state,
            'nonce' => $nonce,
            'code_challenge' => $challenge,
            'code_challenge_method' => 'S256',
        ], (string) $metadata['authorization_endpoint']);
    }

    /**
     * Exchange an authorization code and validate the returned ID token.
     *
     * @return array{sub: string, access_token: string, expires_at: int}|false
     */
    public function exchange_code(
        array $settings,
        string $code,
        string $verifier,
        string $redirect_uri,
        string $nonce
    ): array|false {
        $issuer = (string) ($settings['oidc_issuer'] ?? '');
        $client_id = (string) ($settings['oidc_client_id'] ?? '');
        if ($code === '' || strlen($code) > 4096 || strlen($verifier) < 43 ||
            strlen($verifier) > 128 || !$this->valid_endpoint($redirect_uri) ||
            $client_id === '') {
            return false;
        }
        $metadata = $this->discovery($issuer);
        if ($metadata === false) {
            return false;
        }

        $response = wp_safe_remote_post((string) $metadata['token_endpoint'], [
            'timeout' => 10,
            'redirection' => 0,
            'sslverify' => true,
            'reject_unsafe_urls' => true,
            'limit_response_size' => self::MAX_RESPONSE_BYTES,
            'headers' => ['Accept' => 'application/json'],
            'body' => [
                'grant_type' => 'authorization_code',
                'code' => $code,
                'redirect_uri' => $redirect_uri,
                'client_id' => $client_id,
                'code_verifier' => $verifier,
            ],
        ]);
        $tokens = $this->decode_response($response);
        if (!is_array($tokens) ||
            !isset($tokens['access_token'], $tokens['id_token'], $tokens['expires_in']) ||
            !is_string($tokens['access_token']) || strlen($tokens['access_token']) > 8192 ||
            !preg_match('/^[A-Za-z0-9._~+\/-]+=*$/D', $tokens['access_token']) ||
            !is_string($tokens['id_token']) || strlen($tokens['id_token']) > 16384 ||
            strtolower((string) ($tokens['token_type'] ?? '')) !== 'bearer' ||
            !is_numeric($tokens['expires_in'])) {
            return false;
        }
        if (!is_int($tokens['expires_in'])) {
            return false;
        }
        $expires_in = $tokens['expires_in'];
        if ($expires_in < 30 || $expires_in > 3600) {
            return false;
        }

        $subject = $this->verify_id_token(
            $tokens['id_token'],
            $metadata,
            $client_id,
            $nonce,
            $tokens['access_token']
        );
        if ($subject === false) {
            return false;
        }
        $access_subject = $this->verify_access_token_subject($tokens['access_token'], $metadata);
        if ($access_subject === false || !hash_equals($subject, $access_subject)) {
            return false;
        }

        return [
            'sub' => $subject,
            'access_token' => $tokens['access_token'],
            'expires_at' => time() + $expires_in,
        ];
    }

    /**
     * @param array<string, mixed> $metadata
     */
    /**
     * Verify the ULMS API JWT signature and subject. The API independently
     * checks audience, revocation, tenant membership and permissions.
     */
    private function verify_access_token_subject(string $token, array $metadata): string|false
    {
        if (!function_exists('openssl_verify')) {
            return false;
        }
        $segments = explode('.', $token);
        if (count($segments) !== 3) return false;
        [$encoded_header, $encoded_claims, $encoded_signature] = $segments;
        $header = $this->decode_jwt_segment($encoded_header);
        $claims = $this->decode_jwt_segment($encoded_claims);
        $signature = $this->base64url_decode($encoded_signature);
        if (!is_array($header) || !is_array($claims) || $signature === false ||
            ($header['alg'] ?? null) !== 'RS256' ||
            (isset($header['typ']) && $header['typ'] !== 'JWT') ||
            isset($header['crit']) || (isset($header['b64']) && $header['b64'] !== true) ||
            !is_string($header['kid'] ?? null) || $header['kid'] === '') return false;

        $response = wp_safe_remote_get((string) $metadata['jwks_uri'], [
            'timeout' => 8, 'redirection' => 0, 'sslverify' => true,
            'reject_unsafe_urls' => true, 'limit_response_size' => self::MAX_RESPONSE_BYTES,
            'headers' => ['Accept' => 'application/json'],
        ]);
        $jwks = $this->decode_response($response);
        if (!is_array($jwks) || !isset($jwks['keys']) || !is_array($jwks['keys']) || count($jwks['keys']) > 20) return false;
        $matching = null;
        foreach ($jwks['keys'] as $key) {
            if (is_array($key) && ($key['kid'] ?? null) === $header['kid'] &&
                ($key['kty'] ?? null) === 'RSA' &&
                (!isset($key['use']) || $key['use'] === 'sig') &&
                (!isset($key['alg']) || $key['alg'] === 'RS256') &&
                (!isset($key['key_ops']) || (is_array($key['key_ops']) && in_array('verify', $key['key_ops'], true)))) {
                $matching = $key;
                break;
            }
        }
        if (!is_array($matching) || !is_string($matching['n'] ?? null) || !is_string($matching['e'] ?? null)) return false;
        $pem = $this->rsa_jwk_to_pem($matching['n'], $matching['e']);
        if ($pem === false || openssl_verify($encoded_header . '.' . $encoded_claims, $signature, $pem, OPENSSL_ALGO_SHA256) !== 1) return false;

        $now = time();
        $subject = $claims['sub'] ?? null;
        $issued_at = $claims['iat'] ?? null;
        $expires = $claims['exp'] ?? null;
        $token_id = $claims['jti'] ?? null;
        if (($claims['iss'] ?? null) !== ($metadata['issuer'] ?? null) ||
            !is_string($subject) || $subject === '' || strlen($subject) > 128 ||
            !is_string($token_id) || $token_id === '' || strlen($token_id) > 128 ||
            !is_int($issued_at) || $issued_at > $now + 60 ||
            !is_int($expires) || $expires <= $now - 60 ||
            $expires <= $issued_at || $expires - $issued_at > 3600 ||
            (isset($claims['nbf']) && (!is_int($claims['nbf']) || $claims['nbf'] > $now + 60))) return false;
        return $subject;
    }

    private function verify_id_token(
        string $token,
        array $metadata,
        string $client_id,
        string $expected_nonce,
        string $access_token
    ): string|false {
        if (!function_exists('openssl_verify')) {
            return false;
        }
        $segments = explode('.', $token);
        if (count($segments) !== 3) {
            return false;
        }
        [$encoded_header, $encoded_claims, $encoded_signature] = $segments;
        $header = $this->decode_jwt_segment($encoded_header);
        $claims = $this->decode_jwt_segment($encoded_claims);
        $signature = $this->base64url_decode($encoded_signature);
        if (!is_array($header) || !is_array($claims) || $signature === false ||
            ($header['alg'] ?? null) !== 'RS256' ||
            (isset($header['typ']) && $header['typ'] !== 'JWT') ||
            isset($header['crit']) || (isset($header['b64']) && $header['b64'] !== true) ||
            !is_string($header['kid'] ?? null) || $header['kid'] === '') {
            return false;
        }

        $jwks_response = wp_safe_remote_get((string) $metadata['jwks_uri'], [
            'timeout' => 8,
            'redirection' => 0,
            'sslverify' => true,
            'reject_unsafe_urls' => true,
            'limit_response_size' => self::MAX_RESPONSE_BYTES,
            'headers' => ['Accept' => 'application/json'],
        ]);
        $jwks = $this->decode_response($jwks_response);
        if (!is_array($jwks) || !isset($jwks['keys']) || !is_array($jwks['keys']) ||
            count($jwks['keys']) > 20) {
            return false;
        }

        $matching = null;
        foreach ($jwks['keys'] as $key) {
            if (is_array($key) && ($key['kid'] ?? null) === $header['kid'] &&
                ($key['kty'] ?? null) === 'RSA' &&
                (!isset($key['use']) || $key['use'] === 'sig') &&
                (!isset($key['alg']) || $key['alg'] === 'RS256') &&
                (!isset($key['key_ops']) || (is_array($key['key_ops']) && in_array('verify', $key['key_ops'], true)))) {
                $matching = $key;
                break;
            }
        }
        if (!is_array($matching) || !isset($matching['n'], $matching['e']) ||
            !is_string($matching['n']) || !is_string($matching['e'])) {
            return false;
        }
        $pem = $this->rsa_jwk_to_pem($matching['n'], $matching['e']);
        if ($pem === false) {
            return false;
        }

        $verified = openssl_verify(
            $encoded_header . '.' . $encoded_claims,
            $signature,
            $pem,
            OPENSSL_ALGO_SHA256
        );
        if ($verified !== 1) {
            return false;
        }

        $now = time();
        $audience = $claims['aud'] ?? null;
        $audience_matches = is_string($audience)
            ? hash_equals($client_id, $audience)
            : (is_array($audience) && count($audience) <= 10 && in_array($client_id, $audience, true));
        if (($claims['iss'] ?? null) !== ($metadata['issuer'] ?? null) ||
            !$audience_matches ||
            (is_array($audience) && count($audience) > 1 && ($claims['azp'] ?? null) !== $client_id) ||
            (isset($claims['azp']) && $claims['azp'] !== $client_id) ||
            !is_string($claims['sub'] ?? null) || $claims['sub'] === '' || strlen($claims['sub']) > 128 ||
            !is_string($claims['nonce'] ?? null) || !hash_equals($expected_nonce, $claims['nonce']) ||
            !is_int($claims['exp'] ?? null) || $claims['exp'] <= $now - 60 ||
            !is_int($claims['iat'] ?? null) || $claims['iat'] > $now + 60 ||
            $claims['exp'] <= $claims['iat'] || $claims['exp'] - $claims['iat'] > 3600 ||
            (isset($claims['nbf']) && (!is_int($claims['nbf']) || $claims['nbf'] > $now + 60))) {
            return false;
        }
        if (isset($claims['at_hash'])) {
            if (!is_string($claims['at_hash'])) {
                return false;
            }
            $access_hash = hash('sha256', $access_token, true);
            $expected_at_hash = rtrim(strtr(base64_encode(substr($access_hash, 0, 16)), '+/', '-_'), '=');
            if (!hash_equals($expected_at_hash, $claims['at_hash'])) {
                return false;
            }
        }
        return $claims['sub'];
    }

    private function decode_response($response): array|false
    {
        if (is_wp_error($response) || !is_array($response) ||
            (int) wp_remote_retrieve_response_code($response) < 200 ||
            (int) wp_remote_retrieve_response_code($response) >= 300) {
            return false;
        }
        $body = wp_remote_retrieve_body($response);
        if (!is_string($body) || strlen($body) > self::MAX_RESPONSE_BYTES) {
            return false;
        }
        $decoded = json_decode($body, true);
        return is_array($decoded) ? $decoded : false;
    }

    private function decode_jwt_segment(string $segment): array|false
    {
        $decoded = $this->base64url_decode($segment);
        if ($decoded === false) {
            return false;
        }
        $value = json_decode($decoded, true);
        return is_array($value) ? $value : false;
    }

    private function base64url_decode(string $value): string|false
    {
        if ($value === '' || !preg_match('/^[A-Za-z0-9_-]+$/D', $value)) {
            return false;
        }
        $decoded = base64_decode(strtr($value, '-_', '+/') . str_repeat('=', (4 - strlen($value) % 4) % 4), true);
        return $decoded !== false && rtrim(strtr(base64_encode($decoded), '+/', '-_'), '=') === $value
            ? $decoded
            : false;
    }

    private function der_length(int $length): string
    {
        if ($length < 128) {
            return chr($length);
        }
        $encoded = '';
        while ($length > 0) {
            $encoded = chr($length & 0xff) . $encoded;
            $length >>= 8;
        }
        return chr(0x80 | strlen($encoded)) . $encoded;
    }

    private function der(int $tag, string $value): string
    {
        return chr($tag) . $this->der_length(strlen($value)) . $value;
    }

    private function der_integer(string $value): string
    {
        $value = ltrim($value, "\0");
        if ($value === '' || (ord($value[0]) & 0x80) !== 0) {
            $value = "\0" . $value;
        }
        return $this->der(0x02, $value);
    }

    private function rsa_jwk_to_pem(string $modulus, string $exponent): string|false
    {
        $n = $this->base64url_decode($modulus);
        $e = $this->base64url_decode($exponent);
        if ($n === false || $e === false || strlen($n) < 256 || strlen($n) > 1024 || strlen($e) > 8) {
            return false;
        }
        $rsa = $this->der(0x30, $this->der_integer($n) . $this->der_integer($e));
        $algorithm = hex2bin('300d06092a864886f70d0101010500');
        if ($algorithm === false) {
            return false;
        }
        $spki = $this->der(0x30, $algorithm . $this->der(0x03, "\0" . $rsa));
        return "-----BEGIN PUBLIC KEY-----\n" .
            chunk_split(base64_encode($spki), 64, "\n") .
            "-----END PUBLIC KEY-----\n";
    }
}
