# Checkemail

Сервис для определение корректности введённого в поле e-mail и того, что поле заполняется человеком. Обычно применяется в формах регистрации на сайтах.
Принцип действия основан на отслеживании того, что поле действительно заполняется при заполнении формы, и отправляется именно та форма, которая была выслана пользователю. Также производится проверка домена и валидация e-mail, что позволяет избежать неверно заполненных адресов при регистрации.

## 1. Установка

jQuery не нужен. Добавьте checkemail на страницу:
```
<script type="text/javascript" src="//eterfund.ru/api/email/svcCheckEmail.js"></script>
```

## 2. Использование

Checkemail, по сути, состоит из трёх частей:
1. Клиентский скрипт на JavaScript
2. Серверный код вычисления хэша
3. Код проверки хэша на сайте

### 2.1 Настройка клиента

Чтобы связать checkEmail с нужным полем на странице, задайте полю
класс svcCheckEmail:
```
<input type='email' class='svcCheckEmail'>
```

И добавьте скрытое поле в форму:
```
<input type="hidden" name="emailhash" value="valuable" />
```

После этого checkEmail сам добавит нужные обработчики и всё должно заработать.
Checkemail будет обращаться к серверу и подставлять вычисленный хэш в скрытое поле.

### 2.2 Проверка на сервере

На сервере в обработчике формы вам нужно проверять значение emailhash.
Пример кода на PHP, который проверяет соответствие emailhash:
```
function get_client_ip()
{
    $ipaddress = '';
    if (isset($_SERVER['HTTP_CLIENT_IP']))
        $ipaddress = $_SERVER['HTTP_CLIENT_IP'];
    else if(isset($_SERVER['HTTP_X_FORWARDED_FOR']))
        $ipaddress = $_SERVER['HTTP_X_FORWARDED_FOR'];
    else if(isset($_SERVER['HTTP_X_FORWARDED']))
        $ipaddress = $_SERVER['HTTP_X_FORWARDED'];
    else if(isset($_SERVER['HTTP_FORWARDED_FOR']))
        $ipaddress = $_SERVER['HTTP_FORWARDED_FOR'];
    else if(isset($_SERVER['HTTP_FORWARDED']))
        $ipaddress = $_SERVER['HTTP_FORWARDED'];
    else if(isset($_SERVER['REMOTE_ADDR']))
        $ipaddress = $_SERVER['REMOTE_ADDR'];
    else
        $ipaddress = 'UNKNOWN';
    return $ipaddress;
}
  
  
function get_emailhash($email)
{
    $http_referer = $_SERVER['HTTP_REFERER'];
    $domain = parse_url($http_referer, PHP_URL_HOST);
    $ip = get_client_ip();
    # Due strange providers who change IP on every request
    $net = preg_replace( '_(\d+)\.(\d+)\.(\d+)\.(\d+)$_', '$1.$2.$3', $ip );
    return md5($domain.$net.$email);
}

$expectedEmailhash = get_emailhash($data['email']);
if ($data['emailhash'] != $expectedEmailhash) {
  // Проверка не пройдена
}
```

Обратите внимание, что если вы используете обратный прокси (например, nginx), то
необходимо настроить проброс IP-адреса клиента через заголовок X-Forwarded-For.

### 2.2a Проверка через сервис (рекомендуется)

Старый `emailhash` считается без секрета, поэтому его может вычислить кто угодно. Новый токен подписан
секретом сервиса и действует 30 минут. Добавьте в форму второе скрытое поле:
```
<input type="hidden" name="emailhash2" value="" />
```
`svcCheckEmail.js` заполнит его токеном. На сервере спросите у сервиса, верный ли токен
(`domain` — домен вашего сайта, `ip` — адрес пользователя, каким его видит ваш сервер, лучше `REMOTE_ADDR`):
```
$ch = curl_init('https://eterfund.ru/api/email/svcVerifyEmail.php');
curl_setopt_array($ch, array(CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 5,
    CURLOPT_POSTFIELDS => http_build_query(array(
        'email' => $_POST['email'], 'hash2' => $_POST['emailhash2'],
        'domain' => 'example.com', 'ip' => $_SERVER['REMOTE_ADDR']))));
$r = json_decode(curl_exec($ch), true);
if (empty($r['ok'])) {
    // проверка не пройдена: $r['error'] = mismatch | expired | bad_token | bad_ip | bad_request | not_configured
}
```
Токен привязан к e-mail, домену сайта и сети клиента (/24 для IPv4). Если сервис недоступен, решайте сами, пропускать
ли форму. Сервис настраивается файлом `svcEmail.config.php` (образец `svcEmail.config.php.example`): секрет и,
если сервис за прокси, заголовок с адресом клиента, который прокси перезаписывает (`ip_header`).

### 2.3 Дополнительные возможности

- *Отключение стилей.* Checkemail применяет стили к полю ввода, но иногда это мешает.
Чтобы отключить стили checkemail, добавьте класс svcCheckEmail-nostyle на `<input>`.
- *Вызов checkemail вручную.* Иногда необходимо вызвать checkemail вручную - например,
если форма отправляется через асинхронный запрос (XHR/fetch). Для этого есть метод
`window.checkEmail(callback)`, где `callback` - функция вида `function (valid) { ... }`.
