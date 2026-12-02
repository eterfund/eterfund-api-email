/* svcCheckEmail: проверка e-mail в поле формы. Без зависимостей (jQuery не нужен). */
(function () {
	'use strict';

	var BASE = '//eterfund.ru/api/email/';

	var STATUS_ERROR = 1, STATUS_INVALID = 2, STATUS_LOADING = 3, STATUS_NONE = 4, STATUS_SUCCESS = 5;
	var ERROR_WRONG_FORMAT = 'wrong_email_format', ERROR_EMPTY = 'empty';
	var NOTICE_GREEN = 'green', NOTICE_RED = 'red', NOTICE_YELLOW = 'yellow';
	var FIELD_LOADING = 'bg-loading', FIELD_SUCCESS = 'bg-true', FIELD_INVALID = 'bg-false';
	var NOTICE_HEIGHT = 51;

	var EMAIL_REGEX = /^([^@\s]+)@(([a-zA-Z0-9_-]+\.)+([a-zA-Z]{2,10}))$/;

	var noticeTimer, emailInput, emailNotice, modifyField;
	var noticeShow = false, status = STATUS_NONE;
	var lastNoticeType, lastNoticeMessage;
	var onSubmit = [];

	function setClasses(el, add, remove) {
		(remove || []).forEach(function (c) { el.classList.remove(c); });
		if (add) { el.classList.add(add); }
	}

	// Проверяем сначала локально, потом на сервере. callback(result) необязателен.
	function checkEmailFull(email, callback) {
		var done = function (result) {
			if (callback) {
				callback(result);
				onSubmit.forEach(function (cb) { cb(result); });
				onSubmit = [];
			}
		};

		if (!email.length) {
			setStatus(STATUS_NONE);
			done(false);
			return;
		}
		if (!checkEmailLocal(email)) {
			setStatus(STATUS_ERROR, getErrorMessage(ERROR_WRONG_FORMAT));
			done(false);
			return;
		}

		setStatus(STATUS_LOADING, getErrorMessage('check'));

		checkEmailOnServer(email, function (error, result) {
			if (error) {
				if (window.console) { console.error(error); }
				setStatus(STATUS_ERROR, 'Ошибка связи с сервером, проверка адреса не удалась.');
			} else if (result.success) {
				setStatus(STATUS_SUCCESS, 'Email адрес указан верно.');
				setHash(result.hash, result.hash2);
				done(true);
				return;
			} else {
				setStatus(STATUS_INVALID, getErrorMessage(result.message));
			}
			done(false);
		});
	}

	function checkEmailLocal(email) {
		return email.length > 5 && EMAIL_REGEX.test(email);
	}

	// callback(error, result): result = {success, message?, hash?, hash2?}
	function checkEmailOnServer(email, callback) {
		var xhr = new XMLHttpRequest();
		xhr.open('GET', BASE + 'svcCheckEmail.php?email=' + encodeURIComponent(email));
		xhr.onload = function () {
			if (xhr.status < 200 || xhr.status >= 300) {
				callback(new Error('Ошибка связи с сервером'), null);
				return;
			}
			var json;
			try {
				json = JSON.parse(xhr.responseText);
			} catch (e) {
				callback(e, null);
				return;
			}
			if (json.status === false) {
				callback(null, { message: json.error, success: false });
			} else {
				callback(null, { hash: json.hash, hash2: json.hash2, success: true });
			}
		};
		xhr.onerror = xhr.ontimeout = function () {
			callback(new Error('Ошибка связи с сервером'), null);
		};
		xhr.timeout = 30000;
		xhr.send();
	}

	function getEMail() {
		return String(emailInput.value || '').trim();
	}

	function getErrorMessage(error) {
		return {
			'dns_records_not_found': 'Проверьте e-mail, такой домен не обнаружен.',
			'typed_domain': 'Обнаружена опечатка в домене. Проверьте внимательно указанный вами e-mail.',
			'wrong_email_format': 'Что-то не так в написании адреса. Возможно, указаны лишние точки или пробелы.<br>Адрес должен иметь вид: <b>имя_пользователя@имя_домена</b> (например <b>somebody@example.com</b>)',
			'check': 'Идёт проверка адреса e-mail, это может занять несколько секунд.',
			'empty': 'Адрес email пустой. Необходимо ввести корректный адрес email.'
		}[error] || 'Введённый вами адрес недоступен. Пожалуйста, укажите корректный e-mail.';
	}

	function setHash(hash, hash2) {
		// Во все поля name=emailhash записываем hash, в name=emailhash2 — подписанный токен hash2
		var list = document.querySelectorAll('input[name="emailhash"]');
		for (var i = 0; i < list.length; i++) { list[i].value = hash; }
		list = document.querySelectorAll('input[name="emailhash2"]');
		for (i = 0; i < list.length; i++) { list[i].value = hash2 || ''; }
	}

	function setStatus(newStatus, message) {
		if (newStatus === STATUS_NONE) {
			closeNotice();
			return;
		}
		var noticeType, fieldType;
		if (newStatus === STATUS_LOADING) {
			noticeType = NOTICE_YELLOW; fieldType = FIELD_LOADING;
		} else if (newStatus === STATUS_SUCCESS) {
			noticeType = NOTICE_GREEN; fieldType = FIELD_SUCCESS;
		} else {
			noticeType = NOTICE_RED; fieldType = FIELD_INVALID;
		}
		status = newStatus;
		if (modifyField) {
			setClasses(emailInput, fieldType, [FIELD_INVALID, FIELD_LOADING, FIELD_SUCCESS]);
		}
		showNotice(noticeType, message);
	}

	function slide(show) {
		emailNotice.style.marginTop = show ? '0' : '-' + NOTICE_HEIGHT + 'px';
		noticeShow = show;
	}

	function closeNotice() {
		if (noticeShow) {
			clearTimeout(noticeTimer);
			slide(false);
		}
	}

	function showNotice(type, message) {
		var text, btn;
		if (!emailNotice) {
			emailNotice = document.createElement('div');
			emailNotice.id = 'svcCheckEmail_notice';
			emailNotice.style.transition = 'margin-top .3s';
			emailNotice.innerHTML = '<div class="notice_center_auto"><div id="notice_text"></div>' +
				'<div id="notice_close_btn">&nbsp;</div></div>';
			document.body.insertBefore(emailNotice, document.body.firstChild);
			emailNotice.querySelector('#notice_close_btn').addEventListener('click', closeNotice);
		}
		text = emailNotice.querySelector('#notice_text');
		btn = emailNotice.querySelector('#notice_close_btn');
		text.innerHTML = message;
		emailNotice.className = type;
		btn.className = type;

		lastNoticeType = type;
		lastNoticeMessage = message;

		if (!noticeShow) { slide(true); }
		// Скрываем через 7 секунд
		clearTimeout(noticeTimer);
		noticeTimer = setTimeout(function () { slide(false); }, 7000);
	}

	function showSameNotice() {
		showNotice(lastNoticeType, lastNoticeMessage);
	}

	function init() {
		emailInput = document.querySelector('.svcCheckEmail');
		if (!emailInput) { return; }

		var link = document.createElement('link');
		link.rel = 'stylesheet';
		link.type = 'text/css';
		link.href = BASE + 'svcCheckEmail.css';
		document.head.appendChild(link);

		var previousCheckValue;
		modifyField = !emailInput.classList.contains('svcCheckEmail-nostyle');
		var emailForm = emailInput.closest ? emailInput.closest('form') : emailInput.form;

		if (emailForm && !emailForm.classList.contains('manual')) {
			emailForm.addEventListener('submit', function (ev) {
				var email = getEMail();
				if (email === '') {
					setStatus(STATUS_ERROR, getErrorMessage(ERROR_EMPTY));
					ev.preventDefault();
					return;
				}
				if (status === STATUS_NONE || status === STATUS_LOADING) {
					// Проверка не выполнялась или идёт другая: проверяем заново и отправляем форму при успехе
					ev.preventDefault();
					checkEmailFull(email, function (result) {
						if (result) { HTMLFormElement.prototype.submit.call(emailForm); }
					});
					return;
				}
				if (status !== STATUS_SUCCESS) {
					ev.preventDefault();
					showSameNotice();
				}
			});
		}

		window.checkEmail = function (callback) {
			var email = getEMail();
			if (email === '') {
				setStatus(STATUS_ERROR, getErrorMessage(ERROR_EMPTY));
				callback(false);
				return;
			}
			checkEmailFull(email, function (result) { callback(result); });
		};

		emailInput.addEventListener('blur', function () {
			var email = getEMail();
			emailInput.value = email;
			if (previousCheckValue === email) { return; }
			previousCheckValue = email;
			checkEmailFull(email);
		});
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}
})();
