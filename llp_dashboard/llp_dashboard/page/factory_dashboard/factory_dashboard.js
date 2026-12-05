// Factory Dashboard - Executive Wallboard Desk Page (/app/factory_dashboard)
// Delegates rendering to shared window.LLPFactoryDashboard so Workspace and Page stay 100% consistent.

frappe.pages['factory_dashboard'].on_page_load = function (wrapper) {
    // If inside an iframe, hide nested navbars/sidebars immediately
    if (window.self !== window.top) {
        $('html, body').addClass('in-iframe');
    }

    var page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Factory Dashboard',
        single_column: true
    });

    // Hide default Frappe page-head since Factory Dashboard has its own corporate header banner
    $(page.wrapper).find('.page-head').hide();

    var $body = $(page.body);
    $body.empty();

    frappe.require('/assets/llp_dashboard/css/factory_dashboard.css');

    function doMount() {
        if (window.LLPFactoryDashboard && window.LLPFactoryDashboard.mount) {
            window.LLPFactoryDashboard.mount($body);
        }
    }

    if (window.LLPFactoryDashboard && window.LLPFactoryDashboard.mount) {
        doMount();
    } else {
        frappe.require('/assets/llp_dashboard/js/factory_dashboard_app.js', doMount);
    }
};
