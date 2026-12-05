// Shared Factory Dashboard Renderer & Workspace Mount Controller
// Renders cleanly inside both Workspaces (/app/factory-dashboard) and standalone Page (/app/factory_dashboard)

(function () {
    window.LLPFactoryDashboard = window.LLPFactoryDashboard || {};

    function formatIndianNumber(num) {
        if (!num && num !== 0) return '0';
        const rounded = Math.round(num);
        const first = String(rounded);
        const isNeg = first.startsWith('-');
        const absStr = isNeg ? first.slice(1) : first;
        if (absStr.length <= 3) return (isNeg ? '-' : '') + absStr;
        const lastThree = absStr.substring(absStr.length - 3);
        const otherNumbers = absStr.substring(0, absStr.length - 3);
        const formatted = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + ',' + lastThree;
        return (isNeg ? '-' : '') + formatted;
    }

    function formatCurrency(num) {
        return '₹ ' + formatIndianNumber(num);
    }

    function mount($container) {
        if (!$container || !$container.length) return;

        // Clean any leftover modal backdrop / freeze mask
        $('#freeze, .modal-backdrop').remove();

        // Ensure CSS is loaded even if page accessed before bundle rebuild
        if (!document.getElementById('fd-stylesheet-link')) {
            const link = document.createElement('link');
            link.id = 'fd-stylesheet-link';
            link.rel = 'stylesheet';
            link.href = '/assets/llp_dashboard/css/factory_dashboard.css';
            document.head.appendChild(link);
        }

        // Destroy any existing datepicker instance bound to previous DOM inside this container
        const $prevPicker = $container.find('.fd-date-val');
        if ($prevPicker.length && $prevPicker.data('datepicker')) {
            try {
                $prevPicker.data('datepicker').destroy();
            } catch (e) {
                // ignore
            }
        }

        let selectedHeight = 200;
        let selectedDate = frappe.datetime.get_today();

        $container.data('fd-mounted', true);
        $container.html(`
            <div class="fd-container">
                <!-- TOP BRANDED HEADER BANNER -->
                <div class="fd-header-banner">
                    <div class="fd-logo-section">
                        <div class="fd-company-logo-wrap">
                            <img src="/assets/llp_dashboard/images/company_logo.png" alt="SREE AMARAVATHI Logo" class="fd-company-logo-img">
                        </div>
                        <h1 class="fd-company-title">SREE AMARAVATHI INFRA INDUSTRIES LLP</h1>
                    </div>

                    <div class="fd-header-right">
                        <span class="fd-hdr-title"><i class="fa fa-dashboard mr-1"></i> <span class="fd-hdr-title-text">FACTORY DASHBOARD</span></span>
                        <div class="fd-date-box">
                            <i class="fa fa-calendar-check-o fd-date-label"></i>
                            <span class="fd-date-label">Date :</span>
                            <input type="text" class="fd-date-val" readonly value="..." aria-label="Dashboard Date">
                        </div>
                    </div>
                </div>

                <!-- 3-TAB FACTORY WORKSPACE BAR -->
                <div class="fd-tabs-bar" role="tablist" aria-label="Factory Workspace Reports">
                    <button type="button" class="fd-tab-btn active" data-fd-tab="dashboard" role="tab" aria-selected="true">
                        <i class="fa fa-dashboard"></i> Factory Dashboard
                    </button>
                    <button type="button" class="fd-tab-btn" data-fd-tab="invoice_ledger" role="tab" aria-selected="false">
                        <i class="fa fa-file-text-o"></i> Customer Invoice Ledger
                    </button>
                    <button type="button" class="fd-tab-btn" data-fd-tab="customer_ledger" role="tab" aria-selected="false">
                        <i class="fa fa-users"></i> Customer Based Ledger
                    </button>
                </div>

                <!-- TAB 1: FACTORY DASHBOARD WALLBOARD -->
                <div class="fd-tab-panel active" data-fd-panel="dashboard">
                <!-- TOP GRID: AAC STOCK MATRIX (LEFT) + RAW MATERIALS (RIGHT) -->
                <div class="fd-top-grid">
                    <!-- LEFT COLUMN: AAC STOCK -->
                    <div class="fd-grid-col">
                        <div class="fd-card fd-card-full">
                            <div class="fd-card-header">
                                <div class="fd-title-left">
                                    <span>AAC BRICK AVAILABLE STOCK (Nos.)</span>
                                </div>
                                <div class="fd-height-selector">
                                    <span>Height (mm) :</span>
                                    <select class="fd-select-height" aria-label="Select Brick Height">
                                        <option value="200" selected>200</option>
                                        <option value="250">250</option>
                                        <option value="300">300</option>
                                    </select>
                                </div>
                            </div>

                            <!-- 4x7 Matrix Grid Table -->
                            <div class="fd-table-wrap">
                                <table class="fd-table-matrix">
                                    <thead>
                                        <tr>
                                            <th class="fd-th-group fd-th-len" rowspan="2">Length<br>(mm)</th>
                                            <th class="fd-th-group" colspan="7">Width (mm)</th>
                                        </tr>
                                        <tr class="fd-matrix-widths-row"></tr>
                                    </thead>
                                    <tbody class="fd-matrix-tbody">
                                        <tr><td colspan="8" class="text-center py-4 text-muted"><i class="fa fa-spinner fa-spin mr-2"></i>Loading AAC Stock Matrix...</td></tr>
                                    </tbody>
                                </table>
                            </div>

                            <!-- Stock Stats Footer Bar -->
                            <div class="fd-stock-footer-bar">
                                <div class="fd-pill-total-stock">
                                    <div class="fd-pill-label">
                                        <span>Total AAC Stock</span>
                                    </div>
                                    <div class="fd-pill-val fd-total-aac-stock">0 Nos.</div>
                                </div>

                                <div class="fd-status-stat-card fd-stat-available">
                                    <div class="fd-stat-title">
                                        <i class="fa fa-check-circle"></i> Available Sizes
                                    </div>
                                    <div class="fd-stat-num fd-stat-available-count">0</div>
                                </div>

                                <div class="fd-status-stat-card fd-stat-low">
                                    <div class="fd-stat-title">
                                        <i class="fa fa-exclamation-triangle"></i> Low Stock Sizes
                                    </div>
                                    <div class="fd-stat-num fd-stat-low-count">0</div>
                                </div>

                                <div class="fd-status-stat-card fd-stat-out">
                                    <div class="fd-stat-title">
                                        <i class="fa fa-times-circle"></i> Out of Stock Sizes
                                    </div>
                                    <div class="fd-stat-num fd-stat-out-count">0</div>
                                </div>
                            </div>

                            <!-- Stock Status Colour Indication directly at bottom of AAC Brick Available Stock -->
                            <div class="fd-stock-legend-bottom">
                                <div class="fd-legend-title-bar">
                                    <i class="fa fa-info-circle mr-1 text-primary"></i> Stock Status &ndash; Colour Indication
                                </div>
                                <div class="fd-legend-grid">
                                    <div class="fd-legend-pill fd-swatch-card-good">
                                        <span class="fd-legend-swatch fd-swatch-good"></span>
                                        <span>Good Stock (&ge; 6,000 Nos.)</span>
                                    </div>
                                    <div class="fd-legend-pill fd-swatch-card-low">
                                        <span class="fd-legend-swatch fd-swatch-low"></span>
                                        <span>Low Stock (1 &ndash; 5,999 Nos.)</span>
                                    </div>
                                    <div class="fd-legend-pill fd-swatch-card-out">
                                        <span class="fd-legend-swatch fd-swatch-out"></span>
                                        <span>Out of Stock (0 Nos.)</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- RIGHT COLUMN: RAW MATERIAL STATUS -->
                    <div class="fd-grid-col">
                        <div class="fd-card fd-card-full">
                            <div class="fd-card-header">
                                <div class="fd-title-left">
                                    <span>RAW MATERIAL STATUS</span>
                                </div>
                            </div>

                            <div class="fd-table-wrap fd-rm-wrap">
                                <table class="fd-table-rm">
                                    <thead>
                                        <tr>
                                            <th class="fd-rm-col-name">Raw Material</th>
                                            <th class="fd-rm-col-num">Consumption<br>Yesterday<br><span class="fd-rm-yest-date font-weight-normal text-muted">(...)</span></th>
                                            <th class="fd-rm-col-num">Consumption<br>Today<br><span class="fd-rm-today-date font-weight-normal text-muted">(...)</span></th>
                                            <th class="fd-rm-col-avail">Available<br>Qty (<span class="fd-rm-avail-lbl">Today</span>)<br><span class="fd-rm-avail-date font-weight-normal text-muted">(...)</span></th>
                                        </tr>
                                    </thead>
                                    <tbody class="fd-rm-tbody">
                                        <tr><td colspan="4" class="text-center py-4 text-muted"><i class="fa fa-spinner fa-spin mr-2"></i>Loading Raw Materials...</td></tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- BOTTOM GRID: SALES SUMMARY (LEFT) + PAYMENTS SUMMARY (RIGHT) -->
                <div class="fd-bottom-grid">
                    <!-- 1. SALES SUMMARY -->
                    <div class="fd-card mb-0">
                        <div class="fd-card-header">
                            <div class="fd-title-left">
                                <i class="fa fa-line-chart text-warning"></i>
                                <span>SALES SUMMARY (AAC & Other Products)</span>
                            </div>
                        </div>
                        <div class="fd-sub-cards-wrap">
                            <div class="fd-sub-stat-card fd-theme-light-blue">
                                <div class="fd-sub-stat-header">
                                    <i class="fa fa-calendar-o text-primary"></i>
                                    <span>Yesterday (<span class="fd-lbl-yest">...</span>)</span>
                                </div>
                                <div class="fd-sub-stat-value fd-sales-yesterday">₹ 0</div>
                            </div>

                            <div class="fd-sub-stat-card fd-theme-green">
                                <div class="fd-sub-stat-header">
                                    <i class="fa fa-calendar-check-o text-success"></i>
                                    <span>Today (<span class="fd-lbl-today">...</span>)</span>
                                </div>
                                <div class="fd-sub-stat-value fd-sales-today">₹ 0</div>
                            </div>
                        </div>
                    </div>

                    <!-- 2. PAYMENTS SUMMARY (CLEAN WHITE KPI CARDS) -->
                    <div class="fd-card mb-0">
                        <div class="fd-card-header">
                            <div class="fd-title-left">
                                <i class="fa fa-money text-warning"></i>
                                <span>PAYMENTS SUMMARY</span>
                            </div>
                        </div>
                        <div class="fd-sub-cards-wrap">
                            <div class="fd-sub-stat-card fd-theme-white">
                                <div class="fd-sub-stat-header">
                                    <i class="fa fa-clock-o text-warning"></i>
                                    <span>Payments to be Received (Outstanding)</span>
                                </div>
                                <div class="fd-sub-stat-value fd-pay-outstanding">₹ 0</div>
                            </div>

                            <div class="fd-sub-stat-card fd-theme-white">
                                <div class="fd-sub-stat-header">
                                    <i class="fa fa-check-circle-o text-success"></i>
                                    <span>Payments Received Today (<span class="fd-lbl-today">...</span>)</span>
                                </div>
                                <div class="fd-sub-stat-value fd-pay-received">₹ 0</div>
                            </div>
                        </div>
                    </div>
                </div>
                </div>

                <!-- TAB 2: CUSTOMER INVOICE LEDGER -->
                <div class="fd-tab-panel" data-fd-panel="invoice_ledger">
                    <div class="fd-ledger-host" data-fd-host="invoice_ledger"></div>
                </div>

                <!-- TAB 3: CUSTOMER BASED LEDGER -->
                <div class="fd-tab-panel" data-fd-panel="customer_ledger">
                    <div class="fd-ledger-host" data-fd-host="customer_ledger"></div>
                </div>
            </div>
        `);

        const $dateInput = $container.find('.fd-date-val');
        const $heightSelect = $container.find('.fd-select-height');

        function renderDashboard(d) {
            // 1. Header & Dates
            $dateInput.val(d.target_date_formatted);
            $container.find('.fd-lbl-today').text(d.target_date_formatted);
            $container.find('.fd-lbl-yest').text(d.yesterday_date_formatted);
            $container.find('.fd-rm-yest-date').text(`(${d.yesterday_date_formatted})`);
            $container.find('.fd-rm-today-date').text(`(${d.target_date_formatted})`);
            $container.find('.fd-rm-avail-lbl').text(d.target_date === frappe.datetime.get_today() ? 'Today' : 'As of');
            $container.find('.fd-rm-avail-date').text(d.target_date_formatted);

            // 2. AAC Matrix Table Header Widths
            const $widthsRow = $container.find('.fd-matrix-widths-row');
            $widthsRow.empty();
            d.widths.forEach(function (w) {
                $widthsRow.append(`<th class="fd-th-sub">${w}</th>`);
            });

            // 3. AAC Matrix Table Rows
            const $matrixBody = $container.find('.fd-matrix-tbody');
            $matrixBody.empty();

            d.matrix.forEach(function (row) {
                let tr = `<tr><td class="fd-td-length">${row.length}</td>`;
                row.cells.forEach(function (cell) {
                    const cellClass = cell.status === 'good'
                        ? 'fd-cell-good'
                        : (cell.status === 'low' ? 'fd-cell-low' : 'fd-cell-out');
                    tr += `<td class="${cellClass}" title="${cell.item_code} : ${formatIndianNumber(cell.qty)} Nos">${formatIndianNumber(cell.qty)}</td>`;
                });
                tr += '</tr>';
                $matrixBody.append(tr);
            });

            // 4. AAC Stock Footer Counters
            $container.find('.fd-total-aac-stock').text(`${formatIndianNumber(d.total_aac_stock)} Nos.`);
            $container.find('.fd-stat-available-count').text(d.available_sizes_count);
            $container.find('.fd-stat-low-count').text(d.low_stock_sizes_count);
            $container.find('.fd-stat-out-count').text(d.out_of_stock_sizes_count);

            // 5. Raw Material Status Table
            const $rmBody = $container.find('.fd-rm-tbody');
            $rmBody.empty();

            d.raw_materials.forEach(function (rm) {
                const yestVal = rm.consumption_yesterday > 0 ? `${rm.consumption_yesterday.toFixed(2)} ${rm.unit}` : '&ndash;';
                const todayVal = rm.consumption_today > 0 ? `${rm.consumption_today.toFixed(2)} ${rm.unit}` : '&ndash;';
                const availVal = `${rm.available_quantity.toFixed(2)} ${rm.unit}`;

                const tr = `
                    <tr class="fd-rm-row">
                        <td>
                            <div class="fd-rm-item-col" title="${rm.name}">
                                <span class="fd-rm-name-text">${rm.name}</span>
                            </div>
                        </td>
                        <td class="fd-val-col">${yestVal}</td>
                        <td class="fd-val-col">${todayVal}</td>
                        <td class="fd-val-col fd-avail-val">${availVal}</td>
                    </tr>
                `;
                $rmBody.append(tr);
            });

            // 6. Sales Summary
            $container.find('.fd-sales-yesterday').text(formatCurrency(d.sales.yesterday_val));
            $container.find('.fd-sales-today').text(formatCurrency(d.sales.today_val));

            // 7. Payments Summary
            $container.find('.fd-pay-outstanding').text(formatCurrency(d.payments.outstanding));
            $container.find('.fd-pay-received').text(formatCurrency(d.payments.received_today));
        }

        function loadDashboardData() {
            frappe.call({
                method: 'llp_dashboard.llp_dashboard.page.factory_dashboard.factory_dashboard.get_factory_data',
                args: {
                    target_date: selectedDate,
                    height: selectedHeight
                },
                callback: function (r) {
                    if (r && r.message) {
                        renderDashboard(r.message);
                    }
                }
            });
        }

        // Bind Datepicker safely
        $dateInput.datepicker({
            language: 'en',
            dateFormat: 'yyyy-mm-dd',
            autoClose: true,
            position: 'bottom right',
            onShow: function (inst, animationCompleted) {
                if (!animationCompleted && inst.$datepicker) {
                    const $dp = inst.$datepicker;
                    $dp.addClass('fd-datepicker-popup');
                    const offset = $dp.offset();
                    const winWidth = $(window).width();
                    const dpWidth = $dp.outerWidth();
                    if (offset && (offset.left + dpWidth > winWidth - 15)) {
                        const newLeft = Math.max(10, winWidth - dpWidth - 20);
                        $dp.css('left', newLeft + 'px');
                    }
                }
            },
            onSelect: function (formattedDate) {
                if (formattedDate) {
                    selectedDate = formattedDate;
                    loadDashboardData();
                }
            }
        });

        // Bind Height Selector
        $heightSelect.on('change', function () {
            selectedHeight = $(this).val();
            loadDashboardData();
        });

        // Expose refresh hook so switching back to Workspace updates cleanly
        $container.data('fd-refresh', loadDashboardData);

        let invoiceCtrl = null;
        let customerCtrl = null;

        function ensureLedgerAssets(done) {
            const targetHref = '/assets/llp_dashboard/css/customer_ledger.css?v=20261205_4';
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
            if (window.LLPLedgerUI && window.LLPLedgerUI.mountInvoiceLedger) {
                done();
            } else {
                frappe.require('/assets/llp_dashboard/js/customer_ledger_common.js', done);
            }
        }

        function switchFactoryTab(tabKey, drillCustomer) {
            const titles = {
                dashboard: 'FACTORY DASHBOARD',
                invoice_ledger: 'CUSTOMER INVOICE LEDGER',
                customer_ledger: 'CUSTOMER BASED LEDGER',
            };

            $container.find('.fd-tab-btn').each(function () {
                const isActive = $(this).data('fd-tab') === tabKey;
                $(this).toggleClass('active', isActive).attr('aria-selected', isActive ? 'true' : 'false');
            });
            $container.find('.fd-tab-panel').each(function () {
                $(this).toggleClass('active', $(this).data('fd-panel') === tabKey);
            });

            $container.find('.fd-hdr-title-text').text(titles[tabKey] || 'FACTORY DASHBOARD');
            $container.find('.fd-date-box').toggle(tabKey === 'dashboard');

            if (tabKey === 'invoice_ledger') {
                ensureLedgerAssets(function () {
                    const $host = $container.find('[data-fd-host="invoice_ledger"]');
                    if (!invoiceCtrl) {
                        invoiceCtrl = window.LLPLedgerUI.mountInvoiceLedger($host, {
                            embedded: true,
                            initialFilters: drillCustomer ? { customer: drillCustomer } : undefined,
                        });
                    } else if (drillCustomer) {
                        invoiceCtrl.setCustomerFilter(drillCustomer);
                    } else {
                        invoiceCtrl.reload();
                    }
                });
            } else if (tabKey === 'customer_ledger') {
                ensureLedgerAssets(function () {
                    const $host = $container.find('[data-fd-host="customer_ledger"]');
                    if (!customerCtrl) {
                        customerCtrl = window.LLPLedgerUI.mountCustomerLedger($host, {
                            embedded: true,
                            onSelectCustomer: function (custName) {
                                switchFactoryTab('invoice_ledger', custName);
                            },
                        });
                    } else {
                        customerCtrl.reload();
                    }
                });
            }
        }

        $container.find('.fd-tab-btn').on('click', function () {
            switchFactoryTab($(this).data('fd-tab'));
        });

        loadDashboardData();

        // Check if URL specified ?tab=invoice_ledger or ?tab=customer_ledger
        const qp = (window.frappe && frappe.utils && frappe.utils.get_query_params)
            ? frappe.utils.get_query_params()
            : {};
        if (qp.tab === 'invoice_ledger' || qp.tab === 'customer_ledger') {
            switchFactoryTab(qp.tab, qp.customer);
        }
    }

    function isFactoryDashboardWorkspaceActive() {
        if (!window.frappe || !frappe.get_route) return false;
        const route = frappe.get_route();
        if (!route || route[0] !== 'Workspaces') return false;

        if (route[1] && frappe.router && frappe.router.slug(route[1]) === 'factory-dashboard') {
            return true;
        }

        // Handle landing directly on /app when default workspace is Factory Dashboard
        if (!route[1] && frappe.workspace && frappe.workspace.current_page) {
            const wsName = frappe.workspace.current_page.name || frappe.workspace.current_page.title || '';
            if (frappe.router.slug(wsName) === 'factory-dashboard') {
                return true;
            }
        }
        return false;
    }

    function syncWorkspaceMount() {
        const $wsPage = $('#page-Workspaces');
        const active = isFactoryDashboardWorkspaceActive();

        if (!active) {
            $('body').removeClass('fd-workspace-active');
            $wsPage.find('#fd-ws-host').hide();
            return;
        }

        $('body').addClass('fd-workspace-active');

        const $mainSection = $wsPage.find('.layout-main-section').first();
        if (!$mainSection.length) return;

        // If user clicked Edit on Workspace, reveal EditorJS and hide the custom host cleanly
        if ($mainSection.hasClass('edit-mode')) {
            $mainSection.find('#fd-ws-host').hide();
            return;
        }

        const $editorContainer = $mainSection.find('.editor-js-container').first();
        if (!$editorContainer.length) return;

        let $host = $editorContainer.find('#fd-ws-host');
        if (!$host.length) {
            $host = $('<div id="fd-ws-host" class="fd-ws-host"></div>');
            $editorContainer.append($host);
        }

        const wasHidden = $host.is(':hidden');
        $host.show();
        if (!$host.data('fd-mounted')) {
            mount($host);
        } else if (wasHidden && typeof $host.data('fd-refresh') === 'function') {
            $host.data('fd-refresh')();
        }
    }

    window.LLPFactoryDashboard.mount = mount;
    window.LLPFactoryDashboard.syncWorkspaceMount = syncWorkspaceMount;

    // Bind global Desk navigation & Workspace observer
    function initWorkspaceWatcher() {
        if (window.frappe && frappe.router && frappe.router.on) {
            frappe.router.on('change', function () {
                setTimeout(syncWorkspaceMount, 30);
                setTimeout(syncWorkspaceMount, 200);
            });
        }

        if (window.jQuery) {
            jQuery(document).on('page-change', function () {
                setTimeout(syncWorkspaceMount, 30);
                setTimeout(syncWorkspaceMount, 200);
            });
        }

        // Observe #page-Workspaces for async EditorJS load or Edit toggle
        let observedNode = null;
        const observer = new MutationObserver(function () {
            if (isFactoryDashboardWorkspaceActive()) {
                syncWorkspaceMount();
            }
        });

        function attachObserver() {
            const wsEl = document.getElementById('page-Workspaces');
            if (wsEl && wsEl !== observedNode) {
                observedNode = wsEl;
                observer.observe(wsEl, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
            }
            syncWorkspaceMount();
        }

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', attachObserver);
        } else {
            attachObserver();
        }

        // Guarded fallback for initial Workspace async bootstrap
        let tries = 0;
        const bootTimer = setInterval(function () {
            attachObserver();
            tries += 1;
            if (tries >= 20) clearInterval(bootTimer);
        }, 250);
    }

    initWorkspaceWatcher();
})();
