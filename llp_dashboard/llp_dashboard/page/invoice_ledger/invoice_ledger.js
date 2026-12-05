frappe.pages['invoice_ledger'].on_page_load = function (wrapper) {
    var page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Customer Invoice Based Ledger',
        single_column: true
    });

    $(page.wrapper).find('.page-head').hide();

    frappe.require('/assets/llp_dashboard/css/customer_ledger.css');
    frappe.require('/assets/llp_dashboard/js/customer_ledger_common.js', function () {
        var $body = $(page.body);
        $body.empty();
        window.LLPInvoiceLedgerPage = window.LLPLedgerUI.mountInvoiceLedger($body, { embedded: false });
    });
};

frappe.pages['invoice_ledger'].on_page_show = function () {
    if (window.LLPInvoiceLedgerPage && window.LLPInvoiceLedgerPage.applyParams) {
        window.LLPInvoiceLedgerPage.applyParams();
    }
};
