(function () {
    'use strict';

    var listUrl = '/jsapi/cabinet.notify';

    function counters() {
        return document.querySelectorAll('.message-counter');
    }

    function setUnread(count) {
        var n = Math.max(0, parseInt(count, 10) || 0);
        counters().forEach(function (el) {
            el.textContent = String(n);
            if (n > 0) {
                el.removeAttribute('hidden');
            } else {
                el.setAttribute('hidden', 'hidden');
            }
        });
    }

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

    function renderList(modal, data) {
        var list = modal.querySelector('[data-notify-list]');
        var totalEl = modal.querySelector('[data-notify-total]');
        if (!list) {
            return;
        }
        var items = (data && data.items) || [];
        var total = data && typeof data.total === 'number' ? data.total : items.length;
        if (totalEl) {
            totalEl.textContent = 'Входящие (всего: ' + total + ')';
        }
        var readAllBtn = modal.querySelector('[data-notify-read-all]');
        if (readAllBtn) {
            if (total > 0) {
                readAllBtn.removeAttribute('hidden');
            } else {
                readAllBtn.setAttribute('hidden', 'hidden');
            }
        }
        setUnread(data && data.unread);
        list.innerHTML = '';
        if (!items.length) {
            var empty = document.createElement('div');
            empty.className = 'message-empty';
            empty.textContent = 'Сообщений пока нет.';
            list.appendChild(empty);
            return;
        }
        items.forEach(function (item) {
            var wrap = document.createElement('div');
            wrap.className = 'message-container' + (item.read ? '' : ' active');
            wrap.setAttribute('data-notify-id', String(item.id));

            var main = document.createElement('div');
            main.className = 'message-main';

            var titleBox = document.createElement('div');
            titleBox.className = 'message-main-title';
            var title = document.createElement('div');
            title.textContent = item.title || 'Оповещение';
            var meta = document.createElement('div');
            meta.className = 'grey-text';
            meta.textContent = (item.author || '') + (item.date ? ' — ' + item.date : '');
            titleBox.appendChild(title);
            titleBox.appendChild(meta);

            var buttons = document.createElement('div');
            buttons.className = 'buttons-container';
            var openBtn = document.createElement('button');
            openBtn.type = 'button';
            openBtn.className = 'show-message';
            openBtn.textContent = 'Открыть';
            buttons.appendChild(openBtn);

            main.appendChild(titleBox);
            main.appendChild(buttons);

            var text = document.createElement('div');
            text.className = 'message-text';
            text.textContent = item.text || '';

            wrap.appendChild(main);
            wrap.appendChild(text);
            list.appendChild(wrap);
        });
    }

    function loadList(modal) {
        return fetch(listUrl, { credentials: 'same-origin' })
            .then(function (r) { return r.json(); })
            .then(function (payload) {
                if (!payload || payload.status !== 'success') {
                    throw new Error((payload && payload.error) || 'Не удалось загрузить сообщения');
                }
                renderList(modal, payload.data || {});
            });
    }

    function postAction(action, id) {
        return csrfToken().then(function (token) {
            var body = new FormData();
            body.append('action', action);
            if (id) {
                body.append('id', String(id));
            }
            if (token) {
                body.append('_csrf_token', token);
            }
            return fetch(listUrl, {
                method: 'POST',
                credentials: 'same-origin',
                body: body
            }).then(function (r) { return r.json(); });
        });
    }

    function bindModal(modal) {
        if (!modal || modal.dataset.notifyBound === '1') {
            return;
        }
        modal.dataset.notifyBound = '1';

        modal.addEventListener('click', function (e) {
            var openBtn = e.target.closest('.show-message');
            if (openBtn && modal.contains(openBtn)) {
                var container = openBtn.closest('.message-container');
                var text = container ? container.querySelector('.message-text') : null;
                if (!text) {
                    return;
                }
                var opened = text.classList.contains('show');
                if (opened) {
                    text.classList.remove('show');
                    openBtn.textContent = 'Открыть';
                    return;
                }
                text.classList.add('show');
                openBtn.textContent = 'Скрыть';
                var id = container.getAttribute('data-notify-id');
                if (container.classList.contains('active') && id) {
                    postAction('read', id).then(function (payload) {
                        if (payload && payload.status === 'success') {
                            container.classList.remove('active');
                            setUnread(payload.data && payload.data.unread);
                            var totalEl = modal.querySelector('[data-notify-total]');
                            if (totalEl && payload.data) {
                                totalEl.textContent = 'Входящие (всего: ' + payload.data.total + ')';
                            }
                        }
                    });
                }
                return;
            }

            var readAll = e.target.closest('[data-notify-read-all]');
            if (readAll && modal.contains(readAll)) {
                postAction('read_all').then(function (payload) {
                    if (payload && payload.status === 'success') {
                        renderList(modal, payload.data || {});
                    }
                });
            }
        });
    }

    function refreshBadge() {
        if (!document.querySelector('.message[data-modal="message"]')) {
            return;
        }
        fetch(listUrl, { credentials: 'same-origin' })
            .then(function (r) { return r.json(); })
            .then(function (payload) {
                if (payload && payload.status === 'success' && payload.data) {
                    setUnread(payload.data.unread);
                }
            })
            .catch(function () {});
    }

    document.addEventListener('click', function (e) {
        var trigger = e.target.closest('[data-modal="message"]');
        if (!trigger) {
            return;
        }
        var modal = document.getElementById('message');
        if (!modal) {
            return;
        }
        bindModal(modal);
        loadList(modal).catch(function () {});
    }, true);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', refreshBadge);
    } else {
        refreshBadge();
    }
})();
