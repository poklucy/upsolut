(function () {
    'use strict';

    var saveUrl = '/jsapi/cabinet.profile.notify-settings';
    var modalId = 'settingsNotify';

    function csrfToken() {
        if (window.ModalScenarioManager && typeof ModalScenarioManager.getCsrfToken === 'function') {
            if (typeof ModalScenarioManager.invalidateCsrfToken === 'function') {
                ModalScenarioManager.invalidateCsrfToken();
            }
            return ModalScenarioManager.getCsrfToken();
        }
        return fetch('/jsapi/csrf', { credentials: 'same-origin' })
            .then(function (r) { return r.json(); })
            .then(function (data) { return data && (data.token || data.csrf || data._csrf_token) || ''; });
    }

    function modal() {
        return document.getElementById(modalId);
    }

    function fillModal(item) {
        var root = modal();
        if (!root || !item) {
            return;
        }
        var title = root.querySelector('[data-notify-settings-title]');
        var typeInput = root.querySelector('[name="type_id"]');
        var mailRow = root.querySelector('[data-channel="mail"]');
        var notifyRow = root.querySelector('[data-channel="notify"]');
        var mailInput = root.querySelector('[name="stat_ismail"]');
        var notifyInput = root.querySelector('[name="stat_isnotify"]');
        if (title) {
            title.textContent = item.title || 'Оповещение';
        }
        if (typeInput) {
            typeInput.value = String(item.type_id || '');
        }
        if (mailRow) {
            mailRow.hidden = !item.allow_mail;
        }
        if (notifyRow) {
            notifyRow.hidden = !item.allow_notify;
        }
        if (mailInput) {
            mailInput.checked = !!item.mail;
            mailInput.disabled = !item.allow_mail;
        }
        if (notifyInput) {
            notifyInput.checked = !!item.notify;
            notifyInput.disabled = !item.allow_notify;
        }
    }

    function itemFromButton(btn) {
        return {
            type_id: parseInt(btn.getAttribute('data-type-id') || '0', 10) || 0,
            title: btn.getAttribute('data-title') || '',
            allow_mail: btn.getAttribute('data-allow-mail') === '1',
            allow_notify: btn.getAttribute('data-allow-notify') === '1',
            mail: btn.getAttribute('data-mail') === '1',
            notify: btn.getAttribute('data-notify') === '1'
        };
    }

    function applyItemToButton(item) {
        var btn = document.querySelector('.registration-settings [data-type-id="' + String(item.type_id) + '"]');
        if (!btn) {
            return;
        }
        btn.setAttribute('data-mail', item.mail ? '1' : '0');
        btn.setAttribute('data-notify', item.notify ? '1' : '0');
        btn.setAttribute('data-allow-mail', item.allow_mail ? '1' : '0');
        btn.setAttribute('data-allow-notify', item.allow_notify ? '1' : '0');
        btn.setAttribute('data-title', item.title || '');
        var row = btn.closest('.settings-item');
        var channels = row ? row.querySelector('.setting-text') : null;
        if (channels) {
            var lines = item.channel_lines || [];
            if (!lines.length && item.channels) {
                lines = String(item.channels).split('\n');
            }
            channels.textContent = '';
            lines.forEach(function (line) {
                var el = document.createElement('div');
                el.textContent = line;
                channels.appendChild(el);
            });
        }
    }

    function closeModal() {
        var root = modal();
        if (!root) {
            return;
        }
        var closer = root.querySelector('.close');
        if (closer) {
            closer.click();
            return;
        }
        root.style.display = 'none';
    }

    document.addEventListener('click', function (e) {
        var btn = e.target.closest('.registration-settings [data-modal="' + modalId + '"]');
        if (!btn) {
            return;
        }
        fillModal(itemFromButton(btn));
    }, true);

    document.addEventListener('submit', function (e) {
        var form = e.target.closest('#' + modalId + ' form');
        if (!form) {
            return;
        }
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === 'function') {
            e.stopImmediatePropagation();
        }
        var typeId = form.querySelector('[name="type_id"]');
        var mailInput = form.querySelector('[name="stat_ismail"]');
        var notifyInput = form.querySelector('[name="stat_isnotify"]');
        var submit = form.querySelector('[type="submit"]');
        if (submit) {
            submit.disabled = true;
        }
        csrfToken().then(function (token) {
            var body = new FormData();
            body.append('_csrf_token', token || '');
            body.append('type_id', typeId ? typeId.value : '');
            body.append('stat_ismail', mailInput && mailInput.checked && !mailInput.disabled ? '1' : '0');
            body.append('stat_isnotify', notifyInput && notifyInput.checked && !notifyInput.disabled ? '1' : '0');
            return fetch(saveUrl, { method: 'POST', body: body, credentials: 'same-origin' });
        }).then(function (r) { return r.json(); }).then(function (payload) {
            if (!payload || payload.status !== 'success' || !payload.data || !payload.data.item) {
                throw new Error((payload && payload.error) || 'Не удалось сохранить');
            }
            applyItemToButton(payload.data.item);
            closeModal();
        }).catch(function (err) {
            window.alert(err && err.message ? err.message : 'Не удалось сохранить');
        }).then(function () {
            if (submit) {
                submit.disabled = false;
            }
        });
    }, true);
})();
