frappe.pages['bricks4'].on_page_load = function(wrapper) {
    var page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Brick Dashboard',
        single_column: true
    });

    let $container = $(page.body).append(`
        <div style="padding: 15px; background-color: var(--bg-color); min-height: 100vh;">

            <!-- Compact Filter Dropdowns Section -->
            <div class="row mb-3">
                <div class="col-md-3">
                    <div class="dropdown-filter-wrapper position-relative">
                        <label class="font-weight-bold text-muted mb-1" style="font-size: 11px; text-transform: uppercase;">Item Group</label>
                        <div id="item-group-dropdown-btn" class="form-control d-flex justify-content-between align-items-center" style="cursor: pointer; background: var(--control-bg); height: 35px; font-size: 13px;">
                            <span class="selected-text text-truncate">All Item Groups</span>
                            <span class="caret"></span>
                        </div>
                        <div id="item-group-menu" class="card shadow border p-2 position-absolute w-100" style="display: none; z-index: 1050; max-height: 200px; overflow-y: auto; background: var(--card-bg);">
                            <div id="item-group-checkboxes">
                                <span class="text-muted small">Loading...</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="col-md-3">
                    <div class="dropdown-filter-wrapper position-relative">
                        <label class="font-weight-bold text-muted mb-1" style="font-size: 11px; text-transform: uppercase;">Warehouse</label>
                        <div id="warehouse-dropdown-btn" class="form-control d-flex justify-content-between align-items-center" style="cursor: pointer; background: var(--control-bg); height: 35px; font-size: 13px;">
                            <span class="selected-text text-truncate">All Warehouses</span>
                            <span class="caret"></span>
                        </div>
                        <div id="warehouse-menu" class="card shadow border p-2 position-absolute w-100" style="display: none; z-index: 1050; max-height: 200px; overflow-y: auto; background: var(--card-bg);">
                            <div id="warehouse-checkboxes">
                                <span class="text-muted small">Loading...</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="col-md-2">
                    <div class="dropdown-filter-wrapper position-relative">
                        <label class="font-weight-bold text-muted mb-1" style="font-size: 11px; text-transform: uppercase;">Length</label>
                        <div id="length-dropdown-btn" class="form-control d-flex justify-content-between align-items-center" style="cursor: pointer; background: var(--control-bg); height: 35px; font-size: 13px;">
                            <span class="selected-text text-truncate">All Lengths</span>
                            <span class="caret"></span>
                        </div>
                        <div id="length-menu" class="card shadow border p-2 position-absolute w-100" style="display: none; z-index: 1050; max-height: 200px; overflow-y: auto; background: var(--card-bg);">
                            <div id="length-checkboxes">
                                <span class="text-muted small">Loading...</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="col-md-2">
                    <div class="dropdown-filter-wrapper position-relative">
                        <label class="font-weight-bold text-muted mb-1" style="font-size: 11px; text-transform: uppercase;">Height</label>
                        <div id="height-dropdown-btn" class="form-control d-flex justify-content-between align-items-center" style="cursor: pointer; background: var(--control-bg); height: 35px; font-size: 13px;">
                            <span class="selected-text text-truncate">All Heights</span>
                            <span class="caret"></span>
                        </div>
                        <div id="height-menu" class="card shadow border p-2 position-absolute w-100" style="display: none; z-index: 1050; max-height: 200px; overflow-y: auto; background: var(--card-bg);">
                            <div id="height-checkboxes">
                                <span class="text-muted small">Loading...</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="col-md-2">
                    <div class="dropdown-filter-wrapper position-relative">
                        <label class="font-weight-bold text-muted mb-1" style="font-size: 11px; text-transform: uppercase;">Thickness</label>
                        <div id="thickness-dropdown-btn" class="form-control d-flex justify-content-between align-items-center" style="cursor: pointer; background: var(--control-bg); height: 35px; font-size: 13px;">
                            <span class="selected-text text-truncate">All Thicknesses</span>
                            <span class="caret"></span>
                        </div>
                        <div id="thickness-menu" class="card shadow border p-2 position-absolute w-100" style="display: none; z-index: 1050; max-height: 200px; overflow-y: auto; background: var(--card-bg);">
                            <div id="thickness-checkboxes">
                                <span class="text-muted small">Loading...</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="row mb-3">
                <div class="col-md-12 text-right">
                    <button id="reset-filters" class="btn btn-default btn-xs text-muted">Clear All Filters</button>
                </div>
            </div>

            <!-- Production Summary Metrics Header -->
            <div class="row mb-4">
                <div class="col-md-6">
                    <div class="card p-3 shadow-sm border-0 d-flex flex-row justify-content-between align-items-center" style="background: var(--card-bg); border-radius: 8px;">
                        <div>
                            <span class="text-muted small text-uppercase font-weight-bold" style="font-size: 11px;">Today's Total Production</span>
                            <h3 id="today-production-val" class="mb-0 font-weight-bold" style="color: #2e7d32;">0</h3>
                        </div>
                        <div class="p-2 rounded bg-light text-success">
                            <i class="fa fa-cubes fa-2x"></i>
                        </div>
                    </div>
                </div>
                <div class="col-md-6">
                    <div class="card p-3 shadow-sm border-0 d-flex flex-row justify-content-between align-items-center" style="background: var(--card-bg); border-radius: 8px;">
                        <div>
                            <span class="text-muted small text-uppercase font-weight-bold" style="font-size: 11px;">Yesterday's Total Production</span>
                            <h3 id="yesterday-production-val" class="mb-0 font-weight-bold" style="color: #1565c0;">0</h3>
                        </div>
                        <div class="p-2 rounded bg-light text-primary">
                            <i class="fa fa-cube fa-2x"></i>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Item Stock Chart Section (AAC BLOCKS Only) -->
            <div class="row mb-4">
                <div class="col-md-12">
                    <div class="card p-3 shadow-sm border-0" style="background: var(--card-bg); border-radius: 8px;">
                        <div class="d-flex justify-content-between align-items-center mb-2 px-2">
                            <span class="font-weight-bold text-muted" style="font-size: 13px;">AAC BLOCKS Item Stock Balance</span>
                        </div>
                        <div id="item-stock-chart" style="width: 100%; height: 380px;"></div>
                    </div>
                </div>
            </div>

            <!-- Production Charts Row: Size-wise & Last 7 Days Trend -->
            <div class="row mb-4">
                <div class="col-md-6">
                    <div class="card p-3 shadow-sm border-0" style="background: var(--card-bg); border-radius: 8px;">
                        <div class="d-flex justify-content-between align-items-center mb-2 px-2">
                            <span class="font-weight-bold text-muted" style="font-size: 13px;">Size-wise Production</span>
                        </div>
                        <div id="size-production-chart" style="width: 100%; height: 350px;"></div>
                    </div>
                </div>
                <div class="col-md-6">
                    <div class="card p-3 shadow-sm border-0" style="background: var(--card-bg); border-radius: 8px;">
                        <div class="d-flex justify-content-between align-items-center mb-2 px-2">
                            <span class="font-weight-bold text-muted" style="font-size: 13px;">Last 7 Days Production Trend</span>
                        </div>
                        <div id="trend-production-chart" style="width: 100%; height: 350px;"></div>
                    </div>
                </div>
            </div>

        </div>
    `);

    let rawStockData = [];
    let itemStockChartInstance = null;
    let sizeProductionChartInstance = null;
    let trendProductionChartInstance = null;

    function fmtInt(val) {
        return String(Math.round(flt(val)));
    }

    $(document).on('click', function(e) {
        if (!$(e.target).closest('.dropdown-filter-wrapper').length) {
            $('.card.position-absolute').hide();
        }
    });

    $('#item-group-dropdown-btn').on('click', function(e) { e.stopPropagation(); $('.card.position-absolute').not('#item-group-menu').hide(); $('#item-group-menu').toggle(); });
    $('#warehouse-dropdown-btn').on('click', function(e) { e.stopPropagation(); $('.card.position-absolute').not('#warehouse-menu').hide(); $('#warehouse-menu').toggle(); });
    $('#length-dropdown-btn').on('click', function(e) { e.stopPropagation(); $('.card.position-absolute').not('#length-menu').hide(); $('#length-menu').toggle(); });
    $('#height-dropdown-btn').on('click', function(e) { e.stopPropagation(); $('.card.position-absolute').not('#height-menu').hide(); $('#height-menu').toggle(); });
    $('#thickness-dropdown-btn').on('click', function(e) { e.stopPropagation(); $('.card.position-absolute').not('#thickness-menu').hide(); $('#thickness-menu').toggle(); });

    updateDashboard({});
    fetchProductionData();

    function updateDashboard(filters) {
        let activeFilters = filters || {};

        frappe.call({
            method: "llp_dashboard.llp_dashboard.page.bricks4.bricks4.get_brick_filter_options",
            args: activeFilters,
            callback: function(r) {
                if (r.message) populateCheckboxes(r.message);
            }
        });

        frappe.call({
            method: "llp_dashboard.llp_dashboard.page.bricks4.bricks4.get_item_stock",
            args: activeFilters,
            callback: function(r) {
                rawStockData = r.message || [];
                renderItemStockChart();
            }
        });
    }

    function fetchProductionData() {
        frappe.call({
            method: "llp_dashboard.llp_dashboard.page.bricks4.bricks4.get_production_summary",
            callback: function(r) {
                if (r.message) {
                    let data = r.message;
                    $('#today-production-val').text(fmtInt(data.today_production));
                    $('#yesterday-production-val').text(fmtInt(data.yesterday_production));

                    renderSizeProductionChart(data.size_wise || []);
                    renderTrendProductionChart(data.trend_last_7_days || []);
                }
            }
        });
    }

    function populateCheckboxes(options) {
        let checkedGroups = $('.item-group-cb:checked').map(function() { return this.value; }).get();
        let checkedWarehouses = $('.warehouse-cb:checked').map(function() { return this.value; }).get();
        let checkedLengths = $('.length-cb:checked').map(function() { return this.value; }).get();
        let checkedHeights = $('.height-cb:checked').map(function() { return this.value; }).get();
        let checkedThicknesses = $('.thickness-cb:checked').map(function() { return this.value; }).get();

        let cbStyle = "display: block; margin-bottom: 4px; font-size: 12px; cursor: pointer; font-weight: normal;";

        let $groupContainer = $('#item-group-checkboxes').empty();
        (options.item_groups || []).forEach(g => {
            let isChecked = checkedGroups.includes(g) ? 'checked' : '';
            $groupContainer.append(`<label style="${cbStyle}" title="${g}"><input type="checkbox" class="filter-checkbox item-group-cb" value="${g}" ${isChecked} style="margin-right: 5px;"> ${g}</label>`);
        });

        let $whContainer = $('#warehouse-checkboxes').empty();
        (options.warehouses || []).forEach(w => {
            let isChecked = checkedWarehouses.includes(w) ? 'checked' : '';
            $whContainer.append(`<label style="${cbStyle}" title="${w}"><input type="checkbox" class="filter-checkbox warehouse-cb" value="${w}" ${isChecked} style="margin-right: 5px;"> ${w}</label>`);
        });

        let $lenContainer = $('#length-checkboxes').empty();
        (options.lengths || []).forEach(l => {
            let isChecked = checkedLengths.includes(l) ? 'checked' : '';
            $lenContainer.append(`<label style="${cbStyle}" title="${l}"><input type="checkbox" class="filter-checkbox length-cb" value="${l}" ${isChecked} style="margin-right: 5px;"> ${l}</label>`);
        });

        let $hgtContainer = $('#height-checkboxes').empty();
        (options.heights || []).forEach(h => {
            let isChecked = checkedHeights.includes(h) ? 'checked' : '';
            $hgtContainer.append(`<label style="${cbStyle}" title="${h}"><input type="checkbox" class="filter-checkbox height-cb" value="${h}" ${isChecked} style="margin-right: 5px;"> ${h}</label>`);
        });

        let $thkContainer = $('#thickness-checkboxes').empty();
        (options.thicknesses || []).forEach(t => {
            let isChecked = checkedThicknesses.includes(t) ? 'checked' : '';
            $thkContainer.append(`<label style="${cbStyle}" title="${t}"><input type="checkbox" class="filter-checkbox thickness-cb" value="${t}" ${isChecked} style="margin-right: 5px;"> ${t}</label>`);
        });

        updateDropdownLabels();
    }

    function updateDropdownLabels() {
        let selectedGroups = $('.item-group-cb:checked').map(function() { return this.value; }).get();
        let selectedWarehouses = $('.warehouse-cb:checked').map(function() { return this.value; }).get();
        let selectedLengths = $('.length-cb:checked').map(function() { return this.value; }).get();
        let selectedHeights = $('.height-cb:checked').map(function() { return this.value; }).get();
        let selectedThicknesses = $('.thickness-cb:checked').map(function() { return this.value; }).get();

        $('#item-group-dropdown-btn .selected-text').text(selectedGroups.length === 0 ? 'All Item Groups' : `${selectedGroups.length} selected`);
        $('#warehouse-dropdown-btn .selected-text').text(selectedWarehouses.length === 0 ? 'All Warehouses' : `${selectedWarehouses.length} selected`);
        $('#length-dropdown-btn .selected-text').text(selectedLengths.length === 0 ? 'All Lengths' : `${selectedLengths.length} selected`);
        $('#height-dropdown-btn .selected-text').text(selectedHeights.length === 0 ? 'All Heights' : `${selectedHeights.length} selected`);
        $('#thickness-dropdown-btn .selected-text').text(selectedThicknesses.length === 0 ? 'All Thicknesses' : `${selectedThicknesses.length} selected`);
    }

    $(document).on('change', '.filter-checkbox', function() {
        updateDropdownLabels();

        let selectedGroups = $('.item-group-cb:checked').map(function() { return this.value; }).get();
        let selectedWarehouses = $('.warehouse-cb:checked').map(function() { return this.value; }).get();
        let selectedLengths = $('.length-cb:checked').map(function() { return this.value; }).get();
        let selectedHeights = $('.height-cb:checked').map(function() { return this.value; }).get();
        let selectedThicknesses = $('.thickness-cb:checked').map(function() { return this.value; }).get();

        updateDashboard({
            item_groups: selectedGroups,
            warehouses: selectedWarehouses,
            lengths: selectedLengths,
            heights: selectedHeights,
            thicknesses: selectedThicknesses
        });
    });

    $('#reset-filters').on('click', function() {
        $('.filter-checkbox').prop('checked', false);
        updateDropdownLabels();
        updateDashboard({});
    });

    function buildBarOption(titleText, categories, values, color, seriesLabelName, rotateAngle) {
        return {
            title: { text: titleText, left: 'center', textStyle: { fontSize: 12 } },
            tooltip: {
                trigger: 'axis',
                axisPointer: { type: 'shadow' },
                formatter: function(params) {
                    const p = Array.isArray(params) ? params[0] : params;
                    if (!p) return '';
                    return `${p.name}<br/>${seriesLabelName}: <b>${fmtInt(p.value)}</b>`;
                }
            },
            grid: { top: '18%', bottom: '28%', left: '10%', right: '5%' },
            xAxis: {
                type: 'category',
                data: categories,
                axisLabel: { interval: 0, rotate: rotateAngle || 25, fontSize: 10 }
            },
            yAxis: {
                type: 'value',
                name: seriesLabelName,
                minInterval: 1,
                axisLabel: { formatter: (val) => fmtInt(val) }
            },
            series: [{
                data: values,
                type: 'bar',
                itemStyle: { color: color },
                label: {
                    show: true,
                    position: 'top',
                    fontSize: 9,
                    formatter: function(params) {
                        return fmtInt(params.value);
                    }
                }
            }]
        };
    }

    function renderItemStockChart() {
        if (!itemStockChartInstance) {
            itemStockChartInstance = echarts.init(document.getElementById('item-stock-chart'));
            window.addEventListener('resize', () => itemStockChartInstance.resize());
        }

        let itemData = {};
        rawStockData.forEach(row => {
            let groupName = (row.item_group || '').trim().toUpperCase();
            if (groupName !== 'AAC BLOCKS') return;

            const itemName = row.item_name || row.item_code;
            itemData[itemName] = (itemData[itemName] || 0) + Math.round(flt(row.actual_qty));
        });

        itemStockChartInstance.setOption(
            buildBarOption(
                '',
                Object.keys(itemData),
                Object.values(itemData),
                '#ff5722',
                'Actual Qty',
                30
            ),
            true
        );
    }

    function renderSizeProductionChart(sizeData) {
        if (!sizeProductionChartInstance) {
            sizeProductionChartInstance = echarts.init(document.getElementById('size-production-chart'));
            window.addEventListener('resize', () => sizeProductionChartInstance.resize());
        }

        let categories = sizeData.map(d => d.size);
        let values = sizeData.map(d => d.total_produced);

        sizeProductionChartInstance.setOption(
            buildBarOption(
                '',
                categories,
                values,
                '#4caf50',
                'Produced Qty',
                25
            ),
            true
        );
    }

    function renderTrendProductionChart(trendData) {
        if (!trendProductionChartInstance) {
            trendProductionChartInstance = echarts.init(document.getElementById('trend-production-chart'));
            window.addEventListener('resize', () => trendProductionChartInstance.resize());
        }

        let categories = trendData.map(d => d.posting_date);
        let values = trendData.map(d => d.daily_produced);

        let option = {
            title: { text: '', left: 'center' },
            tooltip: {
                trigger: 'axis',
                formatter: function(params) {
                    const p = Array.isArray(params) ? params[0] : params;
                    if (!p) return '';
                    return `Date: ${p.name}<br/>Produced: <b>${fmtInt(p.value)}</b>`;
                }
            },
            grid: { top: '15%', bottom: '10%', left: '12%', right: '5%' },
            xAxis: {
                type: 'category',
                data: categories,
                axisLabel: { show: false }, // X-axis labels removed here
                axisTick: { show: false }
            },
            yAxis: {
                type: 'value',
                minInterval: 1,
                axisLabel: { formatter: (val) => fmtInt(val) }
            },
            series: [{
                data: values,
                type: 'line',
                smooth: true,
                itemStyle: { color: '#3f51b5' },
                lineStyle: { width: 3 },
                areaStyle: {
                    color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                        { offset: 0, color: 'rgba(63, 81, 181, 0.4)' },
                        { offset: 1, color: 'rgba(63, 81, 181, 0.05)' }
                    ])
                },
                label: {
                    show: true,
                    position: 'top',
                    fontSize: 9,
                    formatter: function(params) {
                        return fmtInt(params.value);
                    }
                }
            }]
        };

        trendProductionChartInstance.setOption(option, true);
    }
};