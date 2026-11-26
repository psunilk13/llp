frappe.pages['bricks3'].on_page_load = function(wrapper) {
    var page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Brick Dashboard',
        single_column: true
    });
    
    let $container = $(page.body).append(`
        <div style="padding: 15px; background-color: var(--bg-color); min-height: 100vh;">
            
            <!-- Compact Filter Dropdowns Section -->
            <div class="row mb-3">
                <div class="col-md-4">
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

                <div class="col-md-4">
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

                <div class="col-md-4">
                    <div class="dropdown-filter-wrapper position-relative">
                        <label class="font-weight-bold text-muted mb-1" style="font-size: 11px; text-transform: uppercase;">Item</label>
                        <div id="item-dropdown-btn" class="form-control d-flex justify-content-between align-items-center" style="cursor: pointer; background: var(--control-bg); height: 35px; font-size: 13px;">
                            <span class="selected-text text-truncate">All Items</span>
                            <span class="caret"></span>
                        </div>
                        <div id="item-menu" class="card shadow border p-2 position-absolute w-100" style="display: none; z-index: 1050; max-height: 200px; overflow-y: auto; background: var(--card-bg);">
                            <div id="item-checkboxes">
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

            <!-- Single Drill-Down Chart Section -->
            <div class="row">
                <div class="col-md-12">
                    <div class="card p-3 shadow-sm border-0" style="background: var(--card-bg); border-radius: 8px;">
                        <div class="d-flex justify-content-between align-items-center mb-2 px-2">
                            <span id="chart-breadcrumb" class="font-weight-bold text-muted" style="font-size: 13px;">Level: Warehouses (Click a bar to drill down)</span>
                            <button id="chart-back-btn" class="btn btn-default btn-xs" style="display: none;"><i class="fa fa-arrow-left"></i> Back</button>
                        </div>
                        <div id="drilldown-chart" style="width: 100%; height: 420px;"></div>
                    </div>
                </div>
            </div>

        </div>
    `);

    let rawStockData = [];
    let currentLevel = 'warehouse'; // 'warehouse', 'item_group', 'item'
    let selectedWarehouse = null;
    let selectedItemGroup = null;
    let chartInstance = null;

    // Toggle dropdown visibility and close others when clicking outside
    $(document).on('click', function(e) {
        if (!$(e.target).closest('.dropdown-filter-wrapper').length) {
            $('.card.position-absolute').hide();
        }
    });

    $('#item-group-dropdown-btn').on('click', function(e) {
        e.stopPropagation();
        $('.card.position-absolute').not('#item-group-menu').hide();
        $('#item-group-menu').toggle();
    });

    $('#warehouse-dropdown-btn').on('click', function(e) {
        e.stopPropagation();
        $('.card.position-absolute').not('#warehouse-menu').hide();
        $('#warehouse-menu').toggle();
    });

    $('#item-dropdown-btn').on('click', function(e) {
        e.stopPropagation();
        $('.card.position-absolute').not('#item-menu').hide();
        $('#item-menu').toggle();
    });

    // Initial load: fetch options and initial stock data
    updateDashboard({});

    function updateDashboard(filters) {
        frappe.call({
            method: "llp_dashboard.llp_dashboard.page.bricks3.bricks3.get_brick_filter_options",
            args: filters,
            callback: function(r) {
                if (r.message) {
                    populateCheckboxes(r.message);
                }
            }
        });

        frappe.call({
            method: "llp_dashboard.llp_dashboard.page.bricks3.bricks3.get_brick_stock",
            args: filters,
            callback: function(r) {
                rawStockData = r.message || [];
                renderDrilldownChart();
            }
        });
    }

    function populateCheckboxes(options) {
        let checkedGroups = $('.item-group-cb:checked').map(function() { return this.value; }).get();
        let checkedWarehouses = $('.warehouse-cb:checked').map(function() { return this.value; }).get();
        let checkedItems = $('.item-cb:checked').map(function() { return this.value; }).get();

        let cbStyle = "display: block; margin-bottom: 4px; font-size: 12px; cursor: pointer; font-weight: normal;";

        let $groupContainer = $('#item-group-checkboxes').empty();
        options.item_groups.forEach(g => {
            let isChecked = checkedGroups.includes(g) ? 'checked' : '';
            $groupContainer.append(`
                <label style="${cbStyle}" title="${g}">
                    <input type="checkbox" class="filter-checkbox item-group-cb" value="${g}" ${isChecked} style="margin-right: 5px;"> ${g}
                </label>
            `);
        });

        let $whContainer = $('#warehouse-checkboxes').empty();
        options.warehouses.forEach(w => {
            let isChecked = checkedWarehouses.includes(w) ? 'checked' : '';
            $whContainer.append(`
                <label style="${cbStyle}" title="${w}">
                    <input type="checkbox" class="filter-checkbox warehouse-cb" value="${w}" ${isChecked} style="margin-right: 5px;"> ${w}
                </label>
            `);
        });

        let $itemContainer = $('#item-checkboxes').empty();
        options.items.forEach(i => {
            let isChecked = checkedItems.includes(i) ? 'checked' : '';
            $itemContainer.append(`
                <label style="${cbStyle}" title="${i}">
                    <input type="checkbox" class="filter-checkbox item-cb" value="${i}" ${isChecked} style="margin-right: 5px;"> ${i}
                </label>
            `);
        });

        updateDropdownLabels();
    }

    function updateDropdownLabels() {
        let selectedGroups = $('.item-group-cb:checked').map(function() { return this.value; }).get();
        let selectedWarehouses = $('.warehouse-cb:checked').map(function() { return this.value; }).get();
        let selectedItems = $('.item-cb:checked').map(function() { return this.value; }).get();

        $('#item-group-dropdown-btn .selected-text').text(
            selectedGroups.length === 0 ? 'All Item Groups' : `${selectedGroups.length} selected`
        );
        $('#warehouse-dropdown-btn .selected-text').text(
            selectedWarehouses.length === 0 ? 'All Warehouses' : `${selectedWarehouses.length} selected`
        );
        $('#item-dropdown-btn .selected-text').text(
            selectedItems.length === 0 ? 'All Items' : `${selectedItems.length} selected`
        );
    }

    $(document).on('change', '.filter-checkbox', function() {
        updateDropdownLabels();

        let selectedGroups = $('.item-group-cb:checked').map(function() { return this.value; }).get();
        let selectedWarehouses = $('.warehouse-cb:checked').map(function() { return this.value; }).get();
        let selectedItems = $('.item-cb:checked').map(function() { return this.value; }).get();

        currentLevel = 'warehouse';
        selectedWarehouse = null;
        selectedItemGroup = null;

        updateDashboard({
            item_groups: selectedGroups,
            warehouses: selectedWarehouses,
            items: selectedItems
        });
    });

    $('#reset-filters').on('click', function() {
        $('.filter-checkbox').prop('checked', false);
        updateDropdownLabels();
        currentLevel = 'warehouse';
        selectedWarehouse = null;
        selectedItemGroup = null;
        updateDashboard({});
    });

    // Chart initialization and drill-down rendering
    function getChartInstance() {
        if (!chartInstance) {
            let chartDom = document.getElementById('drilldown-chart');
            chartInstance = echarts.init(chartDom);
            window.addEventListener('resize', () => chartInstance.resize());

            // Handle click events for drill-down
            chartInstance.off('click');
            chartInstance.on('click', function(params) {
                if (currentLevel === 'warehouse') {
                    selectedWarehouse = params.name;
                    currentLevel = 'item_group';
                    renderDrilldownChart();
                } else if (currentLevel === 'item_group') {
                    selectedItemGroup = params.name;
                    currentLevel = 'item';
                    renderDrilldownChart();
                }
            });
        }
        return chartInstance;
    }

    function renderDrilldownChart() {
        let myChart = getChartInstance();
        let categories = [];
        let values = [];
        let titleText = '';
        let color = '#3f51b5';

        if (currentLevel === 'warehouse') {
            $('#chart-breadcrumb').text('Level: Warehouses (Click a warehouse to view item groups)');
            $('#chart-back-btn').hide();

            let whData = {};
            rawStockData.forEach(row => {
                whData[row.warehouse] = (whData[row.warehouse] || 0) + flt(row.actual_qty);
            });
            categories = Object.keys(whData);
            values = Object.values(whData);
            titleText = 'Stock Balance by Warehouse';
            color = '#3f51b5';

        } else if (currentLevel === 'item_group') {
            $('#chart-breadcrumb').text(`Warehouse: ${selectedWarehouse} > Item Groups (Click an item group to view items)`);
            $('#chart-back-btn').show();

            let groupData = {};
            rawStockData.forEach(row => {
                if (row.warehouse === selectedWarehouse) {
                    let g = row.item_group || 'Unassigned';
                    groupData[g] = (groupData[g] || 0) + flt(row.actual_qty);
                }
            });
            categories = Object.keys(groupData);
            values = Object.values(groupData);
            titleText = `Item Groups in ${selectedWarehouse}`;
            color = '#4caf50';

        } else if (currentLevel === 'item') {
            $('#chart-breadcrumb').text(`Warehouse: ${selectedWarehouse} > Group: ${selectedItemGroup} > Items`);
            $('#chart-back-btn').show();

            let itemData = {};
            rawStockData.forEach(row => {
                let g = row.item_group || 'Unassigned';
                if (row.warehouse === selectedWarehouse && g === selectedItemGroup) {
                    let itemName = row.item_name || row.item_code;
                    itemData[itemName] = (itemData[itemName] || 0) + flt(row.actual_qty);
                }
            });
            categories = Object.keys(itemData);
            values = Object.values(itemData);
            titleText = `Items in ${selectedItemGroup} (${selectedWarehouse})`;
            color = '#ff5722';
        }

        let option = {
            title: { text: titleText, left: 'center', textStyle: { fontSize: 14 } },
            tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
            grid: { top: '15%', bottom: '25%', left: '10%', right: '5%' },
            xAxis: { 
                type: 'category', 
                data: categories, 
                axisLabel: { interval: 0, rotate: 25, fontSize: 11 } 
            },
            yAxis: { type: 'value', name: 'Actual Qty' },
            series: [{ data: values, type: 'bar', itemStyle: { color: color } }]
        };

        myChart.setOption(option, true);
    }

    // Back button event handler
    $('#chart-back-btn').on('click', function() {
        if (currentLevel === 'item') {
            currentLevel = 'item_group';
            selectedItemGroup = null;
        } else if (currentLevel === 'item_group') {
            currentLevel = 'warehouse';
            selectedWarehouse = null;
        }
        renderDrilldownChart();
    });
};