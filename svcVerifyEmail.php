<?php
// Проверка токена hash2 для серверов-потребителей.
// GET/POST: email, hash2, domain (домен вашего сайта), ip (адрес пользователя, каким его видит ваш сервер).
// Ответ JSON: {"ok":true} или {"ok":false,"error":"mismatch|expired|bad_token|bad_ip|bad_request|not_configured"}.
require_once dirname(__FILE__) . '/svcEmailToken.php';

header('Content-Type: application/json');
header('Cache-Control: no-store');

$p = $_POST + $_GET;
$email = isset($p['email']) ? (string) $p['email'] : '';
$hash2 = isset($p['hash2']) ? (string) $p['hash2'] : '';
$domain = isset($p['domain']) ? (string) $p['domain'] : '';
$ip = isset($p['ip']) ? (string) $p['ip'] : '';

if ($email === '' || $domain === '' || $ip === '' || strlen($email) > 320 || strlen($domain) > 255) {
	echo json_encode(array('ok' => false, 'error' => 'bad_request'));
	exit;
}

$err = svc_check_token($hash2, $email, $domain, $ip);
echo json_encode($err === null ? array('ok' => true) : array('ok' => false, 'error' => $err));
