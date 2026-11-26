// Factory Dashboard - Executive Wallboard Page
// Matching SREE AMARAVATHI INFRA INDUSTRIES LLP visual specification

frappe.pages['factory_dashboard'].on_page_load = function(wrapper) {
    // If inside an iframe (e.g. workspace embedded), hide nested navbars immediately
    if (window.self !== window.top) {
        $('html, body').addClass('in-iframe');
        $('.navbar, #navbar, header.navbar, .page-head, .page-breadcrumbs, .sidebar').hide().css('display', 'none !important');
        $('body').css({'padding-top': '0px !important', 'margin': '0px !important'});
        $('.page-container, .main-section, .layout-main-section, .page-wrapper').css({
            'padding': '0px !important',
            'margin': '0px !important'
        });
    }

    var page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Factory Dashboard',
        single_column: true
    });

    // Hide default page head since we have a dedicated executive branded header
    $(page.wrapper).find('.page-head').hide();

    // Secondary check if inside iframe
    if (window.self !== window.top) {
        $('header, .navbar, #navbar').hide();
    }

    var $body = $(page.body);
    $body.empty();

    var selectedHeight = 200;
    var selectedDate = frappe.datetime.get_today();
    var currentData = null;

    // Load custom CSS
    frappe.require('/assets/llp_dashboard/css/factory_dashboard.css');
    $('#freeze, .modal-backdrop').remove();

    // Initial Layout Skeleton
    $body.html(`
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
                    <span class="fd-hdr-title"><i class="fa fa-dashboard mr-1"></i> FACTORY DASHBOARD</span>
                    <div class="fd-date-box">
                        <i class="fa fa-calendar-check-o fd-date-label"></i>
                        <span class="fd-date-label">Date :</span>
                        <input type="text" id="fd-date-picker" class="fd-date-val" readonly value="..." style="width: 105px; text-align: center;">
                    </div>
                </div>
            </div>

            <!-- TOP GRID: AAC STOCK MATRIX (LEFT) + RAW MATERIALS (RIGHT) -->
            <div class="row">
                <!-- LEFT COLUMN: AAC STOCK -->
                <div class="col-lg-7 pr-lg-2">
                    <div class="fd-card">
                        <div class="fd-card-header">
                            <div class="fd-title-left">
                                <span style="font-size: 18px;">🧱</span>
                                <span>AAC BRICK AVAILABLE STOCK (Nos.)</span>
                            </div>
                            <div class="fd-height-selector">
                                <span>Height (mm) :</span>
                                <select id="fd-height-select" class="fd-select-height">
                                    <option value="200" selected>200</option>
                                    <option value="250">250</option>
                                    <option value="300">300</option>
                                </select>
                            </div>
                        </div>

                        <!-- 4x7 Matrix Grid Table -->
                        <div class="table-responsive">
                            <table class="fd-table-matrix" id="fd-matrix-table">
                                <thead>
                                    <tr>
                                        <th class="fd-th-group" rowspan="2" style="width: 80px; vertical-align: middle;">Length<br>(mm)</th>
                                        <th class="fd-th-group" colspan="7">Width (mm)</th>
                                    </tr>
                                    <tr id="fd-matrix-widths-row">
                                        <!-- Width headers rendered via JS -->
                                    </tr>
                                </thead>
                                <tbody id="fd-matrix-tbody">
                                    <tr><td colspan="8" class="text-center py-4 text-muted"><i class="fa fa-spinner fa-spin mr-2"></i>Loading AAC Stock Matrix...</td></tr>
                                </tbody>
                            </table>
                        </div>

                        <!-- Stock Stats Footer Bar -->
                        <div class="fd-stock-footer-bar">
                            <div class="fd-pill-total-stock" style="flex: 2.2; min-width: 240px; white-space: nowrap;">
                                <div class="fd-pill-label" style="white-space: nowrap;">
                                    <span style="font-size: 16px;">📦</span>
                                    <span>Total AAC Stock</span>
                                </div>
                                <div class="fd-pill-val" id="fd-total-aac-stock" style="white-space: nowrap; font-size: 17px; font-weight: 900; padding: 4px 10px;">
                                    0 Nos.
                                </div>
                            </div>

                            <div class="fd-status-stat-card fd-stat-available" style="min-width: 85px;">
                                <div class="fd-stat-title" style="white-space: nowrap;">
                                    <i class="fa fa-check-circle"></i> Available Sizes
                                </div>
                                <div class="fd-stat-num" id="fd-stat-available-count">0</div>
                            </div>

                            <div class="fd-status-stat-card fd-stat-low" style="min-width: 85px;">
                                <div class="fd-stat-title" style="white-space: nowrap;">
                                    <i class="fa fa-exclamation-triangle"></i> Low Stock Sizes
                                </div>
                                <div class="fd-stat-num" id="fd-stat-low-count">0</div>
                            </div>

                            <div class="fd-status-stat-card fd-stat-out" style="min-width: 85px;">
                                <div class="fd-stat-title" style="white-space: nowrap;">
                                    <i class="fa fa-times-circle"></i> Out of Stock Sizes
                                </div>
                                <div class="fd-stat-num" id="fd-stat-out-count">0</div>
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
                <div class="col-lg-5 pl-lg-2">
                    <div class="fd-card">
                        <div class="fd-card-header">
                            <div class="fd-title-left">
                                <span style="font-size: 18px;">⛰️</span>
                                <span>RAW MATERIAL STATUS</span>
                            </div>
                        </div>

                        <div class="table-responsive">
                            <table class="fd-table-rm" id="fd-rm-table">
                                <thead>
                                    <tr>
                                        <th style="text-align: left; width: 32%;">Raw Material</th>
                                        <th style="width: 22%;">Consumption<br>Yesterday<br><span id="fd-rm-yest-date" class="font-weight-normal text-muted">(...)</span></th>
                                        <th style="width: 22%;">Consumption<br>Today<br><span id="fd-rm-today-date" class="font-weight-normal text-muted">(...)</span></th>
                                        <th style="width: 24%;">Available<br>Quantity (Today)<br><span id="fd-rm-avail-date" class="font-weight-normal text-muted">(...)</span></th>
                                    </tr>
                                </thead>
                                <tbody id="fd-rm-tbody">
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
                            <div class="fd-sub-stat-value" id="fd-sales-yesterday">₹ 0</div>
                        </div>

                        <div class="fd-sub-stat-card fd-theme-green">
                            <div class="fd-sub-stat-header">
                                <i class="fa fa-calendar-check-o text-success"></i>
                                <span>Today (<span class="fd-lbl-today">...</span>)</span>
                            </div>
                            <div class="fd-sub-stat-value" id="fd-sales-today">₹ 0</div>
                        </div>
                    </div>
                </div>

                <!-- 2. PAYMENTS SUMMARY (NO BACKGROUND COLOR - CLEAN WHITE) -->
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
                            <div class="fd-sub-stat-value" id="fd-pay-outstanding">₹ 0</div>
                        </div>

                        <div class="fd-sub-stat-card fd-theme-white">
                            <div class="fd-sub-stat-header">
                                <i class="fa fa-check-circle-o text-success"></i>
                                <span>Payments Received Today (<span class="fd-lbl-today">...</span>)</span>
                            </div>
                            <div class="fd-sub-stat-value" id="fd-pay-received">₹ 0</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `);

    // Datepicker Binding (Aligned bottom right so calendar extends inwards and is fully visible)
    var $dateInput = $('#fd-date-picker');
    $dateInput.datepicker({
        language: 'en',
        dateFormat: 'yyyy-mm-dd',
        autoClose: true,
        position: 'bottom right',
        onShow: function(inst, animationCompleted) {
            if (!animationCompleted && inst.$datepicker) {
                var $dp = inst.$datepicker;
                var offset = $dp.offset();
                var winWidth = $(window).width();
                var dpWidth = $dp.outerWidth();
                if (offset.left + dpWidth > winWidth - 15) {
                    var newLeft = Math.max(10, winWidth - dpWidth - 25);
                    $dp.css('left', newLeft + 'px');
                }
            }
        },
        onSelect: function(formattedDate, date) {
            if (formattedDate) {
                selectedDate = formattedDate;
                loadDashboardData();
            }
        }
    });

    // Height Selector Change
    $('#fd-height-select').on('change', function() {
        selectedHeight = $(this).val();
        loadDashboardData();
    });

    // Helper: Indian Currency & Number Formatting (e.g. 2,66,900)
    function formatIndianNumber(num) {
        if (!num && num !== 0) return '0';
        var str = Math.round(num).toString();
        var afterPoint = '';
        if (str.indexOf('.') > 0) {
            afterPoint = str.substring(str.indexOf('.'), str.length);
        }
        var first = Math.floor(num).toString();
        var lastThree = first.substring(first.length - 3);
        var otherNumbers = first.substring(0, first.length - 3);
        if (otherNumbers !== '') {
            lastThree = ',' + lastThree;
        }
        return otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + lastThree + afterPoint;
    }

    function formatCurrency(num) {
        return '₹ ' + formatIndianNumber(num);
    }

    // Material Icons Map
    var materialIcons = {
        "cement": "📦",
        "flyash": "⛰️",
        "lime": "⚪",
        "aluminium": "🥈",
        "chemical": "🧪",
        "oil": "🛢️",
        "gypsum": "🧂",
        "barrel": "🛢️",
        "pump": "⛽",
        "tin": "🥫",
        "wood": "🪵"
    };

    // Load Data Method
    function loadDashboardData() {
        frappe.call({
            method: 'llp_dashboard.llp_dashboard.page.factory_dashboard.factory_dashboard.get_factory_data',
            args: {
                target_date: selectedDate,
                height: selectedHeight
            },
            callback: function(r) {
                if (r && r.message) {
                    currentData = r.message;
                    renderDashboard(currentData);
                }
            }
        });
    }

    function renderDashboard(d) {
        // 1. Header & Dates
        $('#fd-date-picker').val(d.target_date_formatted);
        $('.fd-lbl-today').text(d.target_date_formatted);
        $('.fd-lbl-yest').text(d.yesterday_date_formatted);
        $('#fd-rm-yest-date').text(`(${d.yesterday_date_formatted})`);
        $('#fd-rm-today-date').text(`(${d.target_date_formatted})`);
        $('#fd-rm-avail-date').text(`${d.target_date_formatted}`);

        // 2. AAC Matrix Table Header Widths
        var $widthsRow = $('#fd-matrix-widths-row');
        $widthsRow.empty();
        d.widths.forEach(function(w) {
            $widthsRow.append(`<th class="fd-th-sub" style="width: 13.5%;">${w}</th>`);
        });

        // 3. AAC Matrix Table Rows
        var $matrixBody = $('#fd-matrix-tbody');
        $matrixBody.empty();

        d.matrix.forEach(function(row) {
            var tr = `<tr><td class="fd-td-length">${row.length}</td>`;
            row.cells.forEach(function(cell) {
                var cellClass = cell.status === 'good' ? 'fd-cell-good' : (cell.status === 'low' ? 'fd-cell-low' : 'fd-cell-out');
                tr += `<td class="${cellClass}" title="${cell.item_code} : ${formatIndianNumber(cell.qty)} Nos">${formatIndianNumber(cell.qty)}</td>`;
            });
            tr += '</tr>';
            $matrixBody.append(tr);
        });

        // 4. AAC Stock Footer Counters
        $('#fd-total-aac-stock').text(`${formatIndianNumber(d.total_aac_stock)} Nos.`);
        $('#fd-stat-available-count').text(d.available_sizes_count);
        $('#fd-stat-low-count').text(d.low_stock_sizes_count);
        $('#fd-stat-out-count').text(d.out_of_stock_sizes_count);

        // 5. Raw Material Status Table
        var $rmBody = $('#fd-rm-tbody');
        $rmBody.empty();

        d.raw_materials.forEach(function(rm) {
            var iconEmoji = materialIcons[rm.icon] || '📦';
            var yestVal = rm.consumption_yesterday > 0 ? `${rm.consumption_yesterday.toFixed(2)} ${rm.unit}` : '&ndash;';
            var todayVal = rm.consumption_today > 0 ? `${rm.consumption_today.toFixed(2)} ${rm.unit}` : '&ndash;';
            var availVal = `${rm.available_quantity.toFixed(2)} ${rm.unit}`;

            var tr = `
                <tr class="fd-rm-row">
                    <td>
                        <div class="fd-rm-item-col">
                            <span class="fd-rm-icon">${iconEmoji}</span>
                            <span>${rm.name}</span>
                        </div>
                    </td>
                    <td class="fd-val-col">${yestVal}</td>
                    <td class="fd-val-col">${todayVal}</td>
                    <td class="fd-val-col font-weight-bold" style="color: #002b5c;">${availVal}</td>
                </tr>
            `;
            $rmBody.append(tr);
        });

        // 6. Sales Summary
        $('#fd-sales-yesterday').text(formatCurrency(d.sales.yesterday_val));
        $('#fd-sales-today').text(formatCurrency(d.sales.today_val));

        // 7. Payments Summary
        $('#fd-pay-outstanding').text(formatCurrency(d.payments.outstanding));
        $('#fd-pay-received').text(formatCurrency(d.payments.received_today));
    }

    // Initial Load
    loadDashboardData();
};
