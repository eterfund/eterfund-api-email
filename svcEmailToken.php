<?php
// Подписанный токен проверки e-mail (hash2): "<время>.<HMAC-SHA256>".
// Секрет и настройки лежат в svcEmail.config.php (не в git, образец svcEmail.config.php.example).

const SVC_TOKEN_TTL = 1800; // сколько секунд токен действителен

function svc_config()
{
	static $cfg = null;
	if ($cfg === null) {
		$file = dirname(__FILE__) . '/svcEmail.config.php';
		$cfg = is_file($file) ? (array) include $file : array();
	}
	return $cfg;
}

// Адрес клиента: только REMOTE_ADDR или один заголовок, названный в конфиге (ip_header),
// который наш nginx перезаписывает. Остальные заголовки (Client-IP и др.) клиент подделывает.
function svc_client_ip()
{
	$cfg = svc_config();
	$ip = '';
	if (!empty($cfg['ip_header'])) {
		$key = 'HTTP_' . strtoupper(str_replace('-', '_', $cfg['ip_header']));
		if (isset($_SERVER[$key])) {
			$ip = trim(explode(',', $_SERVER[$key])[0]);
		}
	}
	if ($ip === '' && isset($_SERVER['REMOTE_ADDR'])) {
		$ip = $_SERVER['REMOTE_ADDR'];
	}
	return $ip;
}

// Сеть клиента: /24 для IPv4, /48 для IPv6 (на случай смены адреса внутри сети провайдера).
function svc_net($ip)
{
	if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
		return preg_replace('_\.\d+$_', '', $ip);
	}
	if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6)) {
		$bin = inet_pton($ip);
		return bin2hex(substr($bin, 0, 6));
	}
	return '';
}

function svc_norm_domain($domain)
{
	$domain = strtolower((string) $domain);
	return preg_replace('_^www\._', '', $domain);
}

function svc_sign($email, $domain, $ip, $ts)
{
	$cfg = svc_config();
	if (empty($cfg['secret'])) {
		return null;
	}
	$data = 'v2|' . strtolower($email) . '|' . svc_norm_domain($domain) . '|' . svc_net($ip) . '|' . $ts;
	return hash_hmac('sha256', $data, $cfg['secret']);
}

// null, если секрет не настроен или адрес клиента неизвестен
function svc_make_token($email, $domain, $ip)
{
	if (svc_net($ip) === '') {
		return null;
	}
	$ts = time();
	$sig = svc_sign($email, $domain, $ip, $ts);
	return $sig === null ? null : $ts . '.' . $sig;
}

// Возвращает null, если токен верный, иначе код причины.
function svc_check_token($token, $email, $domain, $ip)
{
	if (empty(svc_config()['secret'])) {
		return 'not_configured';
	}
	if (!preg_match('_^(\d{9,11})\.([0-9a-f]{64})$_', (string) $token, $m)) {
		return 'bad_token';
	}
	$age = time() - (int) $m[1];
	if ($age > SVC_TOKEN_TTL || $age < -60) {
		return 'expired';
	}
	if (svc_net($ip) === '') {
		return 'bad_ip';
	}
	$expected = svc_sign($email, $domain, $ip, $m[1]);
	return hash_equals($expected, $m[2]) ? null : 'mismatch';
}
