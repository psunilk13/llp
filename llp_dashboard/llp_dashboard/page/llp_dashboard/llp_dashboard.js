frappe.pages['llp_dashboard'].on_page_load = function(wrapper) {
    var page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Manufacturing ERP Dashboard',
        single_column: true
    });

    // Load CSS
    frappe.require('/assets/llp_dashboard/css/llp_dashboard.css');

    // Ensure ECharts is loaded
    if (!window.echarts) {
        frappe.require('/assets/llp_dashboard/js/echarts.min.js', function() {
            initDashboard(page);
        });
    } else {
        initDashboard(page);
    }
};

function initDashboard(page) {
    let activeTab = 'stock';
    let currentDateFilter = 'today';
    let customFromDate = null;
    let customToDate = null;

    let summaryData = null;
    let stockData = null;
    let salesData = null;
    let prodData = null;
    let rmData = null;
    let chartsData = null;
    let reconData = null;
    let chartInstances = {};

    const $body = $(page.body);
    $body.empty();

    // Render Main Layout HTML
    const html = `
    <div class="llp-dashboard-wrapper">
        <!-- 1. Corporate Header Banner -->
        <div class="llp-header-card">
            <div class="d-flex flex-wrap justify-content-between align-items-center">
                <div>
                    <h1 class="llp-company-title">
                        <i class="fa fa-industry text-warning"></i>
                        SREE AMARAVATHI INFRA INDUSTRIES LLP
                        <span class="llp-brand-badge">BRICKMAN</span>
                    </h1>
                    <div class="llp-brand-tagline">STRONGER &bull; LIGHTER &bull; SMARTER &bull; AAC BLOCKS MANUFACTURING</div>
                </div>
                <div class="text-right d-none d-md-block">
                    <span class="badge badge-light p-2 font-weight-bold" style="font-size: 11px; letter-spacing: 0.5px;">
                        <i class="fa fa-map-marker text-danger mr-1"></i> VISAKHAPATNAM, AP
                    </span>
                </div>
            </div>
            <div class="llp-meta-grid">
                <div class="llp-meta-item">
                    <i class="fa fa-id-card"></i> <strong>GSTIN:</strong> 37AFPFS2249H1ZJ
                </div>
                <div class="llp-meta-item">
                    <i class="fa fa-registered"></i> <strong>LLPIN:</strong> ACN-9169
                </div>
                <div class="llp-meta-item">
                    <i class="fa fa-phone"></i> <strong>Phone:</strong> +91 94 91 49 19 19
                </div>
                <div class="llp-meta-item">
                    <i class="fa fa-envelope"></i> <strong>Email:</strong> sreeamaravathiblocks@gmail.com
                </div>
                <div class="llp-meta-item">
                    <i class="fa fa-building"></i> <strong>Factory:</strong> Survey No 9P, Gangasani Agraharam, Sontyam, Anandapuram (M), Visakhapatnam – 531173 (Landmark: Opp Ravi Rays Petrol Bunk)
                </div>
            </div>
        </div>

        <!-- 2. Section 8: DATE FILTERS (Global Date Filter & Toolbar) -->
        <div class="llp-filter-card">
            <div class="d-flex align-items-center flex-wrap gap-2">
                <span class="font-weight-bold mr-2 text-muted small text-uppercase">
                    <i class="fa fa-filter text-primary mr-1"></i> Date Filter:
                </span>
                <div class="llp-date-pills">
                    <div class="llp-date-pill active" data-filter="today">Today</div>
                    <div class="llp-date-pill" data-filter="yesterday">Yesterday</div>
                    <div class="llp-date-pill" data-filter="last_7_days">Last 7 Days</div>
                    <div class="llp-date-pill" data-filter="last_30_days">Last 30 Days</div>
                    <div class="llp-date-pill" data-filter="custom">Custom Date Range</div>
                </div>
                <div id="llp-custom-date-box" class="align-items-center ml-2" style="display: none; gap: 6px;">
                    <input type="date" id="llp-from-date" class="form-control form-control-sm" style="width: 140px; height: 32px; font-size: 12px;">
                    <span class="text-muted small">to</span>
                    <input type="date" id="llp-to-date" class="form-control form-control-sm" style="width: 140px; height: 32px; font-size: 12px;">
                    <button id="llp-apply-custom" class="btn btn-primary btn-sm" style="height: 32px; font-size: 12px; padding: 4px 12px;">Apply</button>
                </div>
            </div>
            <div class="d-flex align-items-center gap-2">
                <span id="llp-selected-date-label" class="badge badge-light border text-primary font-weight-bold px-2 py-1" style="font-size: 12px;">
                    <i class="fa fa-calendar mr-1"></i> Today
                </span>
                <button id="llp-refresh-btn" class="btn btn-default btn-sm border" title="Refresh Dashboard">
                    <i class="fa fa-refresh text-primary mr-1"></i> Refresh
                </button>
            </div>
        </div>

        <!-- 3. Section 5: DASHBOARD SUMMARY CARDS (Top 6 Important Figures) -->
        <div class="llp-kpi-grid">
            <!-- 1. Total AAC Available Stock -->
            <div class="llp-kpi-card llp-kpi-stock" data-action="open-stock-modal" title="Click for Detailed Stock Report">
                <div class="llp-kpi-header">
                    <span class="llp-kpi-title" id="kpi-title-stock">Total AAC Stock</span>
                    <div class="llp-kpi-icon llp-icon-green"><i class="fa fa-cubes"></i></div>
                </div>
                <div class="llp-kpi-val text-success" id="kpi-total-stock">--</div>
                <div class="llp-kpi-sub">
                    <span id="kpi-stock-sub">--</span>
                    <span class="llp-badge llp-badge-green" id="kpi-stock-badge">As of Today</span>
                </div>
            </div>

            <!-- 2. Today's / Period AAC Block Sales -->
            <div class="llp-kpi-card llp-kpi-sales-today" data-action="open-sales-modal" data-target="period" title="Click for Sales Report">
                <div class="llp-kpi-header">
                    <span class="llp-kpi-title" id="kpi-title-sales">Today's Sales</span>
                    <div class="llp-kpi-icon llp-icon-blue"><i class="fa fa-shopping-cart"></i></div>
                </div>
                <div class="llp-kpi-val text-primary" id="kpi-today-sales">--</div>
                <div class="llp-kpi-sub">
                    <span id="kpi-today-sales-val">--</span>
                    <span class="llp-badge llp-badge-blue" id="kpi-sales-badge">Sales</span>
                </div>
            </div>

            <!-- 3. Yesterday's / Comparative Sales -->
            <div class="llp-kpi-card llp-kpi-sales-yesterday" data-action="open-sales-modal" data-target="yesterday" title="Click for Yesterday's Sales Report">
                <div class="llp-kpi-header">
                    <span class="llp-kpi-title" id="kpi-title-comp-sales">Yesterday's Sales</span>
                    <div class="llp-kpi-icon llp-icon-blue"><i class="fa fa-history"></i></div>
                </div>
                <div class="llp-kpi-val text-primary" id="kpi-yesterday-sales">--</div>
                <div class="llp-kpi-sub">
                    <span id="kpi-yesterday-sales-val">--</span>
                    <span class="llp-badge llp-badge-blue" id="kpi-comp-sales-badge">Comparison</span>
                </div>
            </div>

            <!-- 4. Today's / Period Production -->
            <div class="llp-kpi-card llp-kpi-prod-today" data-action="open-prod-modal" data-target="period" title="Click for Production Report">
                <div class="llp-kpi-header">
                    <span class="llp-kpi-title" id="kpi-title-prod">Today's Production</span>
                    <div class="llp-kpi-icon llp-icon-green"><i class="fa fa-cogs"></i></div>
                </div>
                <div class="llp-kpi-val text-success" id="kpi-today-prod">--</div>
                <div class="llp-kpi-sub">
                    <span id="kpi-today-prod-sub">--</span>
                    <span class="llp-badge llp-badge-green" id="kpi-prod-badge">Produced</span>
                </div>
            </div>

            <!-- 5. Yesterday's Production -->
            <div class="llp-kpi-card llp-kpi-prod-yesterday" data-action="open-prod-modal" data-target="yesterday" title="Click for Yesterday's Production Report">
                <div class="llp-kpi-header">
                    <span class="llp-kpi-title" id="kpi-title-comp-prod">Yesterday's Production</span>
                    <div class="llp-kpi-icon llp-icon-indigo"><i class="fa fa-calendar-check-o"></i></div>
                </div>
                <div class="llp-kpi-val" style="color: #4f46e5;" id="kpi-yesterday-prod">--</div>
                <div class="llp-kpi-sub">
                    <span id="kpi-yesterday-prod-sub">--</span>
                    <span class="badge badge-light border">Output</span>
                </div>
            </div>

            <!-- 6. Raw Material Available Stock -->
            <div class="llp-kpi-card llp-kpi-rm" data-action="open-rm-modal" title="Click for Raw Materials Report">
                <div class="llp-kpi-header">
                    <span class="llp-kpi-title">Raw Material Stock</span>
                    <div class="llp-kpi-icon llp-icon-orange"><i class="fa fa-cubes"></i></div>
                </div>
                <div class="llp-kpi-val" style="color: #ea580c;" id="kpi-rm-stock">--</div>
                <div class="llp-kpi-sub">
                    <span id="kpi-rm-sub">10 Materials</span>
                    <span id="kpi-rm-badge" class="llp-badge llp-badge-orange">--</span>
                </div>
            </div>
        </div>

        <!-- 4. Navigation Tabs -->
        <div class="llp-nav-tabs">
            <div class="llp-nav-tab active" data-tab="stock">
                <i class="fa fa-th-large text-success"></i> 1. Available Stock (84 Sizes)
            </div>
            <div class="llp-nav-tab" data-tab="sales">
                <i class="fa fa-bar-chart text-primary"></i> 2. AAC Block Sales
            </div>
            <div class="llp-nav-tab" data-tab="production">
                <i class="fa fa-industry text-success"></i> 3. Production Details
            </div>
            <div class="llp-nav-tab" data-tab="raw-materials">
                <i class="fa fa-flask text-warning"></i> 4. Raw Material & Consumption
            </div>
            <div class="llp-nav-tab" data-tab="charts">
                <i class="fa fa-line-chart text-info"></i> 6. Charts & Reports
            </div>
            <div class="llp-nav-tab" data-tab="reconciliation">
                <i class="fa fa-shield text-danger"></i> 7. Stock Reconciliation & Alerts
            </div>
        </div>

        <!-- TAB 1: AAC BLOCK AVAILABLE STOCK (84 SIZES) -->
        <div id="tab-stock" class="llp-section active">
            <div class="llp-card">
                <div class="llp-card-title">
                    <span>
                        <i class="fa fa-th-large text-success mr-1"></i> AAC Block Available Stock (84 Size Combinations)
                    </span>
                    <span class="text-muted font-weight-normal small" id="stock-summary-stat">
                        Loading stock levels...
                    </span>
                </div>

                <!-- Dimension & Stock Filters -->
                <div class="llp-dimension-filter-bar">
                    <div class="llp-filter-group">
                        <span class="llp-filter-label"><i class="fa fa-arrows-h mr-1"></i> Length (mm):</span>
                        <select id="filter-length" class="llp-select">
                            <option value="">All Lengths</option>
                            <option value="600">600 mm</option>
                            <option value="500">500 mm</option>
                            <option value="400">400 mm</option>
                            <option value="300">300 mm</option>
                        </select>
                    </div>

                    <div class="llp-filter-group">
                        <span class="llp-filter-label"><i class="fa fa-arrows-v mr-1"></i> Height (mm):</span>
                        <select id="filter-height" class="llp-select">
                            <option value="">All Heights</option>
                            <option value="200">200 mm</option>
                            <option value="250">250 mm</option>
                            <option value="300">300 mm</option>
                        </select>
                    </div>

                    <div class="llp-filter-group">
                        <span class="llp-filter-label"><i class="fa fa-cube mr-1"></i> Thickness (mm):</span>
                        <select id="filter-thickness" class="llp-select">
                            <option value="">All Thicknesses</option>
                            <option value="100">100 mm</option>
                            <option value="125">125 mm</option>
                            <option value="150">150 mm</option>
                            <option value="200">200 mm</option>
                            <option value="225">225 mm</option>
                            <option value="250">250 mm</option>
                            <option value="300">300 mm</option>
                        </select>
                    </div>

                    <div class="llp-filter-group">
                        <span class="llp-filter-label"><i class="fa fa-tag mr-1"></i> Status:</span>
                        <select id="filter-stock-status" class="llp-select">
                            <option value="">All Statuses</option>
                            <option value="in_stock">In Stock (> 0)</option>
                            <option value="low_stock">Low Stock (< 500)</option>
                            <option value="out_of_stock">Out of Stock (= 0)</option>
                        </select>
                    </div>

                    <div class="llp-filter-group flex-grow-1" style="min-width: 170px;">
                        <input type="text" id="filter-search" class="form-control form-control-sm" placeholder="Search dimension, e.g. 600 x 200..." style="height: 32px; font-size: 12px;">
                    </div>

                    <div>
                        <button id="clear-stock-filters" class="btn btn-default btn-xs text-muted border">
                            <i class="fa fa-times mr-1"></i> Reset Filters
                        </button>
                    </div>
                </div>

                <!-- 84 Combinations Table -->
                <div class="llp-table-responsive" style="max-height: 520px; overflow-y: auto;">
                    <table class="llp-table" id="table-aac-stock">
                        <thead>
                            <tr>
                                <th style="width: 50px;">#</th>
                                <th>Block Size (L x H x T)</th>
                                <th>Length</th>
                                <th>Height</th>
                                <th>Thickness</th>
                                <th class="text-right">Available Stock (Nos)</th>
                                <th class="text-right">Rate (₹)</th>
                                <th class="text-right">Total Value (₹)</th>
                                <th class="text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody id="tbody-aac-stock">
                            <tr><td colspan="9" class="text-center py-4 text-muted"><i class="fa fa-spinner fa-spin mr-2"></i>Loading 84 AAC size combinations...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- TAB 2: AAC BLOCK SALES -->
        <div id="tab-sales" class="llp-section">
            <div class="llp-card">
                <div class="llp-card-title">
                    <span>
                        <i class="fa fa-shopping-cart text-primary mr-1"></i> AAC Block Sales Report
                        <span id="sales-period-tag" class="badge badge-light border text-primary ml-2 font-weight-normal" style="font-size: 11px;">Today</span>
                    </span>
                    <div class="d-flex align-items-center gap-2">
                        <div class="btn-group btn-group-sm">
                            <button class="btn btn-xs btn-outline-primary sales-sub-btn active" data-sub="selected">Selected Period</button>
                            <button class="btn btn-xs btn-outline-primary sales-sub-btn" data-sub="today">Today's Sales</button>
                            <button class="btn btn-xs btn-outline-primary sales-sub-btn" data-sub="yesterday">Yesterday's Sales</button>
                        </div>
                    </div>
                </div>

                <!-- Sales Comparison Stats -->
                <div class="row mb-3">
                    <div class="col-md-3">
                        <div class="p-3 bg-light rounded border">
                            <span class="text-muted small text-uppercase font-weight-bold">Total Blocks Sold</span>
                            <h3 id="sales-total-blocks" class="mb-0 font-weight-bold text-primary">0 Nos</h3>
                        </div>
                    </div>
                    <div class="col-md-3">
                        <div class="p-3 bg-light rounded border">
                            <span class="text-muted small text-uppercase font-weight-bold">Total Sales Value</span>
                            <h3 id="sales-total-value" class="mb-0 font-weight-bold text-success">₹ 0</h3>
                        </div>
                    </div>
                    <div class="col-md-3">
                        <div class="p-3 bg-light rounded border">
                            <span class="text-muted small text-uppercase font-weight-bold">Total Invoices</span>
                            <h3 id="sales-total-invoices" class="mb-0 font-weight-bold text-dark">0</h3>
                        </div>
                    </div>
                    <div class="col-md-3">
                        <div class="p-3 bg-light rounded border">
                            <span class="text-muted small text-uppercase font-weight-bold">Average Selling Price</span>
                            <h3 id="sales-avg-price" class="mb-0 font-weight-bold" style="color: #6366f1;">₹ 0 / Block</h3>
                        </div>
                    </div>
                </div>

                <!-- Size-wise Sales Breakdown Table -->
                <div class="d-flex justify-content-between align-items-center mb-2">
                    <h6 class="font-weight-bold text-muted mb-0 text-uppercase" style="font-size: 11px;">Size-wise Sales Breakdown (84 Sizes)</h6>
                    <input type="text" id="sales-size-search" class="form-control form-control-sm" placeholder="Filter sizes in sales..." style="width: 200px; height: 28px; font-size: 11px;">
                </div>
                <div class="llp-table-responsive mb-4" style="max-height: 380px;">
                    <table class="llp-table" id="table-sales-sizes">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>AAC Block Size</th>
                                <th>Dimensions (mm)</th>
                                <th class="text-right">Quantity Sold (Nos)</th>
                                <th class="text-right">Average Rate (₹)</th>
                                <th class="text-right">Sales Value (₹)</th>
                                <th class="text-center">Invoices Count</th>
                            </tr>
                        </thead>
                        <tbody id="tbody-sales-sizes">
                            <tr><td colspan="7" class="text-center py-3 text-muted">Loading sales breakdown...</td></tr>
                        </tbody>
                    </table>
                </div>

                <!-- Raw Invoices Drilldown Table -->
                <h6 class="font-weight-bold text-muted mb-2 text-uppercase" style="font-size: 11px;">Invoices Drilldown (Zero Duplicate Dispatch Counting)</h6>
                <div class="llp-table-responsive" style="max-height: 300px;">
                    <table class="llp-table">
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Invoice No</th>
                                <th>Customer</th>
                                <th>Item Sold</th>
                                <th class="text-right">Qty (Nos)</th>
                                <th class="text-right">Rate (₹)</th>
                                <th class="text-right">Amount (₹)</th>
                            </tr>
                        </thead>
                        <tbody id="tbody-sales-invoices">
                            <tr><td colspan="7" class="text-center py-3 text-muted">Loading invoices...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- TAB 3: PRODUCTION DETAILS -->
        <div id="tab-production" class="llp-section">
            <div class="llp-card">
                <div class="llp-card-title">
                    <span>
                        <i class="fa fa-cogs text-success mr-1"></i> Production Output & Performance
                    </span>
                    <span id="prod-period-badge" class="badge badge-light border text-success">Today</span>
                </div>

                <!-- Production KPI Cards -->
                <div class="row mb-3">
                    <div class="col-md-4">
                        <div class="p-3 bg-light rounded border">
                            <span class="text-muted small text-uppercase font-weight-bold" id="prod-period-title">Today's Total Production</span>
                            <h3 id="prod-today-total" class="mb-0 font-weight-bold text-success">0 Nos</h3>
                            <span class="small text-muted" id="prod-today-damage">Damage: 0 Nos</span>
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="p-3 bg-light rounded border">
                            <span class="text-muted small text-uppercase font-weight-bold">Yesterday's Total Production</span>
                            <h3 id="prod-yesterday-total" class="mb-0 font-weight-bold text-primary">0 Nos</h3>
                            <span class="small text-muted" id="prod-yesterday-damage">Damage: 0 Nos</span>
                        </div>
                    </div>
                    <div class="col-md-4">
                        <div class="p-3 bg-light rounded border">
                            <span class="text-muted small text-uppercase font-weight-bold">Production Quality Pass Rate</span>
                            <h3 id="prod-efficiency" class="mb-0 font-weight-bold" style="color: #059669;">98.5%</h3>
                            <span class="small text-muted" id="prod-eff-sub">Finished Goods vs Scrap</span>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <!-- Size-wise Production -->
                    <div class="col-md-7">
                        <h6 class="font-weight-bold text-muted mb-2 text-uppercase" style="font-size: 11px;">Size-wise Production Breakdown</h6>
                        <div class="llp-table-responsive" style="max-height: 380px;">
                            <table class="llp-table">
                                <thead>
                                    <tr>
                                        <th>Size</th>
                                        <th class="text-right">Produced (Nos)</th>
                                        <th class="text-right">Damage (Nos)</th>
                                        <th class="text-right">Net Good (Nos)</th>
                                        <th style="width: 140px;">Share</th>
                                    </tr>
                                </thead>
                                <tbody id="tbody-prod-sizes">
                                    <tr><td colspan="5" class="text-center py-3 text-muted">Loading size-wise production...</td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <!-- Production Trend Table -->
                    <div class="col-md-5">
                        <h6 class="font-weight-bold text-muted mb-2 text-uppercase" style="font-size: 11px;">Daily Production History</h6>
                        <div class="llp-table-responsive" style="max-height: 380px;">
                            <table class="llp-table">
                                <thead>
                                    <tr>
                                        <th>Date</th>
                                        <th>Day</th>
                                        <th class="text-right">Produced (Nos)</th>
                                        <th class="text-right">Damage</th>
                                    </tr>
                                </thead>
                                <tbody id="tbody-prod-trend">
                                    <tr><td colspan="4" class="text-center py-3 text-muted">Loading trend...</td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- TAB 4: RAW MATERIAL STOCK & CONSUMPTION -->
        <div id="tab-raw-materials" class="llp-section">
            <div class="llp-card">
                <div class="llp-card-title">
                    <span>
                        <i class="fa fa-flask text-warning mr-1"></i> Raw Material Stock & Consumption (10 Key Materials)
                    </span>
                    <div class="d-flex align-items-center gap-2">
                        <span class="badge badge-light border text-muted" id="rm-date-badge">Closing Stock & Daily Consumption</span>
                    </div>
                </div>

                <div class="llp-table-responsive" style="max-height: 520px;">
                    <table class="llp-table">
                        <thead>
                            <tr>
                                <th style="width: 50px;">#</th>
                                <th>Material Name</th>
                                <th>ERP Item Code</th>
                                <th class="text-center">Unit</th>
                                <th class="text-right" style="color: #10b981;">Available Stock (Closing)</th>
                                <th class="text-right" style="color: #3b82f6;">Yesterday's Consumption</th>
                                <th class="text-right" style="color: #ea580c;">Today's / Period Consumption</th>
                                <th class="text-right">Reorder Level</th>
                                <th class="text-center">Days Cover</th>
                                <th class="text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody id="tbody-raw-materials">
                            <tr><td colspan="10" class="text-center py-4 text-muted"><i class="fa fa-spinner fa-spin mr-2"></i>Loading raw materials...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- TAB 5: CHARTS & REPORTS (6 CHARTS) -->
        <div id="tab-charts" class="llp-section">
            <div class="llp-charts-grid">
                <!-- 1. Production vs Sales – Last 7 Days -->
                <div class="llp-card">
                    <div class="llp-card-title">
                        <span><i class="fa fa-exchange text-primary mr-1"></i> Production vs Sales</span>
                        <span class="badge badge-light border small chart-period-badge">Trend</span>
                    </div>
                    <div id="chart-prod-vs-sales" class="llp-chart-container"></div>
                </div>

                <!-- 2. Available Stock Analysis -->
                <div class="llp-card">
                    <div class="llp-card-title">
                        <span><i class="fa fa-pie-chart text-success mr-1"></i> Available Stock Analysis (By Thickness)</span>
                        <span class="badge badge-light border small">As on Selected Date</span>
                    </div>
                    <div id="chart-stock-analysis" class="llp-chart-container"></div>
                </div>

                <!-- 3. Raw Material Consumption -->
                <div class="llp-card">
                    <div class="llp-card-title">
                        <span><i class="fa fa-flask text-warning mr-1"></i> Raw Material Consumption</span>
                        <span class="badge badge-light border small">Today vs Yesterday</span>
                    </div>
                    <div id="chart-rm-consumption" class="llp-chart-container"></div>
                </div>

                <!-- 4. Size-wise AAC Block Stock -->
                <div class="llp-card">
                    <div class="llp-card-title">
                        <span><i class="fa fa-bar-chart text-info mr-1"></i> Top Size-wise AAC Block Stock</span>
                        <span class="badge badge-light border small">Top 10 Inventory</span>
                    </div>
                    <div id="chart-size-stock" class="llp-chart-container"></div>
                </div>

                <!-- 5. Daily Sales Trend -->
                <div class="llp-card">
                    <div class="llp-card-title">
                        <span><i class="fa fa-line-chart text-primary mr-1"></i> Daily Sales Trend (Volume & Value)</span>
                        <span class="badge badge-light border small chart-period-badge">Trend</span>
                    </div>
                    <div id="chart-sales-trend" class="llp-chart-container"></div>
                </div>

                <!-- 6. Daily Production Trend -->
                <div class="llp-card">
                    <div class="llp-card-title">
                        <span><i class="fa fa-area-chart text-success mr-1"></i> Daily Production Trend</span>
                        <span class="badge badge-light border small chart-period-badge">Trend</span>
                    </div>
                    <div id="chart-prod-trend" class="llp-chart-container"></div>
                </div>
            </div>
        </div>

        <!-- TAB 6: STOCK RECONCILIATION & ALERTS -->
        <div id="tab-reconciliation" class="llp-section">
            <div class="llp-card">
                <div class="llp-card-title">
                    <span>
                        <i class="fa fa-shield text-danger mr-1"></i> Stock Reconciliation & System Alerts
                    </span>
                    <span id="recon-status-badge" class="badge badge-success">Audited</span>
                </div>

                <div class="row mb-4">
                    <div class="col-md-12">
                        <h6 class="font-weight-bold text-muted mb-2 text-uppercase" style="font-size: 11px;">Live Inventory Alerts & Notices</h6>
                        <div id="recon-alerts-list">
                            <div class="alert alert-light border text-muted">Checking system alerts...</div>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-md-12">
                        <h6 class="font-weight-bold text-muted mb-2 text-uppercase" style="font-size: 11px;">Stock Integrity & Ledger Verification</h6>
                        <p class="text-muted small">
                            Verifies that all physical warehouse balances in <code>tabBin</code> strictly match the double-entry transactions in <code>tabStock Ledger Entry</code>.
                        </p>
                        <div class="llp-table-responsive" style="max-height: 350px;">
                            <table class="llp-table">
                                <thead>
                                    <tr>
                                        <th>Item Code</th>
                                        <th class="text-right">Bin Current Stock (Nos)</th>
                                        <th class="text-right">Stock Ledger Balance (Nos)</th>
                                        <th class="text-right">Variance</th>
                                        <th class="text-center">Status</th>
                                    </tr>
                                </thead>
                                <tbody id="tbody-reconciliation">
                                    <tr><td colspan="5" class="text-center py-3 text-muted">Loading reconciliation status...</td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Modal Container -->
        <div id="llp-modal-root" style="display: none;"></div>
    </div>
    `;

    $body.html(html);

    // Event Bindings
    setupEventHandlers();

    // Initial Data Fetch
    loadAllData();

    function setupEventHandlers() {
        // Tab Navigation
        $body.on('click', '.llp-nav-tab', function() {
            $('.llp-nav-tab').removeClass('active');
            $('.llp-section').removeClass('active');
            $(this).addClass('active');
            activeTab = $(this).data('tab');
            $(`#tab-${activeTab}`).addClass('active');

            if (activeTab === 'charts') {
                setTimeout(renderAllCharts, 100);
            }
        });

        // Global Date Filter Pills
        $body.on('click', '.llp-date-pill', function() {
            $('.llp-date-pill').removeClass('active');
            $(this).addClass('active');
            currentDateFilter = $(this).data('filter');

            if (currentDateFilter === 'custom') {
                $('#llp-custom-date-box').css('display', 'flex');
            } else {
                $('#llp-custom-date-box').hide();
                customFromDate = null;
                customToDate = null;
                loadAllData();
            }
        });

        // Custom Date Range Apply Button
        $('#llp-apply-custom').on('click', function() {
            const fDate = $('#llp-from-date').val();
            const tDate = $('#llp-to-date').val();
            if (!fDate || !tDate) {
                frappe.msgprint(__('Please select both From and To dates.'));
                return;
            }
            if (fDate > tDate) {
                frappe.msgprint(__('From Date cannot be later than To Date.'));
                return;
            }
            customFromDate = fDate;
            customToDate = tDate;
            loadAllData();
        });

        // Refresh Button
        $('#llp-refresh-btn').on('click', function() {
            frappe.show_alert({message: __('Refreshing dashboard data...'), indicator: 'blue'});
            loadAllData();
        });

        // Tab 1 Dimension & Status Filters
        $('#filter-length, #filter-height, #filter-thickness, #filter-stock-status').on('change', function() {
            loadStockTable();
        });

        $('#filter-search').on('keyup', debounce(function() {
            loadStockTable();
        }, 300));

        $('#clear-stock-filters').on('click', function() {
            $('#filter-length').val('');
            $('#filter-height').val('');
            $('#filter-thickness').val('');
            $('#filter-stock-status').val('');
            $('#filter-search').val('');
            loadStockTable();
        });

        // Tab 2 Sales Sub-buttons (Selected Period / Today / Yesterday)
        $body.on('click', '.sales-sub-btn', function() {
            $('.sales-sub-btn').removeClass('active');
            $(this).addClass('active');
            const sub = $(this).data('sub');
            if (sub === 'selected') {
                loadSalesData(currentDateFilter, customFromDate, customToDate);
            } else {
                loadSalesData(sub);
            }
        });

        // Tab 2 Sales Size Search Filter
        $('#sales-size-search').on('keyup', debounce(function() {
            const term = $(this).val().toLowerCase().trim();
            $('#tbody-sales-sizes tr').each(function() {
                const text = $(this).text().toLowerCase();
                $(this).toggle(text.indexOf(term) > -1);
            });
        }, 200));

        // KPI Card Clicks -> Open Drilldown Modal
        $body.on('click', '.llp-kpi-card', function() {
            const action = $(this).data('action');
            const target = $(this).data('target') || 'today';
            if (action === 'open-stock-modal') {
                showModal('Available Stock Details', renderStockModalContent());
            } else if (action === 'open-sales-modal') {
                showModal(`Sales Details (${target === 'yesterday' ? "Yesterday" : (summaryData ? summaryData.date_label : "Period")})`, renderSalesModalContent(target));
            } else if (action === 'open-prod-modal') {
                showModal(`Production Details (${target === 'yesterday' ? "Yesterday" : (summaryData ? summaryData.date_label : "Period")})`, renderProdModalContent(target));
            } else if (action === 'open-rm-modal') {
                showModal('Raw Material Stock & Safety Levels', renderRmModalContent());
            }
        });

        // Close modal
        $body.on('click', '.llp-modal-close, .llp-modal-backdrop', function(e) {
            if ($(e.target).hasClass('llp-modal-backdrop') || $(e.target).closest('.llp-modal-close').length) {
                $('#llp-modal-root').empty().hide();
            }
        });

        // Window resize adjusts ECharts
        $(window).on('resize', debounce(function() {
            Object.values(chartInstances).forEach(chart => {
                if (chart && typeof chart.resize === 'function') {
                    chart.resize();
                }
            });
        }, 250));
    }

    // Orchestrates full refresh according to current active filters
    function loadAllData() {
        frappe.call({
            method: 'llp_dashboard.llp_dashboard.page.llp_dashboard.llp_dashboard.get_dashboard_summary',
            args: {
                date_filter: currentDateFilter,
                from_date: customFromDate,
                to_date: customToDate
            },
            callback: function(r) {
                if (r && r.message) {
                    summaryData = r.message;
                    updateSummaryCards(summaryData);
                    // Pass historical as_of_date to Stock Table
                    loadStockTable(summaryData.as_of_date);
                }
            }
        });

        loadSalesData(currentDateFilter, customFromDate, customToDate);
        loadProductionData(currentDateFilter, customFromDate, customToDate);
        loadRawMaterialsData(currentDateFilter, customFromDate, customToDate);
        loadChartsData(currentDateFilter, customFromDate, customToDate);
        loadReconciliationData();
    }

    function updateSummaryCards(d) {
        // Date label update
        $('#llp-selected-date-label').html(`<i class="fa fa-calendar mr-1"></i> ${d.date_label}`);
        $('.chart-period-badge').text(d.date_filter.replace('_', ' ').toUpperCase());

        // 1. Stock Card
        $('#kpi-total-stock').text(formatNumber(d.total_aac_stock));
        $('#kpi-stock-sub').text(`Val: ₹ ${formatCurrency(d.total_stock_value)}`);
        $('#kpi-stock-badge').text(`As of ${d.as_of_date}`);

        // 2. Sales Card
        if (d.date_filter === 'today') {
            $('#kpi-title-sales').text("Today's Sales");
            $('#kpi-today-sales').text(formatNumber(d.today_sales_qty) + ' Nos');
            $('#kpi-today-sales-val').text(`₹ ${formatCurrency(d.today_sales_val)}`);
            $('#kpi-sales-badge').text("Today");
        } else if (d.date_filter === 'yesterday') {
            $('#kpi-title-sales').text("Yesterday's Sales");
            $('#kpi-today-sales').text(formatNumber(d.period_sales_qty) + ' Nos');
            $('#kpi-today-sales-val').text(`₹ ${formatCurrency(d.period_sales_val)}`);
            $('#kpi-sales-badge').text("Yesterday");
        } else {
            $('#kpi-title-sales').text("Period Sales");
            $('#kpi-today-sales').text(formatNumber(d.period_sales_qty) + ' Nos');
            $('#kpi-today-sales-val').text(`₹ ${formatCurrency(d.period_sales_val)}`);
            $('#kpi-sales-badge').text(d.date_filter.replace('_', ' '));
        }

        // 3. Yesterday's / Comparative Sales
        $('#kpi-yesterday-sales').text(formatNumber(d.yesterday_sales_qty) + ' Nos');
        $('#kpi-yesterday-sales-val').text(`₹ ${formatCurrency(d.yesterday_sales_val)}`);

        // 4. Production Card
        if (d.date_filter === 'today') {
            $('#kpi-title-prod').text("Today's Production");
            $('#kpi-today-prod').text(formatNumber(d.today_production) + ' Nos');
            $('#kpi-today-prod-sub').text(`Damage: ${formatNumber(d.period_damage)} Nos`);
            $('#kpi-prod-badge').text("Today");
        } else if (d.date_filter === 'yesterday') {
            $('#kpi-title-prod').text("Yesterday's Production");
            $('#kpi-today-prod').text(formatNumber(d.period_production) + ' Nos');
            $('#kpi-today-prod-sub').text(`Damage: ${formatNumber(d.period_damage)} Nos`);
            $('#kpi-prod-badge').text("Yesterday");
        } else {
            $('#kpi-title-prod').text("Period Production");
            $('#kpi-today-prod').text(formatNumber(d.period_production) + ' Nos');
            $('#kpi-today-prod-sub').text(`Total Damage: ${formatNumber(d.period_damage)} Nos`);
            $('#kpi-prod-badge').text(d.date_filter.replace('_', ' '));
        }

        // 5. Yesterday's Production
        $('#kpi-yesterday-prod').text(formatNumber(d.yesterday_production) + ' Nos');
        $('#kpi-yesterday-prod-sub').text(`${d.yesterday_date || 'Previous'}`);

        // 6. Raw Material Stock
        if (d.rm_summary) {
            $('#kpi-rm-stock').text(`${d.rm_summary.total_mt} MT`);
            $('#kpi-rm-sub').text(`${d.rm_summary.total_items} Materials Tracked`);
            $('#kpi-rm-badge').text(d.rm_summary.status).removeClass('llp-badge-orange llp-badge-red llp-badge-green')
                .addClass(d.rm_summary.low_stock_count > 0 ? 'llp-badge-red' : 'llp-badge-green');
        }
    }

    function loadStockTable(asOfDate) {
        const lengths = $('#filter-length').val();
        const heights = $('#filter-height').val();
        const thicknesses = $('#filter-thickness').val();
        const stockStatus = $('#filter-stock-status').val();
        const search = $('#filter-search').val();
        const targetDate = asOfDate || (summaryData ? summaryData.as_of_date : null);

        frappe.call({
            method: 'llp_dashboard.llp_dashboard.page.llp_dashboard.llp_dashboard.get_aac_stock',
            args: {
                lengths: lengths ? [lengths] : null,
                heights: heights ? [heights] : null,
                thicknesses: thicknesses ? [thicknesses] : null,
                stock_status: stockStatus || null,
                search: search || null,
                as_of_date: targetDate
            },
            callback: function(r) {
                if (r && r.message) {
                    stockData = r.message;
                    renderStockTable(stockData);
                }
            }
        });
    }

    function renderStockTable(d) {
        $('#stock-summary-stat').html(`
            Matching Combinations: <strong>${d.total_combinations} of 84</strong> &bull; 
            Total Stock: <strong class="text-success">${formatNumber(d.total_stock_qty)} Nos</strong> &bull; 
            Valuation: <strong>₹ ${formatCurrency(d.total_stock_value)}</strong> &bull;
            <span class="text-primary font-weight-bold">As of ${d.as_of_date}</span>
        `);

        const $tbody = $('#tbody-aac-stock');
        $tbody.empty();

        if (!d.sizes || d.sizes.length === 0) {
            $tbody.html('<tr><td colspan="9" class="text-center py-4 text-muted"><i class="fa fa-info-circle mr-1"></i> No AAC block sizes match the selected filters.</td></tr>');
            return;
        }

        d.sizes.forEach((s, idx) => {
            const statusBadge = s.status === 'In Stock' 
                ? '<span class="llp-badge llp-badge-green">In Stock</span>'
                : (s.status === 'Low Stock' 
                    ? '<span class="llp-badge llp-badge-orange">Low Stock</span>'
                    : '<span class="llp-badge llp-badge-red">Out of Stock</span>');

            const row = `
                <tr class="stock-row" data-code="${s.item_code}">
                    <td class="text-muted small">${idx + 1}</td>
                    <td class="font-weight-bold text-primary">${s.item_code}</td>
                    <td>${s.length} mm</td>
                    <td>${s.height} mm</td>
                    <td>${s.thickness} mm</td>
                    <td class="text-right font-weight-bold ${s.actual_qty > 0 ? 'text-success' : 'text-danger'}">
                        ${formatNumber(s.actual_qty)}
                    </td>
                    <td class="text-right text-muted">₹ ${s.valuation_rate.toFixed(2)}</td>
                    <td class="text-right font-weight-bold">₹ ${formatCurrency(s.stock_value)}</td>
                    <td class="text-center">${statusBadge}</td>
                </tr>
            `;
            $tbody.append(row);
        });

        // Click row opens detail
        $tbody.find('.stock-row').on('click', function() {
            const code = $(this).data('code');
            const item = d.sizes.find(x => x.item_code === code);
            if (item) {
                showModal(`Size Stock: ${item.item_code}`, `
                    <div class="p-3">
                        <div class="row mb-3">
                            <div class="col-6"><strong>Length:</strong> ${item.length} mm</div>
                            <div class="col-6"><strong>Height:</strong> ${item.height} mm</div>
                            <div class="col-6"><strong>Thickness:</strong> ${item.thickness} mm</div>
                            <div class="col-6"><strong>HSN Code:</strong> 68159910</div>
                        </div>
                        <hr>
                        <div class="row mb-3">
                            <div class="col-6"><span class="text-muted">Available Stock (as on ${d.as_of_date}):</span> <h3 class="text-success font-weight-bold">${formatNumber(item.actual_qty)} Nos</h3></div>
                            <div class="col-6"><span class="text-muted">Stock Valuation:</span> <h3 class="text-primary font-weight-bold">₹ ${formatCurrency(item.stock_value)}</h3></div>
                        </div>
                        <div class="text-right mt-3">
                            <a href="/app/item/${encodeURIComponent(item.item_code)}" class="btn btn-sm btn-primary" target="_blank">
                                <i class="fa fa-external-link mr-1"></i> Open Item Master
                            </a>
                        </div>
                    </div>
                `);
            }
        });
    }

    function loadSalesData(filter, fDate, tDate) {
        frappe.call({
            method: 'llp_dashboard.llp_dashboard.page.llp_dashboard.llp_dashboard.get_aac_sales',
            args: {
                date_filter: filter || currentDateFilter,
                from_date: fDate || customFromDate,
                to_date: tDate || customToDate
            },
            callback: function(r) {
                if (r && r.message) {
                    salesData = r.message;
                    renderSalesTable(salesData);
                }
            }
        });
    }

    function renderSalesTable(d) {
        $('#sales-period-tag').text(d.date_label || d.date_filter);
        $('#sales-total-blocks').text(formatNumber(d.total_blocks_sold) + ' Nos');
        $('#sales-total-value').text('₹ ' + formatCurrency(d.total_sales_value));
        $('#sales-total-invoices').text(d.total_invoices);
        $('#sales-avg-price').text('₹ ' + d.avg_selling_price.toFixed(2) + ' / Block');

        const $tbodySizes = $('#tbody-sales-sizes');
        $tbodySizes.empty();

        if (!d.size_wise_sales || d.size_wise_sales.length === 0) {
            $tbodySizes.html('<tr><td colspan="7" class="text-center py-4 text-muted"><i class="fa fa-info-circle mr-1"></i> No sales recorded for the selected filter period.</td></tr>');
        } else {
            d.size_wise_sales.forEach((s, idx) => {
                $tbodySizes.append(`
                    <tr>
                        <td class="text-muted small">${idx + 1}</td>
                        <td class="font-weight-bold text-primary">${s.item_code}</td>
                        <td>${s.dimensions}</td>
                        <td class="text-right font-weight-bold text-success">${formatNumber(s.qty)}</td>
                        <td class="text-right text-muted">₹ ${s.avg_rate.toFixed(2)}</td>
                        <td class="text-right font-weight-bold">₹ ${formatCurrency(s.amount)}</td>
                        <td class="text-center"><span class="badge badge-light border">${s.invoices_count}</span></td>
                    </tr>
                `);
            });
        }

        const $tbodyInv = $('#tbody-sales-invoices');
        $tbodyInv.empty();

        if (!d.raw_invoices || d.raw_invoices.length === 0) {
            $tbodyInv.html('<tr><td colspan="7" class="text-center py-3 text-muted">No invoices found for this period.</td></tr>');
        } else {
            d.raw_invoices.forEach(inv => {
                $tbodyInv.append(`
                    <tr>
                        <td>${inv.posting_date}</td>
                        <td><a href="/app/sales-invoice/${encodeURIComponent(inv.invoice_no)}" class="text-primary font-weight-bold" target="_blank">${inv.invoice_no}</a></td>
                        <td>${inv.customer}</td>
                        <td>${inv.item_name}</td>
                        <td class="text-right font-weight-bold">${formatNumber(inv.qty)}</td>
                        <td class="text-right text-muted">₹ ${inv.rate.toFixed(2)}</td>
                        <td class="text-right font-weight-bold text-success">₹ ${formatCurrency(inv.amount)}</td>
                    </tr>
                `);
            });
        }
    }

    function loadProductionData(filter, fDate, tDate) {
        frappe.call({
            method: 'llp_dashboard.llp_dashboard.page.llp_dashboard.llp_dashboard.get_production_details',
            args: {
                date_filter: filter || currentDateFilter,
                from_date: fDate || customFromDate,
                to_date: tDate || customToDate
            },
            callback: function(r) {
                if (r && r.message) {
                    prodData = r.message;
                    renderProductionView(prodData);
                }
            }
        });
    }

    function renderProductionView(d) {
        $('#prod-period-badge').text(d.date_label || d.date_filter);
        if (d.date_filter === 'today') {
            $('#prod-period-title').text("Today's Total Production");
            $('#prod-today-total').text(formatNumber(d.today_production) + ' Nos');
            $('#prod-today-damage').text(`Damage: ${formatNumber(d.today_damage)} Nos`);
        } else if (d.date_filter === 'yesterday') {
            $('#prod-period-title').text("Yesterday's Total Production");
            $('#prod-today-total').text(formatNumber(d.period_production) + ' Nos');
            $('#prod-today-damage').text(`Damage: ${formatNumber(d.period_damage)} Nos`);
        } else {
            $('#prod-period-title').text("Period Total Production");
            $('#prod-today-total').text(formatNumber(d.period_production) + ' Nos');
            $('#prod-today-damage').text(`Damage: ${formatNumber(d.period_damage)} Nos`);
        }

        $('#prod-yesterday-total').text(formatNumber(d.yesterday_production) + ' Nos');
        $('#prod-yesterday-damage').text(`Damage: ${formatNumber(d.yesterday_damage)} Nos`);

        const totalProd = (d.date_filter === 'today' ? d.today_production : d.period_production);
        const totalDmg = (d.date_filter === 'today' ? d.today_damage : d.period_damage);
        const eff = (totalProd + totalDmg) > 0 ? ((totalProd / (totalProd + totalDmg)) * 100).toFixed(1) : 98.5;
        $('#prod-efficiency').text(eff + '%');

        // Size-wise production
        const $tbodySizes = $('#tbody-prod-sizes');
        $tbodySizes.empty();

        if (!d.size_wise || d.size_wise.length === 0) {
            $tbodySizes.html('<tr><td colspan="5" class="text-center py-4 text-muted"><i class="fa fa-info-circle mr-1"></i> No production output found for the selected period.</td></tr>');
        } else {
            d.size_wise.forEach(s => {
                $tbodySizes.append(`
                    <tr>
                        <td class="font-weight-bold text-primary">${s.size}</td>
                        <td class="text-right font-weight-bold text-success">${formatNumber(s.produced)}</td>
                        <td class="text-right text-danger">${formatNumber(s.damage)}</td>
                        <td class="text-right font-weight-bold">${formatNumber(s.net_produced)}</td>
                        <td>
                            <div class="progress" style="height: 6px;">
                                <div class="progress-bar bg-success" style="width: ${s.percent}%;"></div>
                            </div>
                            <span class="small text-muted">${s.percent}%</span>
                        </td>
                    </tr>
                `);
            });
        }

        // Daily trend table
        const $tbodyTrend = $('#tbody-prod-trend');
        $tbodyTrend.empty();

        if (!d.trend_last_7_days || d.trend_last_7_days.length === 0) {
            $tbodyTrend.html('<tr><td colspan="4" class="text-center py-3 text-muted">No trend data available for this range.</td></tr>');
        } else {
            d.trend_last_7_days.forEach(t => {
                $tbodyTrend.append(`
                    <tr>
                        <td>${t.date}</td>
                        <td class="font-weight-bold">${t.day}</td>
                        <td class="text-right font-weight-bold text-success">${formatNumber(t.produced)}</td>
                        <td class="text-right text-danger">${formatNumber(t.damage)}</td>
                    </tr>
                `);
            });
        }
    }

    function loadRawMaterialsData(filter, fDate, tDate) {
        frappe.call({
            method: 'llp_dashboard.llp_dashboard.page.llp_dashboard.llp_dashboard.get_raw_materials',
            args: {
                date_filter: filter || currentDateFilter,
                from_date: fDate || customFromDate,
                to_date: tDate || customToDate
            },
            callback: function(r) {
                if (r && r.message) {
                    rmData = r.message;
                    renderRawMaterialsTable(rmData);
                }
            }
        });
    }

    function renderRawMaterialsTable(materials) {
        const $tbody = $('#tbody-raw-materials');
        $tbody.empty();

        if (!materials || materials.length === 0) {
            $tbody.html('<tr><td colspan="10" class="text-center py-4 text-muted">No raw materials found.</td></tr>');
            return;
        }

        materials.forEach((m, idx) => {
            const badgeClass = m.status === 'Healthy' ? 'llp-badge-green' : (m.status === 'Low' ? 'llp-badge-orange' : 'llp-badge-red');
            $tbody.append(`
                <tr>
                    <td class="text-muted small">${idx + 1}</td>
                    <td class="font-weight-bold" style="color: #0b2545;">${m.name}</td>
                    <td class="text-muted small">${m.item_code}</td>
                    <td class="text-center"><span class="badge badge-light border">${m.unit}</span></td>
                    <td class="text-right font-weight-bold text-success">${m.available_stock} ${m.unit}</td>
                    <td class="text-right text-primary font-weight-bold">${m.yesterday_consumption} ${m.unit}</td>
                    <td class="text-right text-warning font-weight-bold" style="color: #ea580c !important;">
                        ${currentDateFilter in ['today', 'yesterday'] ? m.today_consumption : m.period_consumption} ${m.unit}
                    </td>
                    <td class="text-right text-muted">${m.reorder_level} ${m.unit}</td>
                    <td class="text-center font-weight-bold ${m.days_remaining < 3 ? 'text-danger' : 'text-dark'}">${m.days_remaining} Days</td>
                    <td class="text-center"><span class="llp-badge ${badgeClass}">${m.status}</span></td>
                </tr>
            `);
        });
    }

    function loadChartsData(filter, fDate, tDate) {
        frappe.call({
            method: 'llp_dashboard.llp_dashboard.page.llp_dashboard.llp_dashboard.get_charts_data',
            args: {
                date_filter: filter || currentDateFilter,
                from_date: fDate || customFromDate,
                to_date: tDate || customToDate
            },
            callback: function(r) {
                if (r && r.message) {
                    chartsData = r.message;
                    if (activeTab === 'charts') {
                        renderAllCharts();
                    }
                }
            }
        });
    }

    function renderAllCharts() {
        if (!chartsData || !window.echarts) return;

        // 1. Production vs Sales
        initOrUpdateChart('chart-prod-vs-sales', {
            tooltip: { trigger: 'axis' },
            legend: { data: ['Production (Nos)', 'Sales (Nos)'], top: 5 },
            grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
            xAxis: { type: 'category', data: chartsData.production_vs_sales.dates },
            yAxis: { type: 'value' },
            series: [
                {
                    name: 'Production (Nos)',
                    type: 'bar',
                    itemStyle: { color: '#10b981', borderRadius: [4, 4, 0, 0] },
                    data: chartsData.production_vs_sales.production
                },
                {
                    name: 'Sales (Nos)',
                    type: 'bar',
                    itemStyle: { color: '#2563eb', borderRadius: [4, 4, 0, 0] },
                    data: chartsData.production_vs_sales.sales
                }
            ]
        });

        // 2. Available Stock Analysis (By Thickness)
        initOrUpdateChart('chart-stock-analysis', {
            tooltip: { trigger: 'item', formatter: '{b}: {c} Nos ({d}%)' },
            legend: { orient: 'vertical', left: 'left', top: 'middle' },
            series: [
                {
                    name: 'Stock by Thickness',
                    type: 'pie',
                    radius: ['45%', '70%'],
                    center: ['65%', '50%'],
                    avoidLabelOverlap: false,
                    itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
                    label: { show: false },
                    data: chartsData.stock_by_thickness
                }
            ]
        });

        // 3. Raw Material Consumption
        initOrUpdateChart('chart-rm-consumption', {
            tooltip: { trigger: 'axis' },
            legend: { data: ['Current Consumption', 'Yesterday Consumption'], top: 5 },
            grid: { left: '3%', right: '4%', bottom: '15%', containLabel: true },
            xAxis: {
                type: 'category',
                data: chartsData.rm_consumption.materials,
                axisLabel: { interval: 0, rotate: 30 }
            },
            yAxis: { type: 'value' },
            series: [
                {
                    name: 'Current Consumption',
                    type: 'bar',
                    itemStyle: { color: '#ea580c' },
                    data: chartsData.rm_consumption.today
                },
                {
                    name: 'Yesterday Consumption',
                    type: 'bar',
                    itemStyle: { color: '#3b82f6' },
                    data: chartsData.rm_consumption.yesterday
                }
            ]
        });

        // 4. Size-wise AAC Block Stock
        initOrUpdateChart('chart-size-stock', {
            tooltip: { trigger: 'axis' },
            grid: { left: '3%', right: '6%', bottom: '3%', containLabel: true },
            xAxis: { type: 'value' },
            yAxis: {
                type: 'category',
                data: chartsData.size_stock.sizes.slice().reverse()
            },
            series: [
                {
                    name: 'Available Stock (Nos)',
                    type: 'bar',
                    itemStyle: { color: '#059669', borderRadius: [0, 4, 4, 0] },
                    data: chartsData.size_stock.quantities.slice().reverse()
                }
            ]
        });

        // 5. Daily Sales Trend
        initOrUpdateChart('chart-sales-trend', {
            tooltip: { trigger: 'axis' },
            legend: { data: ['Sales Quantity (Nos)', 'Revenue (₹)'], top: 5 },
            grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
            xAxis: { type: 'category', data: chartsData.sales_trend.dates },
            yAxis: [
                { type: 'value', name: 'Nos' },
                { type: 'value', name: '₹', position: 'right' }
            ],
            series: [
                {
                    name: 'Sales Quantity (Nos)',
                    type: 'line',
                    smooth: true,
                    itemStyle: { color: '#2563eb' },
                    areaStyle: { opacity: 0.1, color: '#2563eb' },
                    data: chartsData.sales_trend.quantities
                },
                {
                    name: 'Revenue (₹)',
                    type: 'line',
                    yAxisIndex: 1,
                    smooth: true,
                    itemStyle: { color: '#10b981' },
                    data: chartsData.sales_trend.values
                }
            ]
        });

        // 6. Daily Production Trend
        initOrUpdateChart('chart-prod-trend', {
            tooltip: { trigger: 'axis' },
            legend: { data: ['Daily Output (Nos)'], top: 5 },
            grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
            xAxis: { type: 'category', data: chartsData.production_trend.dates },
            yAxis: { type: 'value' },
            series: [
                {
                    name: 'Daily Output (Nos)',
                    type: 'line',
                    smooth: true,
                    itemStyle: { color: '#10b981' },
                    areaStyle: { opacity: 0.15, color: '#10b981' },
                    data: chartsData.production_trend.quantities
                }
            ]
        });
    }

    function initOrUpdateChart(id, options) {
        const dom = document.getElementById(id);
        if (!dom) return;

        if (!chartInstances[id]) {
            chartInstances[id] = window.echarts.init(dom);
        }
        chartInstances[id].setOption(options, true);
        chartInstances[id].resize();
    }

    function loadReconciliationData() {
        frappe.call({
            method: 'llp_dashboard.llp_dashboard.page.llp_dashboard.llp_dashboard.get_reconciliation_and_alerts',
            callback: function(r) {
                if (r && r.message) {
                    reconData = r.message;
                    renderReconciliationView(reconData);
                }
            }
        });
    }

    function renderReconciliationView(d) {
        const $alerts = $('#recon-alerts-list');
        $alerts.empty();

        if (!d.alerts || d.alerts.length === 0) {
            $alerts.html('<div class="alert alert-success"><i class="fa fa-check-circle mr-2"></i> All systems healthy. No inventory mismatches or critical raw material alerts.</div>');
        } else {
            d.alerts.forEach(a => {
                const icon = a.type === 'danger' ? 'fa-exclamation-triangle' : (a.type === 'warning' ? 'fa-exclamation-circle' : 'fa-info-circle');
                $alerts.append(`
                    <div class="alert alert-${a.type} d-flex align-items-center mb-2">
                        <i class="fa ${icon} mr-3 fa-lg"></i>
                        <div>
                            <strong>${a.title}</strong>: ${a.message}
                        </div>
                    </div>
                `);
            });
        }

        const $tbody = $('#tbody-reconciliation');
        $tbody.empty();

        if (d.reconciliation.is_balanced) {
            $('#recon-status-badge').text('Fully Balanced').removeClass('badge-danger').addClass('badge-success');
            $tbody.html('<tr><td colspan="5" class="text-center py-3 text-success font-weight-bold"><i class="fa fa-check-circle mr-2"></i> Perfect Match! All AAC block bins match the Stock Ledger Entry totals.</td></tr>');
        } else {
            $('#recon-status-badge').text('Variance Detected').removeClass('badge-success').addClass('badge-danger');
            d.reconciliation.mismatches.forEach(m => {
                const diff = m.bin_qty - m.sle_qty;
                $tbody.append(`
                    <tr>
                        <td class="font-weight-bold">${m.item_code}</td>
                        <td class="text-right text-success font-weight-bold">${formatNumber(m.bin_qty)}</td>
                        <td class="text-right text-primary font-weight-bold">${formatNumber(m.sle_qty)}</td>
                        <td class="text-right font-weight-bold text-danger">${formatNumber(diff)}</td>
                        <td class="text-center"><span class="badge badge-warning">Needs Review</span></td>
                    </tr>
                `);
            });
        }
    }

    // Modal helpers
    function showModal(title, bodyHtml) {
        const modalHtml = `
            <div class="llp-modal-backdrop">
                <div class="llp-modal-dialog">
                    <div class="llp-modal-header">
                        <h5 class="llp-modal-title">${title}</h5>
                        <button type="button" class="llp-modal-close">&times;</button>
                    </div>
                    <div class="llp-modal-body">
                        ${bodyHtml}
                    </div>
                </div>
            </div>
        `;
        $('#llp-modal-root').html(modalHtml).show();
    }

    function renderStockModalContent() {
        if (!stockData) return '<p>Loading stock data...</p>';
        return `
            <div>
                <p><strong>Total Available AAC Blocks:</strong> ${formatNumber(stockData.total_stock_qty)} Nos (As of ${stockData.as_of_date})</p>
                <p><strong>Total Stock Valuation:</strong> ₹ ${formatCurrency(stockData.total_stock_value)}</p>
                <p class="text-muted small">Switch to the "Available Stock (84 Sizes)" tab to apply filters by Length, Height, and Thickness.</p>
            </div>
        `;
    }

    function renderSalesModalContent(target) {
        if (!salesData) return '<p>Loading sales data...</p>';
        const comp = salesData.comparison[target] || salesData.comparison['period'] || {qty: 0, value: 0};
        return `
            <div>
                <div class="alert alert-info">
                    <h5>Sales Total (${target === 'yesterday' ? "Yesterday" : salesData.date_label})</h5>
                    <h3 class="text-primary font-weight-bold">${formatNumber(comp.qty)} Blocks Sold</h3>
                    <h4>₹ ${formatCurrency(comp.value)}</h4>
                </div>
                <p class="text-muted small">Detailed invoices and size breakdowns are available in the "AAC Block Sales" tab.</p>
            </div>
        `;
    }

    function renderProdModalContent(target) {
        if (!prodData) return '<p>Loading production data...</p>';
        const qty = target === 'yesterday' ? prodData.yesterday_production : prodData.period_production;
        const dmg = target === 'yesterday' ? prodData.yesterday_damage : prodData.period_damage;
        return `
            <div>
                <div class="alert alert-success">
                    <h5>Production Total (${target === 'yesterday' ? "Yesterday" : prodData.date_label})</h5>
                    <h3 class="text-success font-weight-bold">${formatNumber(qty)} Blocks Produced</h3>
                    <p class="mb-0 text-muted">Damage: ${formatNumber(dmg)} Blocks</p>
                </div>
                <p class="text-muted small">Check the "Production Details" tab for size-wise output and history.</p>
            </div>
        `;
    }

    function renderRmModalContent() {
        if (!rmData) return '<p>Loading raw materials...</p>';
        return `
            <div>
                <p>Displaying stock coverage for all 10 raw materials required in production.</p>
                <ul class="list-group">
                    ${rmData.map(m => `
                        <li class="list-group-item d-flex justify-content-between align-items-center">
                            <span><strong>${m.name}</strong> (${m.unit})</span>
                            <span class="badge ${m.status === 'Healthy' ? 'badge-success' : 'badge-danger'} p-2">${m.available_stock} ${m.unit}</span>
                        </li>
                    `).join('')}
                </ul>
            </div>
        `;
    }

    // Utility formatting functions
    function formatNumber(num) {
        if (num === null || num === undefined || isNaN(num)) return '0';
        return Number(num).toLocaleString('en-IN');
    }

    function formatCurrency(val) {
        if (val === null || val === undefined || isNaN(val)) return '0.00';
        return Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function debounce(func, wait) {
        let timeout;
        return function() {
            const context = this, args = arguments;
            clearTimeout(timeout);
            timeout = setTimeout(function() {
                func.apply(context, args);
            }, wait);
        };
    }
}
