// Extends Sales Invoice List View cleanly without overwriting ERPNext's core indicators/actions
(function () {
    const existing = frappe.listview_settings["Sales Invoice"] || {};
    const origOnload = existing.onload;

    const PAGE_MODE_MAP = {
        "All Pages": "",
        "Page 1 Only": "1",
        "Page 2 Only": "2",
        "Page 3 Only": "3",
    };

    function extractDateFilters(listview) {
        const out = { from_date: "", to_date: "" };
        if (!listview || !listview.filter_area || !listview.filter_area.get) {
            return out;
        }
        const filters = listview.filter_area.get() || [];
        filters.forEach((f) => {
            if (!Array.isArray(f) || f.length < 4) return;
            const field = f[1];
            const op = String(f[2] || "").toLowerCase();
            const val = f[3];

            if (field === "posting_date") {
                if (op === "between" && Array.isArray(val) && val.length >= 2) {
                    out.from_date = val[0] || "";
                    out.to_date = val[1] || "";
                } else if (op === ">=" || op === ">") {
                    out.from_date = val || "";
                } else if (op === "<=" || op === "<") {
                    out.to_date = val || "";
                } else if (op === "=" && val) {
                    out.from_date = val;
                    out.to_date = val;
                } else if (op === "timespan" && val) {
                    const ts = String(val).toLowerCase();
                    const todayStr = frappe.datetime.get_today();
                    if (ts === "today") {
                        out.from_date = todayStr;
                        out.to_date = todayStr;
                    } else if (ts === "yesterday") {
                        out.from_date = frappe.datetime.add_days(todayStr, -1);
                        out.to_date = out.from_date;
                    } else if (ts === "last 7 days") {
                        out.from_date = frappe.datetime.add_days(todayStr, -6);
                        out.to_date = todayStr;
                    } else if (ts === "last 30 days") {
                        out.from_date = frappe.datetime.add_days(todayStr, -29);
                        out.to_date = todayStr;
                    } else if (ts === "this month") {
                        out.from_date = frappe.datetime.month_start();
                        out.to_date = todayStr;
                    }
                }
            }
        });
        return out;
    }

    async function parseFrappeError(resp) {
        const txt = await resp.text();
        let errMsg = __("Failed to generate invoice PDF.");
        try {
            const parsed = JSON.parse(txt);
            if (parsed._server_messages) {
                const msgs = JSON.parse(parsed._server_messages);
                if (Array.isArray(msgs) && msgs.length) {
                    const m = JSON.parse(msgs[0]);
                    errMsg = m.message || errMsg;
                }
            } else if (parsed.exception) {
                errMsg = parsed.exception.split("\n")[0];
            }
        } catch (e) {
            // ignore parse fallback
        }
        return errMsg;
    }

    function resolvePageFilterValue(values) {
        const mode = (values && values.page_mode) || "All Pages";
        if (mode === "Custom Pages") {
            return String((values && values.custom_pages) || "").trim();
        }
        return PAGE_MODE_MAP[mode] || "";
    }

    async function fetchAndTriggerSinglePdf(invoiceName, fallbackFilename, pageFilter, signal) {
        const formBody = new URLSearchParams();
        formBody.append("invoice_name", invoiceName);
        if (pageFilter) {
            formBody.append("page_filter", pageFilter);
        }

        const resp = await fetch("/api/method/llp_dashboard.llp_dashboard.sales_invoice_export.download_single_invoice_pdf", {
            method: "POST",
            credentials: "same-origin",
            signal,
            headers: {
                "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
                "X-Frappe-CSRF-Token": frappe.csrf_token || "",
            },
            body: formBody.toString(),
        });

        if (signal && signal.aborted) {
            throw new DOMException("Aborted", "AbortError");
        }

        const ctype = (resp.headers.get("content-type") || "").toLowerCase();
        if (!resp.ok || !ctype.includes("application/pdf")) {
            throw new Error(await parseFrappeError(resp));
        }

        const disp = resp.headers.get("content-disposition") || "";
        const m = disp.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i);
        const filename = m ? m[1].replace(/['"]/g, "") : fallbackFilename;
        const blob = await resp.blob();

        if (signal && signal.aborted) {
            throw new DOMException("Aborted", "AbortError");
        }

        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename || (invoiceName.replace(/[\\/]+/g, "-") + ".pdf");
        document.body.appendChild(link);
        link.click();
        setTimeout(() => {
            window.URL.revokeObjectURL(url);
            link.remove();
        }, 1500);
        return filename;
    }

    function createBatchDownloader(invoices, pageFilter, onState) {
        let running = false;
        let paused = false;
        let cancelled = false;
        let currentIndex = 0;
        let activeAbort = null;
        let pauseResolver = null;
        let sleepTimer = null;
        let sleepResolver = null;
        const downloaded = [];
        const failed = [];

        function emit(status) {
            if (!onState) return;
            const total = invoices.length;
            const inv = invoices[Math.min(currentIndex, Math.max(0, total - 1))] || {};
            onState({
                status,
                index: Math.min(currentIndex + 1, total),
                completed: downloaded.length,
                failedCount: failed.length,
                total,
                invoice: inv,
            });
        }

        function wakeSleep() {
            if (sleepTimer) {
                clearTimeout(sleepTimer);
                sleepTimer = null;
            }
            if (sleepResolver) {
                const res = sleepResolver;
                sleepResolver = null;
                res();
            }
        }

        function waitMs(ms) {
            return new Promise((resolve) => {
                sleepResolver = resolve;
                sleepTimer = setTimeout(() => {
                    sleepTimer = null;
                    if (sleepResolver === resolve) {
                        sleepResolver = null;
                    }
                    resolve();
                }, ms);
            });
        }

        function waitUntilResumedOrCancelled() {
            if (!paused || cancelled) {
                return Promise.resolve();
            }
            return new Promise((resolve) => {
                pauseResolver = resolve;
            });
        }

        function wakePause() {
            if (pauseResolver) {
                const res = pauseResolver;
                pauseResolver = null;
                res();
            }
        }

        async function start() {
            running = true;
            try {
                while (currentIndex < invoices.length) {
                    if (cancelled) break;
                    if (paused) {
                        emit("paused");
                        await waitUntilResumedOrCancelled();
                        if (cancelled) break;
                    }

                    const inv = invoices[currentIndex];
                    emit("downloading");
                    activeAbort = new AbortController();

                    try {
                        const fname = await fetchAndTriggerSinglePdf(
                            inv.name,
                            inv.filename,
                            pageFilter,
                            activeAbort.signal
                        );
                        downloaded.push(fname);
                        currentIndex++;
                    } catch (err) {
                        const isAbort = err && err.name === "AbortError";
                        if (cancelled && isAbort) {
                            break;
                        }
                        if (paused && isAbort) {
                            // Keep currentIndex unchanged so Resume retries this exact invoice
                            continue;
                        }
                        failed.push({
                            name: inv.name,
                            error: (err && err.message) || __("Download failed"),
                        });
                        currentIndex++;
                    } finally {
                        activeAbort = null;
                    }

                    if (!cancelled && !paused && currentIndex < invoices.length) {
                        await waitMs(300);
                    }
                }
            } finally {
                running = false;
                activeAbort = null;
                wakeSleep();
                wakePause();
            }

            if (cancelled) {
                emit("cancelled");
            } else {
                emit("done");
            }
            return { downloaded, failed, cancelled };
        }

        function pause() {
            if (!running || paused || cancelled) return;
            paused = true;
            emit("paused");
            wakeSleep();
            if (activeAbort) {
                activeAbort.abort();
            }
        }

        function resume() {
            if (!running || !paused || cancelled) return;
            paused = false;
            emit("downloading");
            wakePause();
        }

        function cancel() {
            if (!running || cancelled) return;
            cancelled = true;
            paused = false;
            emit("cancelled");
            wakeSleep();
            wakePause();
            if (activeAbort) {
                activeAbort.abort();
            }
        }

        return {
            start,
            pause,
            resume,
            cancel,
            isRunning: () => running,
            isPaused: () => paused,
            isCancelled: () => cancelled,
        };
    }

    function renderDownloadProgressHtml(state) {
        const total = Math.max(1, state.total || 1);
        const completed = state.completed || 0;
        const pct = Math.min(100, Math.round((completed / total) * 100));
        const invLabel = frappe.utils.escape_html((state.invoice && (state.invoice.filename || state.invoice.name)) || "");

        if (state.status === "paused") {
            return `
                <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:6px;padding:10px 12px;color:#92400e;font-size:12.5px;">
                    <div><strong><i class="fa fa-pause-circle mr-1"></i> ${__("Paused")}</strong> &bull; ${completed} of ${total} PDF(s) downloaded &bull; Next: <strong>${invLabel}</strong></div>
                    <div style="margin-top:7px;height:7px;background:#fef3c7;border-radius:4px;overflow:hidden;">
                        <div style="width:${pct}%;height:100%;background:#d97706;transition:width 0.2s ease;"></div>
                    </div>
                    <div class="mt-1" style="font-size:11px;color:#b45309;">${__("Click Resume to continue downloading remaining PDFs, or Cancel to stop.")}</div>
                </div>
            `;
        }

        if (state.status === "cancelled") {
            return `
                <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:6px;padding:10px 12px;color:#991b1b;font-size:12.5px;">
                    <div><strong><i class="fa fa-times-circle mr-1"></i> ${__("Download Cancelled")}</strong> &bull; ${completed} of ${total} PDF(s) downloaded before stopping.</div>
                    <div style="margin-top:7px;height:7px;background:#fee2e2;border-radius:4px;overflow:hidden;">
                        <div style="width:${pct}%;height:100%;background:#dc2626;transition:width 0.2s ease;"></div>
                    </div>
                </div>
            `;
        }

        const activePct = Math.max(6, pct);
        return `
            <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;padding:10px 12px;color:#0b2545;font-size:12.5px;">
                <div><strong>Downloading PDF ${state.index} of ${total}:</strong> ${invLabel} <span class="text-muted">(${completed} completed)</span></div>
                <div style="margin-top:7px;height:7px;background:#dbeafe;border-radius:4px;overflow:hidden;">
                    <div style="width:${activePct}%;height:100%;background:#002b5c;transition:width 0.2s ease;"></div>
                </div>
                <div class="mt-1 text-muted" style="font-size:11px;">${__("Use Pause to hold or Cancel to stop downloading. Allow multiple downloads if prompted.")}</div>
            </div>
        `;
    }

    function ensureDownloadControlButtons(dialog) {
        let $pauseBtn = dialog.standard_actions.find(".llp-dl-pause");
        let $cancelBtn = dialog.standard_actions.find(".llp-dl-cancel");
        const $primaryBtn = dialog.get_primary_btn();

        if (!$pauseBtn.length) {
            $pauseBtn = $('<button type="button" class="btn btn-secondary btn-sm llp-dl-pause hide" style="margin-right:6px;"></button>');
            $primaryBtn.before($pauseBtn);
        }
        if (!$cancelBtn.length) {
            $cancelBtn = $('<button type="button" class="btn btn-danger btn-sm llp-dl-cancel hide" style="margin-right:6px;"><i class="fa fa-times mr-1"></i> ' + __("Cancel") + "</button>");
            $primaryBtn.before($cancelBtn);
        }
        return { $pauseBtn, $cancelBtn, $primaryBtn };
    }

    function updateControlButtonAppearance($pauseBtn, $cancelBtn, $primaryBtn, state, primaryDefaultLabel) {
        if (state.status === "paused") {
            $pauseBtn
                .removeClass("hide btn-secondary")
                .addClass("btn-success")
                .prop("disabled", false)
                .html('<i class="fa fa-play mr-1"></i> ' + __("Resume"));
            $cancelBtn.removeClass("hide").prop("disabled", false);
            $primaryBtn
                .prop("disabled", true)
                .html(`<i class="fa fa-pause mr-1"></i> ${__("Paused")} (${state.completed}/${state.total})`);
        } else if (state.status === "downloading") {
            $pauseBtn
                .removeClass("hide btn-success")
                .addClass("btn-secondary")
                .prop("disabled", false)
                .html('<i class="fa fa-pause mr-1"></i> ' + __("Pause"));
            $cancelBtn.removeClass("hide").prop("disabled", false);
            $primaryBtn
                .prop("disabled", true)
                .html(`<i class="fa fa-spinner fa-spin mr-1"></i> ${state.index}/${state.total} PDFs...`);
        } else {
            $pauseBtn.addClass("hide").off("click");
            $cancelBtn.addClass("hide").off("click");
            $primaryBtn.prop("disabled", false).html(primaryDefaultLabel);
        }
    }

    function handleBatchDownloadResult(dialog, result, totalCount, closedByUser) {
        if (closedByUser) {
            return;
        }
        if (result.cancelled) {
            frappe.show_alert({
                message: __("Download cancelled ({0} of {1} PDF(s) downloaded).", [
                    result.downloaded.length,
                    totalCount,
                ]),
                indicator: "orange",
            });
        } else if (result.failed.length) {
            const failList = result.failed
                .map((f) => `${frappe.utils.escape_html(f.name)}: ${frappe.utils.escape_html(f.error)}`)
                .join("<br>");
            frappe.msgprint({
                title: __("Download Completed with Errors"),
                message: `${result.downloaded.length} downloaded, ${result.failed.length} failed:<br><br>${failList}`,
                indicator: "orange",
            });
        } else {
            frappe.show_alert({
                message: __("Downloaded {0} separate Sales Invoice PDF(s).", [result.downloaded.length]),
                indicator: "green",
            });
            dialog.hide();
        }
    }

    async function runControlledDownload({
        dialog,
        invoices,
        pageFilter,
        $wrap,
        primaryDefaultLabel,
        lockInputs,
        setActiveController,
    }) {
        const { $pauseBtn, $cancelBtn, $primaryBtn } = ensureDownloadControlButtons(dialog);
        let latestState = {
            status: "downloading",
            index: 1,
            completed: 0,
            total: invoices.length,
            invoice: invoices[0] || {},
        };

        const controller = createBatchDownloader(invoices, pageFilter, function (state) {
            latestState = state;
            if ($wrap && $wrap.length) {
                if (state.status !== "done") {
                    $wrap.html(renderDownloadProgressHtml(state));
                }
            }
            updateControlButtonAppearance($pauseBtn, $cancelBtn, $primaryBtn, state, primaryDefaultLabel);
        });

        setActiveController(controller);
        if (lockInputs) lockInputs(true);

        $pauseBtn.off("click").on("click", function () {
            if (controller.isPaused()) {
                controller.resume();
            } else {
                controller.pause();
            }
        });

        $cancelBtn.off("click").on("click", function () {
            $pauseBtn.prop("disabled", true);
            $cancelBtn.prop("disabled", true);
            controller.cancel();
        });

        updateControlButtonAppearance($pauseBtn, $cancelBtn, $primaryBtn, latestState, primaryDefaultLabel);

        const result = await controller.start();

        setActiveController(null);
        if (lockInputs) lockInputs(false);
        updateControlButtonAppearance($pauseBtn, $cancelBtn, $primaryBtn, { status: "done" }, primaryDefaultLabel);

        return result;
    }

    function openDownloadInvoicesDialog(listview) {
        const dateFilters = extractDateFilters(listview);
        const todayStr = frappe.datetime.get_today();
        const defaultFrom = dateFilters.from_date || frappe.datetime.month_start();
        const defaultTo = dateFilters.to_date || todayStr;
        let matchedInvoices = [];
        let activeController = null;
        let closedByUser = false;

        const d = new frappe.ui.Dialog({
            title: __("Download Sales Invoices (Separate PDFs)"),
            fields: [
                {
                    fieldtype: "Date",
                    fieldname: "from_date",
                    label: __("From Date"),
                    default: defaultFrom,
                    reqd: 1,
                },
                {
                    fieldtype: "Column Break",
                },
                {
                    fieldtype: "Date",
                    fieldname: "to_date",
                    label: __("To Date"),
                    default: defaultTo,
                    reqd: 1,
                },
                {
                    fieldtype: "Section Break",
                },
                {
                    fieldtype: "Select",
                    fieldname: "page_mode",
                    label: __("Page Filter"),
                    options: ["All Pages", "Page 1 Only", "Page 2 Only", "Page 3 Only", "Custom Pages"],
                    default: "All Pages",
                    description: __("Page 1: Original • Page 2: Duplicate • Page 3: Triplicate"),
                },
                {
                    fieldtype: "Column Break",
                },
                {
                    fieldtype: "Data",
                    fieldname: "custom_pages",
                    label: __("Custom Page(s)"),
                    depends_on: "eval:doc.page_mode=='Custom Pages'",
                    description: __("Example: 2 or 1-2 or 1,3"),
                },
                {
                    fieldtype: "Section Break",
                },
                {
                    fieldtype: "HTML",
                    fieldname: "summary_html",
                },
            ],
            primary_action_label: __("Download PDFs"),
            primary_action: async function (values) {
                if (activeController && activeController.isRunning()) {
                    return;
                }
                closedByUser = false;
                if (!values.from_date || !values.to_date) {
                    frappe.msgprint(__("Please select both From Date and To Date."));
                    return;
                }
                if (values.from_date > values.to_date) {
                    frappe.msgprint(__("From Date cannot be greater than To Date."));
                    return;
                }
                const pageFilter = resolvePageFilterValue(values);
                if (values.page_mode === "Custom Pages" && !pageFilter) {
                    frappe.msgprint(__("Please enter Custom Page(s), e.g. 2 or 1-2 or 1,3."));
                    return;
                }
                if (!matchedInvoices.length) {
                    frappe.msgprint(__("No non-draft Sales Invoices found for selected dates."));
                    return;
                }

                const $wrap = d.fields_dict.summary_html.$wrapper;
                const lockInputs = function (locked) {
                    const $controls = d.$body.find(".frappe-control").filter(function () {
                        return $(this).attr("data-fieldname") !== "summary_html";
                    });
                    $controls.css({
                        "pointer-events": locked ? "none" : "",
                        opacity: locked ? "0.6" : "",
                    });
                };

                const result = await runControlledDownload({
                    dialog: d,
                    invoices: matchedInvoices,
                    pageFilter,
                    $wrap,
                    primaryDefaultLabel: __("Download PDFs"),
                    lockInputs,
                    setActiveController: function (ctrl) {
                        activeController = ctrl;
                    },
                });

                handleBatchDownloadResult(d, result, matchedInvoices.length, closedByUser);
            },
        });

        d.onhide = function () {
            if (activeController && activeController.isRunning()) {
                closedByUser = true;
                activeController.cancel();
            }
        };

        function refreshPreview() {
            const v = d.get_values(true) || {};
            const $wrap = d.fields_dict.summary_html.$wrapper;
            if (!v.from_date || !v.to_date) {
                matchedInvoices = [];
                $wrap.html(`<div class="alert alert-warning mb-0">${__("Select From Date and To Date to check matching invoices.")}</div>`);
                d.get_primary_btn().prop("disabled", true);
                return;
            }
            if (v.from_date > v.to_date) {
                matchedInvoices = [];
                $wrap.html(`<div class="alert alert-danger mb-0">${__("From Date cannot be greater than To Date.")}</div>`);
                d.get_primary_btn().prop("disabled", true);
                return;
            }

            const pageFilter = resolvePageFilterValue(v);
            if (v.page_mode === "Custom Pages" && !pageFilter) {
                $wrap.html(`<div class="alert alert-warning mb-0">${__("Enter Custom Page(s) such as 2, 1-2, or 1,3.")}</div>`);
                d.get_primary_btn().prop("disabled", true);
                return;
            }

            $wrap.html(`<div class="text-muted small py-2"><i class="fa fa-spinner fa-spin mr-1"></i> ${__("Checking matching Sales Invoices...")}</div>`);

            frappe.call({
                method: "llp_dashboard.llp_dashboard.sales_invoice_export.get_invoice_pdf_count",
                args: {
                    from_date: v.from_date,
                    to_date: v.to_date,
                    page_filter: pageFilter,
                },
                callback: function (r) {
                    const res = r.message || {};
                    matchedInvoices = res.invoices || [];
                    const cnt = res.count || 0;
                    const pf = frappe.utils.escape_html(res.print_format || "All Invoices");
                    const pageLabel = pageFilter ? `Page(s): ${frappe.utils.escape_html(pageFilter)}` : "All Pages";

                    if (!cnt) {
                        $wrap.html(`
                            <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:6px;padding:10px 12px;color:#9a3412;font-size:12.5px;">
                                <strong>0 Invoices found</strong> for the selected date range (excluding Drafts).
                            </div>
                        `);
                        d.get_primary_btn().prop("disabled", true);
                    } else {
                        const rangeTxt = res.first_invoice === res.last_invoice
                            ? frappe.utils.escape_html(res.first_invoice)
                            : `${frappe.utils.escape_html(res.first_invoice)} &rarr; ${frappe.utils.escape_html(res.last_invoice)}`;
                        const totalAmt = res.total_amount || 0;
                        const totalTxt = typeof format_currency === "function"
                            ? format_currency(totalAmt)
                            : frappe.format(totalAmt, { fieldtype: "Currency" });
                        $wrap.html(`
                            <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;padding:10px 12px;color:#0b2545;font-size:12.5px;">
                                <div><strong>${cnt} Separate PDF${cnt === 1 ? "" : "s"}</strong> ready &bull; Total: <strong>${totalTxt}</strong></div>
                                <div class="mt-1" style="font-size:12px;">Invoices: <strong>${rangeTxt}</strong> &bull; Format: <strong>${pf}</strong> &bull; <strong>${pageLabel}</strong> &bull; Excludes Draft (0)</div>
                            </div>
                        `);
                        d.get_primary_btn().prop("disabled", false);
                    }
                },
                error: function () {
                    d.get_primary_btn().prop("disabled", true);
                },
            });
        }

        ["from_date", "to_date", "page_mode", "custom_pages"].forEach((fname) => {
            if (d.fields_dict[fname]) {
                d.fields_dict[fname].df.onchange = refreshPreview;
                d.fields_dict[fname].refresh();
            }
        });

        d.show();
        refreshPreview();
    }

    function openSelectedDownloadProgressDialog(listPayload) {
        let activeController = null;
        let closedByUser = false;

        async function startBatch() {
            if (activeController && activeController.isRunning()) {
                return;
            }
            closedByUser = false;
            const $wrap = pd.fields_dict.progress_html.$wrapper;
            const result = await runControlledDownload({
                dialog: pd,
                invoices: listPayload,
                pageFilter: "",
                $wrap,
                primaryDefaultLabel: __("Retry Download"),
                setActiveController: function (ctrl) {
                    activeController = ctrl;
                },
            });
            handleBatchDownloadResult(pd, result, listPayload.length, closedByUser);
        }

        const pd = new frappe.ui.Dialog({
            title: __("Downloading Sales Invoices ({0} PDFs)", [listPayload.length]),
            fields: [
                {
                    fieldtype: "HTML",
                    fieldname: "progress_html",
                },
            ],
            primary_action_label: __("Download PDFs"),
            primary_action: startBatch,
        });

        pd.onhide = function () {
            if (activeController && activeController.isRunning()) {
                closedByUser = true;
                activeController.cancel();
            }
        };

        pd.show();
        startBatch();
    }

    function addDownloadInvoicesButton(listview) {
        if (!listview || !listview.page) return;

        if (!listview._llp_download_btn_added) {
            listview._llp_download_btn_added = true;

            const $btn = listview.page.add_inner_button(__("Download Invoices"), function () {
                openDownloadInvoicesDialog(listview);
            });

            if ($btn && $btn.length) {
                $btn.removeClass("btn-default").addClass("btn-secondary")
                    .prepend('<i class="fa fa-file-pdf-o text-danger mr-1"></i> ');
            }

            listview.page.add_action_item(__("Download Separate PDFs (All Invoices)"), function () {
                const checked = listview.get_checked_items() || [];
                const nonDrafts = checked.filter((d) => Number(d.docstatus) !== 0);
                if (!nonDrafts.length) {
                    frappe.msgprint(__("Please select at least one Submitted/Non-Draft Sales Invoice."));
                    return;
                }
                const listPayload = nonDrafts.map((d) => ({
                    name: d.name,
                    filename: d.name.replace(/[\\/]+/g, "-") + ".pdf",
                }));
                openSelectedDownloadProgressDialog(listPayload);
            });
        }
    }

    frappe.listview_settings["Sales Invoice"] = Object.assign({}, existing, {
        onload: function (listview) {
            if (typeof origOnload === "function") {
                origOnload.call(this, listview);
            }
            addDownloadInvoicesButton(listview);
        },
    });
})();
