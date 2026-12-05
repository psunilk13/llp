// Shared UI utilities, SVG icons, and mountable controllers for:
// 1. Customer Invoice Based Ledger
// 2. Customer Based Ledger

(function () {
    const ICONS = {
        coins: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v5c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 10v5c0 1.66 3.58 3 8 3s8-1.34 8-3v-5"/><path d="M4 15v4c0 1.66 3.58 3 8 3s8-1.34 8-3v-4"/></svg>`,
        alertDoc: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><line x1="12" y1="8" x2="12" y2="13"/><circle cx="12" cy="16.5" r="0.8" fill="currentColor"/></svg>`,
        overdueAlert: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><circle cx="17.5" cy="17.5" r="4" fill="#d9480f" stroke="#ffffff" stroke-width="1.5"/><line x1="17.5" y1="15.7" x2="17.5" y2="17.8" stroke="#ffffff" stroke-width="1.5"/><circle cx="17.5" cy="19.3" r="0.6" fill="#ffffff" stroke="none"/></svg>`,
        usersGroup: `<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>`,
        search: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
        reset: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>`,
        excel: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="19"/><line x1="15" y1="13" x2="9" y2="19"/></svg>`,
        pdf: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 15h6"/><path d="M9 11h3"/></svg>`,
        calendar: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
        chevron: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`,
    };

    function formatINR(value, includeSymbol) {
        const num = Number(value || 0);
        const negative = num < 0;
        const abs = Math.abs(num).toFixed(2);
        const parts = abs.split('.');
        let intPart = parts[0];
        const decPart = parts[1];
        if (intPart.length > 3) {
            const lastThree = intPart.slice(-3);
            let rest = intPart.slice(0, -3);
            const groups = [];
            while (rest.length > 2) {
                groups.unshift(rest.slice(-2));
                rest = rest.slice(0, -2);
            }
            if (rest) groups.unshift(rest);
            intPart = groups.join(',') + ',' + lastThree;
        }
        return (negative ? '-' : '') + (includeSymbol ? '₹ ' : '') + intPart + '.' + decPart;
    }

    function escapeHtml(val) {
        return frappe.utils.escape_html(val == null ? '' : String(val));
    }

    const CSS_VER = '20261205_4';

    function ensureLedgerCss() {
        const targetHref = `/assets/llp_dashboard/css/customer_ledger.css?v=${CSS_VER}`;
        let link = document.getElementById('llp-ledger-stylesheet-link');
        if (!link) {
            link = document.createElement('link');
            link.id = 'llp-ledger-stylesheet-link';
            link.rel = 'stylesheet';
            link.href = targetHref;
            document.head.appendChild(link);
        } else if (link.getAttribute('href') !== targetHref) {
            link.setAttribute('href', targetHref);
        }

        if (!document.getElementById('llp-dd-runtime-style')) {
            const style = document.createElement('style');
            style.id = 'llp-dd-runtime-style';
            style.textContent = [
                '.llp-dd-wrap{position:relative;width:100%;}',
                '.llp-dd-trigger{width:100%;height:34px;padding:0 9px;background:#fff;border:1px solid #cbd5e1;border-radius:5px;display:flex;align-items:center;gap:7px;font-size:12.5px;color:#0f172a;cursor:pointer;text-align:left;}',
                '.llp-dd-text{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
                '.llp-dd-text.is-placeholder{color:#64748b;}',
                '.llp-dd-clear{display:none;color:#94a3b8;font-size:15px;line-height:1;padding:0 2px;cursor:pointer;flex-shrink:0;}',
                '.llp-dd-caret{color:#64748b;display:inline-flex;align-items:center;flex-shrink:0;}',
                '.llp-dd-popover{display:none;position:absolute;top:calc(100% + 5px);left:0;min-width:100%;width:310px;max-width:85vw;background:#fff;border:1px solid #cbd5e1;border-radius:8px;box-shadow:0 12px 28px rgba(15,23,42,.16);z-index:9999;overflow:hidden;}',
                '.llp-dd-wrap.open .llp-dd-popover{display:block;}',
                '.llp-dd-search-row{display:flex;align-items:center;gap:7px;padding:8px 10px;background:#f8fafc;border-bottom:1px solid #e2e8f0;}',
                '.llp-dd-search-input{border:1px solid #cbd5e1;background:#fff;border-radius:4px;width:100%;height:28px;padding:0 8px;font-size:12.5px;color:#0f172a;outline:none;}',
                '.llp-dd-search-clear{display:none;border:none;background:transparent;color:#94a3b8;font-size:15px;line-height:1;padding:0 2px;cursor:pointer;}',
                '.llp-dd-list{max-height:220px;overflow-y:auto;padding:4px 0;background:#fff;}',
                '.llp-dd-item{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 12px;font-size:12.5px;color:#1e293b;cursor:pointer;}',
                '.llp-dd-item-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
                '.llp-dd-item:hover,.llp-dd-item.active{background:#edf4ff;color:#002b5c;}',
                '.llp-dd-item.selected{background:#e2eeff;color:#002b5c;font-weight:700;}',
                '.llp-dd-item.is-all{color:#475569;font-weight:600;border-bottom:1px solid #f1f5f9;}',
                '.llp-dd-match{font-weight:700;color:#002b5c;}',
                '.llp-dd-empty{padding:12px;text-align:center;font-size:12px;color:#64748b;font-style:italic;}'
            ].join('');
            document.head.appendChild(style);
        }
    }

    function renderCustomerDropdownField(flexStyle) {
        const styleAttr = flexStyle ? ` style="${flexStyle}"` : '';
        return `
            <div class="llp-filter-field"${styleAttr}>
                <label>Customer Name</label>
                <div class="llp-dd-wrap" data-role="cust-dd-wrap">
                    <button type="button" class="llp-dd-trigger" data-role="cust-dd-trigger" aria-haspopup="listbox" aria-expanded="false">
                        <span class="llp-dd-icon-left">${ICONS.search}</span>
                        <span class="llp-dd-text is-placeholder" data-role="cust-dd-label">Search Customer</span>
                        <span class="llp-dd-clear" data-role="cust-clear" title="Clear">&times;</span>
                        <span class="llp-dd-caret">${ICONS.chevron}</span>
                    </button>
                    <input type="hidden" data-role="customer-name" value="">
                    <div class="llp-dd-popover" data-role="cust-dd-popover" role="listbox">
                        <div class="llp-dd-search-row">
                            ${ICONS.search}
                            <input type="text" class="llp-dd-search-input" data-role="cust-dd-search" placeholder="Search customer..." autocomplete="off">
                            <button type="button" class="llp-dd-search-clear" data-role="cust-dd-search-clear" title="Clear search">&times;</button>
                        </div>
                        <div class="llp-dd-list" data-role="cust-dd-list"></div>
                    </div>
                </div>
            </div>
        `;
    }

    function setupCustomerDropdown($root, getItems, onSelect, onClear) {
        const $wrap = $root.find('[data-role="cust-dd-wrap"]');
        const $trigger = $root.find('[data-role="cust-dd-trigger"]');
        const $label = $root.find('[data-role="cust-dd-label"]');
        const $hidden = $root.find('[data-role="customer-name"]');
        const $clear = $root.find('[data-role="cust-clear"]');
        const $search = $root.find('[data-role="cust-dd-search"]');
        const $searchClear = $root.find('[data-role="cust-dd-search-clear"]');
        const $list = $root.find('[data-role="cust-dd-list"]');
        const docNs = '.llpdd_' + Math.random().toString(36).slice(2, 8);
        let activeIdx = -1;
        let visibleEntries = [];

        function syncLabel() {
            const val = ($hidden.val() || '').trim();
            if (val) {
                $label.text(val).removeClass('is-placeholder');
                $clear.css('display', 'inline-flex');
            } else {
                $label.text('Search Customer').addClass('is-placeholder');
                $clear.css('display', 'none');
            }
        }

        function syncSearchClear() {
            $searchClear.css('display', ($search.val() || '').length ? 'inline-flex' : 'none');
        }

        function highlightText(label, query) {
            const safeLabel = escapeHtml(label);
            if (!query) return safeLabel;
            const idx = label.toLowerCase().indexOf(query.toLowerCase());
            if (idx === -1) return safeLabel;
            return escapeHtml(label.slice(0, idx))
                + '<span class="llp-dd-match">' + escapeHtml(label.slice(idx, idx + query.length)) + '</span>'
                + escapeHtml(label.slice(idx + query.length));
        }

        function renderList() {
            const raw = ($search.val() || '').trim();
            const q = raw.toLowerCase();
            const items = getItems() || [];
            const selectedVal = ($hidden.val() || '').trim();
            const filtered = q
                ? items.filter(name => String(name).toLowerCase().includes(q))
                : items.slice();

            visibleEntries = [];
            if (!q) {
                visibleEntries.push({ value: '', label: 'All Customers', isAll: true });
            }
            filtered.forEach(name => {
                visibleEntries.push({ value: name, label: name, isAll: false });
            });

            if (!visibleEntries.length) {
                $list.html('<div class="llp-dd-empty">No matching customer</div>');
                activeIdx = -1;
                return;
            }

            activeIdx = -1;
            const html = visibleEntries.map((entry, idx) => {
                const isSelected = entry.value === selectedVal && (!entry.isAll || !selectedVal);
                const classes = ['llp-dd-item'];
                if (entry.isAll) classes.push('is-all');
                if (isSelected) classes.push('selected');
                const inner = entry.isAll
                    ? escapeHtml(entry.label)
                    : highlightText(entry.label, raw);
                const tick = isSelected ? '<span style="font-size:11px;flex-shrink:0;">&#10003;</span>' : '';
                return `<div class="${classes.join(' ')}" data-idx="${idx}" title="${escapeHtml(entry.label)}" role="option"><span class="llp-dd-item-label">${inner}</span>${tick}</div>`;
            }).join('');
            $list.html(html);
        }

        function setActive(idx) {
            const $items = $list.find('.llp-dd-item');
            $items.removeClass('active');
            if (idx >= 0 && idx < $items.length) {
                activeIdx = idx;
                const $el = $items.eq(idx).addClass('active');
                const listEl = $list[0];
                const el = $el[0];
                if (listEl && el) {
                    if (el.offsetTop < listEl.scrollTop) {
                        listEl.scrollTop = el.offsetTop;
                    } else if (el.offsetTop + el.offsetHeight > listEl.scrollTop + listEl.clientHeight) {
                        listEl.scrollTop = el.offsetTop + el.offsetHeight - listEl.clientHeight;
                    }
                }
            } else {
                activeIdx = -1;
            }
        }

        function openPopover() {
            $wrap.addClass('open');
            $trigger.attr('aria-expanded', 'true');
            renderList();
            syncSearchClear();
            setTimeout(() => $search.trigger('focus'), 10);
        }

        function closePopover() {
            $wrap.removeClass('open');
            $trigger.attr('aria-expanded', 'false');
            activeIdx = -1;
        }

        function selectValue(val) {
            $hidden.val(val || '');
            $search.val('');
            syncLabel();
            syncSearchClear();
            closePopover();
            if (val) {
                if (onSelect) onSelect(val);
            } else {
                if (onClear) onClear();
            }
        }

        $trigger.on('click', function (e) {
            if ($(e.target).closest('[data-role="cust-clear"]').length) {
                return;
            }
            e.preventDefault();
            if ($wrap.hasClass('open')) {
                closePopover();
            } else {
                openPopover();
            }
        });

        $clear.on('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            selectValue('');
        });

        $search.on('input', function () {
            syncSearchClear();
            renderList();
        });

        $searchClear.on('click', function (e) {
            e.preventDefault();
            $search.val('').trigger('focus');
            syncSearchClear();
            renderList();
        });

        $search.on('keydown', function (e) {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (visibleEntries.length) setActive(Math.min(activeIdx + 1, visibleEntries.length - 1));
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                if (visibleEntries.length) setActive(Math.max(activeIdx - 1, 0));
            } else if (e.key === 'Enter') {
                e.preventDefault();
                if (activeIdx >= 0 && visibleEntries[activeIdx]) {
                    selectValue(visibleEntries[activeIdx].value);
                } else {
                    const typed = ($search.val() || '').trim();
                    if (visibleEntries.length === 1) {
                        selectValue(visibleEntries[0].value);
                    } else if (typed) {
                        selectValue(typed);
                    } else {
                        closePopover();
                    }
                }
            } else if (e.key === 'Escape') {
                closePopover();
                $trigger.trigger('focus');
            }
        });

        $list.on('click', '.llp-dd-item', function (e) {
            e.preventDefault();
            const entry = visibleEntries[Number($(this).data('idx'))];
            if (entry) {
                selectValue(entry.value);
            }
        });

        $(document).off(docNs).on('mousedown' + docNs, function (e) {
            if (!document.body.contains($wrap[0])) {
                $(document).off(docNs);
                return;
            }
            if ($wrap.hasClass('open') && !$wrap[0].contains(e.target)) {
                closePopover();
            }
        });

        syncLabel();
        return {
            setValue: function (val) {
                $hidden.val(val || '');
                $search.val('');
                syncLabel();
                syncSearchClear();
                closePopover();
            },
            closeMenu: closePopover,
            syncClearBtn: syncLabel,
            refreshList: function () {
                if ($wrap.hasClass('open')) renderList();
            }
        };
    }

    function populateSelect($select, items, defaultLabel, selectedVal) {
        const current = selectedVal != null && selectedVal !== '' ? selectedVal : $select.val();
        let html = `<option value="">${escapeHtml(defaultLabel || 'All')}</option>`;
        (items || []).forEach(v => {
            html += `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`;
        });
        $select.html(html);
        if (current && (items || []).includes(current)) {
            $select.val(current);
        }
    }

    function triggerDownload(reportType, format, filters) {
        const method = format === 'pdf'
            ? 'llp_dashboard.llp_dashboard.ledger_api.export_ledger_pdf'
            : 'llp_dashboard.llp_dashboard.ledger_api.export_ledger_excel';

        const url = `/api/method/${method}?report_type=${encodeURIComponent(reportType)}&filters=${encodeURIComponent(JSON.stringify(filters || {}))}`;
        window.open(url, '_blank');
    }

    // 3-tab navigation bar matching Factory Workspace
    function renderHeaderNav(activePage) {
        return `
            <div class="llp-ledger-nav-pills">
                <a href="/app/factory-dashboard" class="llp-ledger-pill ${activePage === 'factory_dashboard' ? 'active' : ''}">
                    <i class="fa fa-dashboard"></i> Factory Dashboard
                </a>
                <a href="/app/invoice_ledger" class="llp-ledger-pill ${activePage === 'invoice_ledger' ? 'active' : ''}">
                    <i class="fa fa-file-text-o"></i> Customer Invoice Ledger
                </a>
                <a href="/app/customer_ledger" class="llp-ledger-pill ${activePage === 'customer_ledger' ? 'active' : ''}">
                    <i class="fa fa-users"></i> Customer Based Ledger
                </a>
            </div>
        `;
    }

    function bindSortHeaders($table, state, onSortChange) {
        $table.find('thead th[data-sort-key]').on('click', function () {
            const key = $(this).data('sort-key');
            if (state.sortKey === key) {
                state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
            } else {
                state.sortKey = key;
                state.sortDir = $(this).data('default-dir') || 'asc';
            }
            onSortChange();
        });
    }

    function sortRows(rows, sortKey, sortDir) {
        if (!sortKey) return rows;
        const factor = sortDir === 'desc' ? -1 : 1;
        return [...rows].sort((a, b) => {
            const va = a[sortKey];
            const vb = b[sortKey];
            if (typeof va === 'number' && typeof vb === 'number') {
                return (va - vb) * factor;
            }
            return String(va || '').localeCompare(String(vb || '')) * factor;
        });
    }

    function mountInvoiceLedger($container, options) {
        ensureLedgerCss();
        const opts = options || {};
        const embedded = Boolean(opts.embedded);
        const uid = 'cil-' + Math.random().toString(36).slice(2, 8);
        const initParams = opts.initialFilters || (!embedded ? frappe.utils.get_query_params() : {});

        const state = {
            rows: [],
            customerOptions: [],
            sortKey: 'posting_date',
            sortDir: 'desc',
            optionsLoaded: false,
            pendingEmployee: initParams.ref_employee || '',
        };

        const headerHtml = embedded ? '' : `
            <div class="llp-ledger-topbar">
                <div class="llp-ledger-heading-group">
                    <div class="llp-ledger-heading-icon">${ICONS.alertDoc}</div>
                    <div>
                        <h1 class="llp-ledger-title">Customer Invoice Based Ledger</h1>
                        <div class="llp-ledger-subtitle">SREE AMARAVATHI INFRA INDUSTRIES LLP &bull; Unpaid & Overdue Sales Invoices</div>
                    </div>
                </div>
                ${renderHeaderNav('invoice_ledger')}
            </div>
        `;

        $container.html(`
            <div class="llp-ledger-page ${embedded ? 'llp-ledger-embedded' : ''}">
                <div class="llp-ledger-shell ${embedded ? 'llp-ledger-shell-embedded' : ''}">
                    ${headerHtml}

                    <div class="llp-ledger-kpis">
                        <div class="llp-ledger-kpi llp-kpi-blue">
                            <div class="llp-kpi-icon-circle">${ICONS.coins}</div>
                            <div>
                                <div class="llp-kpi-label">Total Due</div>
                                <div class="llp-kpi-value" data-role="kpi-total-due">--</div>
                            </div>
                        </div>
                        <div class="llp-ledger-kpi llp-kpi-orange">
                            <div class="llp-kpi-icon-circle">${ICONS.overdueAlert}</div>
                            <div>
                                <div class="llp-kpi-label">Overdue Invoices</div>
                                <div class="llp-kpi-value" data-role="kpi-overdue">--</div>
                            </div>
                        </div>
                        <div class="llp-ledger-kpi llp-kpi-green">
                            <div class="llp-kpi-icon-circle">${ICONS.usersGroup}</div>
                            <div>
                                <div class="llp-kpi-label">Customers Outstanding</div>
                                <div class="llp-kpi-value" data-role="kpi-customers">--</div>
                            </div>
                        </div>
                    </div>

                    <div class="llp-ledger-filters">
                        <div class="llp-filter-field llp-filter-date-range">
                            <label>Date Range</label>
                            <div class="llp-input-box">
                                ${ICONS.calendar}
                                <div class="llp-date-pair">
                                    <input type="date" data-role="from-date" title="From Date" aria-label="From Date">
                                    <span class="llp-date-sep">&ndash;</span>
                                    <input type="date" data-role="to-date" title="To Date" aria-label="To Date">
                                </div>
                            </div>
                        </div>

                        <div class="llp-filter-field">
                            <label>Invoice No.</label>
                            <div class="llp-input-box">
                                <input type="text" data-role="invoice-no" placeholder="Enter Invoice No." autocomplete="off">
                            </div>
                        </div>

                        ${renderCustomerDropdownField()}

                        <div class="llp-filter-field">
                            <label>Ref. Employee</label>
                            <div class="llp-input-box">
                                <select data-role="ref-employee">
                                    <option value="">Select Reference Employee</option>
                                </select>
                            </div>
                        </div>

                        <div class="llp-filter-actions">
                            <button type="button" class="llp-btn llp-btn-search" data-role="btn-search">
                                ${ICONS.search} Search
                            </button>
                            <button type="button" class="llp-btn llp-btn-reset" data-role="btn-reset">
                                ${ICONS.reset} Reset
                            </button>
                            <button type="button" class="llp-btn llp-btn-excel" data-role="btn-excel">
                                ${ICONS.excel} Excel
                            </button>
                            <button type="button" class="llp-btn llp-btn-pdf" data-role="btn-pdf">
                                ${ICONS.pdf} PDF
                            </button>
                        </div>
                    </div>

                    <div class="llp-ledger-table-wrap">
                        <table class="llp-ledger-table" data-role="table">
                            <thead>
                                <tr>
                                    <th class="llp-text-center" data-sort-key="posting_date" data-default-dir="desc">Date</th>
                                    <th data-sort-key="invoice_no" data-default-dir="asc">Invoice No.</th>
                                    <th data-sort-key="customer_name" data-default-dir="asc">Customer Name</th>
                                    <th class="llp-text-right" data-sort-key="due_amount" data-default-dir="desc">Due Amount</th>
                                    <th class="llp-text-center" data-sort-key="due_days" data-default-dir="desc">Due Days</th>
                                    <th data-sort-key="ref_employee" data-default-dir="asc">Ref. Employee</th>
                                </tr>
                            </thead>
                            <tbody data-role="tbody">
                                <tr><td colspan="6" class="llp-empty-row">Loading invoice ledger...</td></tr>
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td colspan="3" class="llp-text-right">Total</td>
                                    <td class="llp-text-right" data-role="foot-total">--</td>
                                    <td colspan="2"></td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>

                    <div class="llp-ledger-meta">
                        <span data-role="row-count">Showing 0 invoices</span>
                        <span>Click any Invoice No. or Customer Name to open record</span>
                    </div>
                </div>
            </div>
        `);

        function getFilters() {
            const selectedEmp = $container.find('[data-role="ref-employee"]').val();
            return {
                from_date: $container.find('[data-role="from-date"]').val() || '',
                to_date: $container.find('[data-role="to-date"]').val() || '',
                invoice_no: ($container.find('[data-role="invoice-no"]').val() || '').trim(),
                customer_name: ($container.find('[data-role="customer-name"]').val() || '').trim(),
                ref_employee: selectedEmp || state.pendingEmployee || '',
            };
        }

        function renderTable() {
            const sorted = sortRows(state.rows, state.sortKey, state.sortDir);
            const $tbody = $container.find('[data-role="tbody"]');

            if (!sorted.length) {
                $tbody.html('<tr><td colspan="6" class="llp-empty-row">No unpaid invoices found matching selected filters.</td></tr>');
                $container.find('[data-role="row-count"]').text('Showing 0 invoices');
                return;
            }

            const html = sorted.map(r => {
                const badgeClass = r.is_overdue
                    ? (r.due_days >= 15 ? 'llp-due-overdue' : 'llp-due-warning')
                    : 'llp-due-ok';
                const dueLabel = r.due_days_raw < 0
                    ? `In ${Math.abs(r.due_days_raw)}d`
                    : `${r.due_days} Days`;

                return `
                    <tr>
                        <td class="llp-text-center">${escapeHtml(r.posting_date_display)}</td>
                        <td>
                            <a class="llp-row-link" href="/app/sales-invoice/${encodeURIComponent(r.invoice_no)}">
                                ${escapeHtml(r.invoice_no)}
                            </a>
                        </td>
                        <td>
                            <a class="llp-row-link" href="/app/customer/${encodeURIComponent(r.customer)}">
                                ${escapeHtml(r.customer_name)}
                            </a>
                        </td>
                        <td class="llp-text-right" style="font-weight:700;">${formatINR(r.due_amount, true)}</td>
                        <td class="llp-text-center">
                            <span class="llp-due-badge ${badgeClass}" title="Due Date: ${escapeHtml(r.due_date_display)}">
                                ${escapeHtml(dueLabel)}
                            </span>
                        </td>
                        <td>${escapeHtml(r.ref_employee)}</td>
                    </tr>
                `;
            }).join('');

            $tbody.html(html);
            $container.find('[data-role="row-count"]').text(`Showing ${sorted.length} invoice${sorted.length === 1 ? '' : 's'}`);
        }

        function loadData() {
            const filters = getFilters();
            frappe.call({
                method: 'llp_dashboard.llp_dashboard.ledger_api.get_customer_invoice_ledger',
                args: filters,
                callback: function (r) {
                    const payload = r.message || {};
                    const kpis = payload.kpis || {};
                    state.rows = payload.rows || [];

                    $container.find('[data-role="kpi-total-due"]').text(formatINR(kpis.total_due || 0, true));
                    $container.find('[data-role="kpi-overdue"]').text(kpis.overdue_invoices != null ? kpis.overdue_invoices : 0);
                    $container.find('[data-role="kpi-customers"]').text(kpis.customers_outstanding != null ? kpis.customers_outstanding : 0);
                    $container.find('[data-role="foot-total"]').text(formatINR(kpis.total_due || 0, true));

                    if (!state.optionsLoaded && payload.filter_options) {
                        populateSelect(
                            $container.find('[data-role="ref-employee"]'),
                            payload.filter_options.employees,
                            'Select Reference Employee',
                            state.pendingEmployee
                        );
                        state.customerOptions = payload.filter_options.customers || [];
                        ddCtrl.refreshList();
                        state.optionsLoaded = true;
                        state.pendingEmployee = '';
                    }

                    renderTable();
                },
                error: function () {
                    $container.find('[data-role="tbody"]').html('<tr><td colspan="6" class="llp-empty-row text-danger">Unable to load invoice ledger data.</td></tr>');
                }
            });
        }

        function applyParams(params) {
            const p = params || frappe.utils.get_query_params();
            let changed = false;
            if (p.customer !== undefined) {
                ddCtrl.setValue(p.customer);
                changed = true;
            }
            if (p.ref_employee !== undefined) {
                if (state.optionsLoaded) {
                    $container.find('[data-role="ref-employee"]').val(p.ref_employee);
                } else {
                    state.pendingEmployee = p.ref_employee;
                }
                changed = true;
            }
            if (changed) loadData();
        }

        function setCustomerFilter(customerName) {
            $container.find('[data-role="from-date"], [data-role="to-date"], [data-role="invoice-no"]').val('');
            $container.find('[data-role="ref-employee"]').val('');
            state.pendingEmployee = '';
            ddCtrl.setValue(customerName || '');
            loadData();
        }

        const ddCtrl = setupCustomerDropdown(
            $container,
            () => state.customerOptions,
            loadData,
            loadData
        );

        $container.find('[data-role="btn-search"]').on('click', loadData);
        $container.find('[data-role="btn-reset"]').on('click', function () {
            $container.find('[data-role="from-date"], [data-role="to-date"], [data-role="invoice-no"]').val('');
            $container.find('[data-role="ref-employee"]').val('');
            state.pendingEmployee = '';
            ddCtrl.setValue('');
            loadData();
        });
        $container.find('[data-role="invoice-no"]').on('keydown', function (e) {
            if (e.key === 'Enter') loadData();
        });
        $container.find('[data-role="ref-employee"]').on('change', function () {
            state.pendingEmployee = '';
            loadData();
        });
        $container.find('[data-role="btn-excel"]').on('click', function () {
            triggerDownload('customer_invoice_ledger', 'excel', getFilters());
        });
        $container.find('[data-role="btn-pdf"]').on('click', function () {
            triggerDownload('customer_invoice_ledger', 'pdf', getFilters());
        });

        bindSortHeaders($container.find('[data-role="table"]'), state, renderTable);

        if (initParams.customer) {
            ddCtrl.setValue(initParams.customer);
        }
        loadData();

        return { reload: loadData, applyParams, setCustomerFilter };
    }

    function mountCustomerLedger($container, options) {
        ensureLedgerCss();
        const opts = options || {};
        const embedded = Boolean(opts.embedded);
        const uid = 'cbl-' + Math.random().toString(36).slice(2, 8);
        const initParams = opts.initialFilters || (!embedded ? frappe.utils.get_query_params() : {});

        const state = {
            rows: [],
            customerOptions: [],
            sortKey: 'customer_name',
            sortDir: 'asc',
            optionsLoaded: false,
            pendingEmployee: initParams.ref_employee || '',
        };

        const headerHtml = embedded ? '' : `
            <div class="llp-ledger-topbar">
                <div class="llp-ledger-heading-group">
                    <div class="llp-ledger-heading-icon">${ICONS.usersGroup}</div>
                    <div>
                        <h1 class="llp-ledger-title">Customer Based Ledger</h1>
                        <div class="llp-ledger-subtitle">SREE AMARAVATHI INFRA INDUSTRIES LLP &bull; Customer-wise Outstanding Due Summary</div>
                    </div>
                </div>
                ${renderHeaderNav('customer_ledger')}
            </div>
        `;

        $container.html(`
            <div class="llp-ledger-page ${embedded ? 'llp-ledger-embedded' : ''}">
                <div class="llp-ledger-shell ${embedded ? 'llp-ledger-shell-embedded' : ''}">
                    ${headerHtml}

                    <div class="llp-ledger-kpis">
                        <div class="llp-ledger-kpi llp-kpi-blue">
                            <div class="llp-kpi-icon-circle">${ICONS.coins}</div>
                            <div>
                                <div class="llp-kpi-label">Total Due Amount</div>
                                <div class="llp-kpi-value" data-role="kpi-total-due">--</div>
                            </div>
                        </div>
                        <div class="llp-ledger-kpi llp-kpi-orange">
                            <div class="llp-kpi-icon-circle">${ICONS.usersGroup}</div>
                            <div>
                                <div class="llp-kpi-label">Total Customers</div>
                                <div class="llp-kpi-value" data-role="kpi-total-customers">--</div>
                            </div>
                        </div>
                        <div class="llp-ledger-kpi llp-kpi-green">
                            <div class="llp-kpi-icon-circle">${ICONS.alertDoc}</div>
                            <div>
                                <div class="llp-kpi-label">Customers with Due</div>
                                <div class="llp-kpi-value" data-role="kpi-customers-due">--</div>
                            </div>
                        </div>
                    </div>

                    <div class="llp-ledger-filters">
                        ${renderCustomerDropdownField('flex: 1.5 1 240px;')}

                        <div class="llp-filter-field" style="flex: 1.2 1 210px;">
                            <label>Reference Employee</label>
                            <div class="llp-input-box">
                                <select data-role="ref-employee">
                                    <option value="">All</option>
                                </select>
                            </div>
                        </div>

                        <div class="llp-filter-actions">
                            <button type="button" class="llp-btn llp-btn-search" data-role="btn-search">
                                ${ICONS.search} Search
                            </button>
                            <button type="button" class="llp-btn llp-btn-reset" data-role="btn-reset">
                                ${ICONS.reset} Reset
                            </button>
                            <button type="button" class="llp-btn llp-btn-excel" data-role="btn-excel">
                                ${ICONS.excel} Excel
                            </button>
                            <button type="button" class="llp-btn llp-btn-pdf" data-role="btn-pdf">
                                ${ICONS.pdf} PDF
                            </button>
                        </div>
                    </div>

                    <div class="llp-ledger-table-wrap">
                        <table class="llp-ledger-table" data-role="table">
                            <thead>
                                <tr>
                                    <th class="llp-text-center" style="width: 75px;">S.No.</th>
                                    <th data-sort-key="customer_name" data-default-dir="asc">Customer Name</th>
                                    <th class="llp-text-right" data-sort-key="due_amount" data-default-dir="desc">Due Amount (₹)</th>
                                    <th data-sort-key="ref_employee" data-default-dir="asc">Reference Employee</th>
                                </tr>
                            </thead>
                            <tbody data-role="tbody">
                                <tr><td colspan="4" class="llp-empty-row">Loading customer ledger...</td></tr>
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td colspan="2" class="llp-text-right">Total</td>
                                    <td class="llp-text-right" data-role="foot-total">--</td>
                                    <td></td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>

                    <div class="llp-ledger-meta">
                        <span data-role="row-count">Showing 0 customers with due</span>
                        <span>Click Customer Name to view their unpaid invoices</span>
                    </div>
                </div>
            </div>
        `);

        function getFilters() {
            const selectedEmp = $container.find('[data-role="ref-employee"]').val();
            return {
                customer_name: ($container.find('[data-role="customer-name"]').val() || '').trim(),
                ref_employee: selectedEmp || state.pendingEmployee || '',
            };
        }

        function renderTable() {
            const sorted = sortRows(state.rows, state.sortKey, state.sortDir);
            const $tbody = $container.find('[data-role="tbody"]');

            if (!sorted.length) {
                $tbody.html('<tr><td colspan="4" class="llp-empty-row">No customers with outstanding due found matching selected filters.</td></tr>');
                $container.find('[data-role="row-count"]').text('Showing 0 customers with due');
                return;
            }

            const html = sorted.map((r, idx) => {
                const drillUrl = `/app/invoice_ledger?customer=${encodeURIComponent(r.customer_name)}`;
                const custUrl = `/app/customer/${encodeURIComponent(r.customer)}`;
                return `
                    <tr>
                        <td class="llp-text-center">${idx + 1}</td>
                        <td>
                            <div class="llp-cust-actions">
                                <a class="llp-row-link" data-role="cust-drill" data-customer="${escapeHtml(r.customer_name)}" href="${drillUrl}" title="View unpaid invoices for ${escapeHtml(r.customer_name)}">
                                    ${escapeHtml(r.customer_name)}
                                </a>
                                <a class="llp-cust-ext" href="${custUrl}" title="Open Customer Master">
                                    <i class="fa fa-external-link"></i>
                                </a>
                            </div>
                        </td>
                        <td class="llp-text-right" style="font-weight:700;">${formatINR(r.due_amount, false)}</td>
                        <td>${escapeHtml(r.ref_employee)}</td>
                    </tr>
                `;
            }).join('');

            $tbody.html(html);
            $container.find('[data-role="row-count"]').text(`Showing ${sorted.length} customer${sorted.length === 1 ? '' : 's'} with due`);

            if (typeof opts.onSelectCustomer === 'function') {
                $tbody.find('a[data-role="cust-drill"]').on('click', function (e) {
                    e.preventDefault();
                    opts.onSelectCustomer($(this).data('customer'));
                });
            }
        }

        function loadData() {
            const filters = getFilters();
            frappe.call({
                method: 'llp_dashboard.llp_dashboard.ledger_api.get_customer_based_ledger',
                args: filters,
                callback: function (r) {
                    const payload = r.message || {};
                    const kpis = payload.kpis || {};
                    state.rows = payload.rows || [];

                    $container.find('[data-role="kpi-total-due"]').text(formatINR(kpis.total_due_amount || 0, true));
                    $container.find('[data-role="kpi-total-customers"]').text(kpis.total_customers != null ? kpis.total_customers : 0);
                    $container.find('[data-role="kpi-customers-due"]').text(kpis.customers_with_due != null ? kpis.customers_with_due : 0);
                    $container.find('[data-role="foot-total"]').text(formatINR(kpis.total_due_amount || 0, true));

                    if (!state.optionsLoaded && payload.filter_options) {
                        populateSelect(
                            $container.find('[data-role="ref-employee"]'),
                            payload.filter_options.employees,
                            'All',
                            state.pendingEmployee
                        );
                        state.customerOptions = payload.filter_options.customers || [];
                        cblDdCtrl.refreshList();
                        state.optionsLoaded = true;
                        state.pendingEmployee = '';
                    }

                    renderTable();
                },
                error: function () {
                    $container.find('[data-role="tbody"]').html('<tr><td colspan="4" class="llp-empty-row text-danger">Unable to load customer ledger data.</td></tr>');
                }
            });
        }

        function applyParams(params) {
            const p = params || frappe.utils.get_query_params();
            let changed = false;
            if (p.customer !== undefined) {
                cblDdCtrl.setValue(p.customer);
                changed = true;
            }
            if (p.ref_employee !== undefined) {
                if (state.optionsLoaded) {
                    $container.find('[data-role="ref-employee"]').val(p.ref_employee);
                } else {
                    state.pendingEmployee = p.ref_employee;
                }
                changed = true;
            }
            if (changed) loadData();
        }

        const cblDdCtrl = setupCustomerDropdown(
            $container,
            () => state.customerOptions,
            loadData,
            loadData
        );

        $container.find('[data-role="btn-search"]').on('click', loadData);
        $container.find('[data-role="btn-reset"]').on('click', function () {
            $container.find('[data-role="ref-employee"]').val('');
            state.pendingEmployee = '';
            cblDdCtrl.setValue('');
            loadData();
        });
        $container.find('[data-role="ref-employee"]').on('change', function () {
            state.pendingEmployee = '';
            loadData();
        });
        $container.find('[data-role="btn-excel"]').on('click', function () {
            triggerDownload('customer_based_ledger', 'excel', getFilters());
        });
        $container.find('[data-role="btn-pdf"]').on('click', function () {
            triggerDownload('customer_based_ledger', 'pdf', getFilters());
        });

        bindSortHeaders($container.find('[data-role="table"]'), state, renderTable);

        if (initParams.customer) {
            cblDdCtrl.setValue(initParams.customer);
        }
        loadData();

        return { reload: loadData, applyParams };
    }

    window.LLPLedgerUI = {
        ICONS,
        formatINR,
        escapeHtml,
        setupCustomerDropdown,
        populateSelect,
        triggerDownload,
        renderHeaderNav,
        bindSortHeaders,
        sortRows,
        mountInvoiceLedger,
        mountCustomerLedger,
    };
})();
