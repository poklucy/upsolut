// project/web/assets/plugins/highcharts/plugin.js — пайчарт, серия меняется вкладкой
(function () {
    'use strict';

    var loading = null;

    function libUrl() {
        var base = window.ASSET_BASE_PATH || '/';
        if (base.charAt(base.length - 1) !== '/') {
            base += '/';
        }
        return base + 'project/web/library/highcharts/highcharts.js';
    }

    function ensureLib() {
        if (window.Highcharts) {
            return Promise.resolve(window.Highcharts);
        }
        if (loading) {
            return loading;
        }
        loading = new Promise(function (resolve, reject) {
            var script = document.createElement('script');
            script.src = libUrl();
            script.async = true;
            script.onload = function () {
                if (window.Highcharts) {
                    resolve(window.Highcharts);
                } else {
                    reject(new Error('highcharts'));
                }
            };
            script.onerror = function () {
                reject(new Error('highcharts'));
            };
            document.head.appendChild(script);
        });
        return loading;
    }

    class HighchartsPlugin {
        constructor(element) {
            this.element = element;
            this.chart = null;
            this.tabs = {};
            this.onTab = this.onTab.bind(this);
        }

        async init() {
            if (!this.element) {
                return this;
            }
            var raw = this.element.getAttribute('data-chart') || '{}';
            try {
                var payload = JSON.parse(raw);
                this.tabs = payload && payload.tabs ? payload.tabs : {};
            } catch (e) {
                this.tabs = {};
            }
            this.root = this.element.closest('.tabs');
            try {
                await ensureLib();
            } catch (e) {
                return this;
            }
            this.render(this.activeTabId());
            if (this.root) {
                this.root.addEventListener('change', this.onTab);
            }
            return this;
        }

        destroy() {
            if (this.root) {
                this.root.removeEventListener('change', this.onTab);
            }
            if (this.chart) {
                this.chart.destroy();
                this.chart = null;
            }
        }

        activeTabId() {
            if (this.root) {
                var checked = this.root.querySelector('input[type="radio"]:checked');
                if (checked && checked.id && this.tabs[checked.id]) {
                    return checked.id;
                }
            }
            var keys = Object.keys(this.tabs);
            return keys.length ? keys[0] : '';
        }

        points(tabId) {
            var rows = this.tabs[tabId] || [];
            var points = [];
            rows.forEach(function (row) {
                var y = Number(row.y);
                if (!(y > 0)) {
                    return;
                }
                points.push({
                    name: row.name,
                    y: y,
                    color: row.color
                });
            });
            return points;
        }

        onTab(event) {
            if (!event.target || event.target.type !== 'radio') {
                return;
            }
            this.render(this.activeTabId());
        }

        render(tabId) {
            if (!this.element || !window.Highcharts) {
                return;
            }
            var points = this.points(tabId);
            if (!points.length) {
                if (this.chart) {
                    this.chart.destroy();
                    this.chart = null;
                }
                this.element.classList.add('is-empty');
                return;
            }
            this.element.classList.remove('is-empty');
            if (this.chart) {
                this.chart.series[0].setData(points, true);
                return;
            }
            this.chart = window.Highcharts.chart(this.element, {
                chart: {
                    type: 'pie',
                    backgroundColor: 'transparent',
                    spacing: [0, 0, 0, 0]
                },
                title: { text: null },
                credits: { enabled: false },
                tooltip: {
                    pointFormat: '<b>{point.y:,.2f} ₽</b>'
                },
                plotOptions: {
                    pie: {
                        dataLabels: { enabled: false },
                        showInLegend: false,
                        borderWidth: 0
                    }
                },
                series: [{
                    type: 'pie',
                    data: points
                }]
            });
        }
    }

    if (typeof window.registerProjectPlugin === 'function') {
        window.registerProjectPlugin('highcharts', HighchartsPlugin);
    }
})();
