import json
from html import escape

import frappe
from frappe import _
from frappe.utils import flt, getdate, formatdate, now_datetime
from frappe.utils.xlsxutils import make_xlsx
from frappe.utils.pdf import get_pdf


COMPANY_NAME = "SREE AMARAVATHI INFRA INDUSTRIES LLP"

# Shared SQL expression for Reference Employee / Executive Name on Sales Invoice `si`
# joined with `tabEmployee emp ON emp.name = si.custom_executive_name`.
REF_EMP_SQL = """
    COALESCE(
        NULLIF(TRIM(si.custom_executive_name_others), ''),
        NULLIF(TRIM(emp.employee_name), ''),
        NULLIF(TRIM(si.custom_executive_name), ''),
        NULLIF(TRIM(si.custom_employee_name), ''),
        '-'
    )
"""

# Customer primary Reference Employee SQL (latest unpaid invoice -> customer shipping/billing address -> latest submitted invoice)
CUSTOMER_REF_EMP_SQL = """
    COALESCE(
        NULLIF(
            (SELECT COALESCE(
                NULLIF(TRIM(si2.custom_executive_name_others), ''),
                NULLIF(TRIM(e2.employee_name), ''),
                NULLIF(TRIM(si2.custom_executive_name), ''),
                NULLIF(TRIM(si2.custom_employee_name), '')
            )
            FROM `tabSales Invoice` si2
            LEFT JOIN `tabEmployee` e2 ON e2.name = si2.custom_executive_name
            WHERE si2.customer = c.name AND si2.docstatus = 1
            ORDER BY (si2.outstanding_amount > 0) DESC, si2.posting_date DESC, si2.creation DESC
            LIMIT 1),
            ''
        ),
        NULLIF(
            (SELECT COALESCE(
                NULLIF(TRIM(a.custom_executive_name_others), ''),
                NULLIF(TRIM(e3.employee_name), ''),
                NULLIF(TRIM(a.custom_executive_name), '')
            )
            FROM `tabAddress` a
            INNER JOIN `tabDynamic Link` dl
                ON dl.parent = a.name
                AND dl.parenttype = 'Address'
                AND dl.link_doctype = 'Customer'
            LEFT JOIN `tabEmployee` e3 ON e3.name = a.custom_executive_name
            WHERE dl.link_name = c.name
              AND (
                  COALESCE(TRIM(a.custom_executive_name), '') != ''
                  OR COALESCE(TRIM(a.custom_executive_name_others), '') != ''
              )
            ORDER BY a.is_shipping_address DESC, a.modified DESC
            LIMIT 1),
            ''
        ),
        '-'
    )
"""


def _check_ledger_permissions():
    if not (frappe.has_permission("Sales Invoice", "read") or frappe.has_permission("Customer", "read")):
        frappe.throw(_("Not permitted to access Customer Ledger reports."), frappe.PermissionError)


def format_inr(value, include_symbol=False):
    """Format number using Indian comma grouping (e.g. 68,00,129.00)."""
    num = flt(value, 2)
    negative = num < 0
    num = abs(num)
    int_part, dec_part = f"{num:.2f}".split(".")
    if len(int_part) > 3:
        last_three = int_part[-3:]
        rest = int_part[:-3]
        groups = []
        while len(rest) > 2:
            groups.insert(0, rest[-2:])
            rest = rest[:-2]
        if rest:
            groups.insert(0, rest)
        formatted_int = ",".join(groups) + "," + last_three
    else:
        formatted_int = int_part
    prefix = "-" if negative else ""
    symbol = "₹ " if include_symbol else ""
    return f"{prefix}{symbol}{formatted_int}.{dec_part}"


def _build_invoice_where(from_date=None, to_date=None, invoice_no=None, customer_name=None, ref_employee=None):
    conditions = ["si.docstatus = 1", "si.outstanding_amount > 0"]
    params = {}

    if from_date:
        conditions.append("si.posting_date >= %(from_date)s")
        params["from_date"] = str(getdate(from_date))

    if to_date:
        conditions.append("si.posting_date <= %(to_date)s")
        params["to_date"] = str(getdate(to_date))

    if invoice_no and str(invoice_no).strip():
        conditions.append("si.name LIKE %(invoice_no)s")
        params["invoice_no"] = f"%{str(invoice_no).strip()}%"

    if customer_name and str(customer_name).strip():
        conditions.append("(si.customer LIKE %(customer_name)s OR si.customer_name LIKE %(customer_name)s)")
        params["customer_name"] = f"%{str(customer_name).strip()}%"

    if ref_employee and str(ref_employee).strip() and str(ref_employee).strip().lower() != "all":
        conditions.append(f"{REF_EMP_SQL} = %(ref_employee)s")
        params["ref_employee"] = str(ref_employee).strip()

    return " AND ".join(conditions), params


def _query_invoice_ledger(from_date=None, to_date=None, invoice_no=None, customer_name=None, ref_employee=None):
    where_sql, params = _build_invoice_where(
        from_date=from_date,
        to_date=to_date,
        invoice_no=invoice_no,
        customer_name=customer_name,
        ref_employee=ref_employee,
    )

    rows = frappe.db.sql(
        f"""
        SELECT
            si.name AS invoice_no,
            si.posting_date AS posting_date,
            si.due_date AS due_date,
            si.customer AS customer,
            COALESCE(NULLIF(TRIM(si.customer_name), ''), si.customer) AS customer_name,
            si.outstanding_amount AS due_amount,
            DATEDIFF(CURDATE(), COALESCE(si.due_date, si.posting_date)) AS due_days_raw,
            CASE
                WHEN si.status = 'Overdue' OR COALESCE(si.due_date, si.posting_date) < CURDATE() THEN 1
                ELSE 0
            END AS is_overdue,
            {REF_EMP_SQL} AS ref_employee
        FROM `tabSales Invoice` si
        LEFT JOIN `tabEmployee` emp ON emp.name = si.custom_executive_name
        WHERE {where_sql}
        ORDER BY si.posting_date DESC, si.name DESC
        """,
        params,
        as_dict=True,
    )

    formatted_rows = []
    total_due = 0.0
    overdue_count = 0
    unique_customers = set()

    for r in rows:
        due_amt = flt(r.due_amount, 2)
        total_due += due_amt
        if r.is_overdue:
            overdue_count += 1
        unique_customers.add(r.customer)
        due_days_raw = int(r.due_days_raw or 0)
        formatted_rows.append(
            {
                "invoice_no": r.invoice_no,
                "posting_date": str(r.posting_date) if r.posting_date else "",
                "posting_date_display": formatdate(r.posting_date, "dd-MM-yyyy") if r.posting_date else "-",
                "due_date": str(r.due_date) if r.due_date else "",
                "due_date_display": formatdate(r.due_date, "dd-MM-yyyy") if r.due_date else "-",
                "customer": r.customer,
                "customer_name": r.customer_name,
                "due_amount": due_amt,
                "due_days": max(due_days_raw, 0),
                "due_days_raw": due_days_raw,
                "is_overdue": bool(r.is_overdue),
                "ref_employee": r.ref_employee or "-",
            }
        )

    emp_options = frappe.db.sql(
        f"""
        SELECT DISTINCT {REF_EMP_SQL} AS ref_employee
        FROM `tabSales Invoice` si
        LEFT JOIN `tabEmployee` emp ON emp.name = si.custom_executive_name
        WHERE si.docstatus = 1 AND si.outstanding_amount > 0
        ORDER BY ref_employee ASC
        """,
        as_dict=True,
    )

    cust_options = frappe.db.sql(
        """
        SELECT DISTINCT COALESCE(NULLIF(TRIM(si.customer_name), ''), si.customer) AS customer_name
        FROM `tabSales Invoice` si
        WHERE si.docstatus = 1 AND si.outstanding_amount > 0
        ORDER BY customer_name ASC
        """,
        as_dict=True,
    )

    return {
        "kpis": {
            "total_due": flt(total_due, 2),
            "overdue_invoices": overdue_count,
            "customers_outstanding": len(unique_customers),
            "total_invoices": len(formatted_rows),
        },
        "rows": formatted_rows,
        "filter_options": {
            "employees": [e.ref_employee for e in emp_options if e.ref_employee and e.ref_employee != "-"],
            "customers": [c.customer_name for c in cust_options if c.customer_name],
        },
    }


def _query_customer_ledger(customer_name=None, ref_employee=None):
    params = {}
    having_clauses = []
    outer_where = ["c.disabled = 0"]

    if customer_name and str(customer_name).strip():
        outer_where.append("(c.name LIKE %(customer_name)s OR c.customer_name LIKE %(customer_name)s)")
        params["customer_name"] = f"%{str(customer_name).strip()}%"

    if ref_employee and str(ref_employee).strip() and str(ref_employee).strip().lower() != "all":
        having_clauses.append("ref_employee = %(ref_employee)s")
        params["ref_employee"] = str(ref_employee).strip()

    where_sql = " AND ".join(outer_where)
    having_sql = ("HAVING " + " AND ".join(having_clauses)) if having_clauses else ""

    all_matching = frappe.db.sql(
        f"""
        SELECT
            c.name AS customer,
            COALESCE(NULLIF(TRIM(c.customer_name), ''), c.name) AS customer_name,
            COALESCE(
                SUM(CASE WHEN si.docstatus = 1 AND si.outstanding_amount > 0 THEN si.outstanding_amount ELSE 0 END),
                0
            ) AS due_amount,
            COUNT(CASE WHEN si.docstatus = 1 AND si.outstanding_amount > 0 THEN 1 END) AS invoice_count,
            {CUSTOMER_REF_EMP_SQL} AS ref_employee
        FROM `tabCustomer` c
        LEFT JOIN `tabSales Invoice` si ON si.customer = c.name
        WHERE {where_sql}
        GROUP BY c.name
        {having_sql}
        ORDER BY customer_name ASC
        """,
        params,
        as_dict=True,
    )

    due_rows = []
    total_due = 0.0
    total_customers = len(all_matching)
    customers_with_due = 0

    for row in all_matching:
        due_amt = flt(row.due_amount, 2)
        if due_amt > 0:
            customers_with_due += 1
            total_due += due_amt
            due_rows.append(
                {
                    "s_no": len(due_rows) + 1,
                    "customer": row.customer,
                    "customer_name": row.customer_name,
                    "due_amount": due_amt,
                    "invoice_count": int(row.invoice_count or 0),
                    "ref_employee": row.ref_employee or "-",
                }
            )

    # Dropdown options from all active customers with unresolved or resolved executives
    all_customer_emps = frappe.db.sql(
        f"""
        SELECT DISTINCT {CUSTOMER_REF_EMP_SQL} AS ref_employee
        FROM `tabCustomer` c
        WHERE c.disabled = 0
        ORDER BY ref_employee ASC
        """,
        as_dict=True,
    )
    all_customer_names = frappe.db.sql(
        """
        SELECT COALESCE(NULLIF(TRIM(c.customer_name), ''), c.name) AS customer_name
        FROM `tabCustomer` c
        WHERE c.disabled = 0
        ORDER BY customer_name ASC
        """,
        as_dict=True,
    )

    return {
        "kpis": {
            "total_due_amount": flt(total_due, 2),
            "total_customers": total_customers,
            "customers_with_due": customers_with_due,
        },
        "rows": due_rows,
        "filter_options": {
            "employees": [e.ref_employee for e in all_customer_emps if e.ref_employee and e.ref_employee != "-"],
            "customers": [c.customer_name for c in all_customer_names if c.customer_name],
        },
    }


@frappe.whitelist()
def get_customer_invoice_ledger(from_date=None, to_date=None, invoice_no=None, customer_name=None, ref_employee=None):
    _check_ledger_permissions()
    return _query_invoice_ledger(
        from_date=from_date,
        to_date=to_date,
        invoice_no=invoice_no,
        customer_name=customer_name,
        ref_employee=ref_employee,
    )


@frappe.whitelist()
def get_customer_based_ledger(customer_name=None, ref_employee=None):
    _check_ledger_permissions()
    return _query_customer_ledger(customer_name=customer_name, ref_employee=ref_employee)


def _get_export_payload(report_type, filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters) if filters else {}
    filters = filters or {}

    if report_type == "customer_invoice_ledger":
        data = _query_invoice_ledger(
            from_date=filters.get("from_date"),
            to_date=filters.get("to_date"),
            invoice_no=filters.get("invoice_no"),
            customer_name=filters.get("customer_name"),
            ref_employee=filters.get("ref_employee"),
        )
        title = "Customer Invoice Based Ledger"
        sheet_name = "Invoice Ledger"
        headers = ["Date", "Invoice No.", "Customer Name", "Due Amount (INR)", "Due Days", "Ref. Employee"]
        table_rows = [
            [
                r["posting_date_display"],
                r["invoice_no"],
                r["customer_name"],
                flt(r["due_amount"], 2),
                r["due_days"],
                r["ref_employee"],
            ]
            for r in data["rows"]
        ]
        total_row = ["", "", "Total", flt(data["kpis"]["total_due"], 2), "", ""]
        kpi_summary = [
            ("Total Due", format_inr(data["kpis"]["total_due"], include_symbol=True)),
            ("Overdue Invoices", str(data["kpis"]["overdue_invoices"])),
            ("Customers Outstanding", str(data["kpis"]["customers_outstanding"])),
        ]
        return title, sheet_name, headers, table_rows, total_row, kpi_summary, data

    if report_type == "customer_based_ledger":
        data = _query_customer_ledger(
            customer_name=filters.get("customer_name"),
            ref_employee=filters.get("ref_employee"),
        )
        title = "Customer Based Ledger"
        sheet_name = "Customer Ledger"
        headers = ["S.No.", "Customer Name", "Due Amount (INR)", "Reference Employee"]
        table_rows = [
            [
                r["s_no"],
                r["customer_name"],
                flt(r["due_amount"], 2),
                r["ref_employee"],
            ]
            for r in data["rows"]
        ]
        total_row = ["", "Total", flt(data["kpis"]["total_due_amount"], 2), ""]
        kpi_summary = [
            ("Total Due Amount", format_inr(data["kpis"]["total_due_amount"], include_symbol=True)),
            ("Total Customers", str(data["kpis"]["total_customers"])),
            ("Customers with Due", str(data["kpis"]["customers_with_due"])),
        ]
        return title, sheet_name, headers, table_rows, total_row, kpi_summary, data

    frappe.throw(_("Invalid report type: {0}").format(report_type))


@frappe.whitelist()
def export_ledger_excel(report_type="customer_invoice_ledger", filters=None):
    _check_ledger_permissions()
    title, sheet_name, headers, table_rows, total_row, kpi_summary, _raw = _get_export_payload(report_type, filters)

    sheet_data = [
        [COMPANY_NAME],
        [title, f"Generated: {now_datetime().strftime('%d-%m-%Y %H:%M')}"],
        [],
        headers,
        *table_rows,
        total_row,
    ]
    xlsx_file = make_xlsx(sheet_data, sheet_name)
    stamp = now_datetime().strftime("%Y%m%d_%H%M%S")
    frappe.response["filename"] = f"{report_type}_{stamp}.xlsx"
    frappe.response["filecontent"] = xlsx_file.getvalue()
    frappe.response["type"] = "download"


@frappe.whitelist()
def export_ledger_pdf(report_type="customer_invoice_ledger", filters=None):
    _check_ledger_permissions()
    title, _sheet_name, headers, _table_rows, _total_row, kpi_summary, data = _get_export_payload(report_type, filters)

    kpi_cards_html = "".join(
        f"""
        <td style="width:33.33%; padding:6px;">
            <div style="border:1px solid #d5e2f2; background:#f4f8ff; border-radius:6px; padding:10px 12px;">
                <div style="font-size:10px; font-weight:700; color:#475569; text-transform:uppercase;">{escape(label)}</div>
                <div style="font-size:16px; font-weight:800; color:#0b2545; margin-top:4px;">{escape(val)}</div>
            </div>
        </td>
        """
        for label, val in kpi_summary
    )

    if report_type == "customer_invoice_ledger":
        col_headers = ["Date", "Invoice No.", "Customer Name", "Due Amount", "Due Days", "Ref. Employee"]
        rows_html = "".join(
            f"""
            <tr style="background:{'#f8fbff' if idx % 2 else '#ffffff'};">
                <td>{escape(r['posting_date_display'])}</td>
                <td style="font-weight:600; color:#0b2545;">{escape(r['invoice_no'])}</td>
                <td>{escape(r['customer_name'])}</td>
                <td style="text-align:right; font-weight:600;">{escape(format_inr(r['due_amount'], include_symbol=True))}</td>
                <td style="text-align:center;">{r['due_days']} Days</td>
                <td>{escape(r['ref_employee'])}</td>
            </tr>
            """
            for idx, r in enumerate(data["rows"])
        )
        total_html = f"""
            <tr style="background:#d9e8fb; font-weight:800; color:#002b5c;">
                <td colspan="3" style="text-align:right; padding:8px;">Total</td>
                <td style="text-align:right; padding:8px;">{escape(format_inr(data['kpis']['total_due'], include_symbol=True))}</td>
                <td colspan="2"></td>
            </tr>
        """
    else:
        col_headers = ["S.No.", "Customer Name", "Due Amount (₹)", "Reference Employee"]
        rows_html = "".join(
            f"""
            <tr style="background:{'#f8fbff' if idx % 2 else '#ffffff'};">
                <td style="text-align:center; width:55px;">{r['s_no']}</td>
                <td>{escape(r['customer_name'])}</td>
                <td style="text-align:right; font-weight:600;">{escape(format_inr(r['due_amount'], include_symbol=False))}</td>
                <td>{escape(r['ref_employee'])}</td>
            </tr>
            """
            for idx, r in enumerate(data["rows"])
        )
        total_html = f"""
            <tr style="background:#d9e8fb; font-weight:800; color:#002b5c;">
                <td colspan="2" style="text-align:right; padding:8px;">Total</td>
                <td style="text-align:right; padding:8px;">{escape(format_inr(data['kpis']['total_due_amount'], include_symbol=True))}</td>
                <td></td>
            </tr>
        """

    if not rows_html:
        rows_html = f'<tr><td colspan="{len(col_headers)}" style="text-align:center; padding:18px; color:#64748b;">No records found for selected filters.</td></tr>'

    th_html = "".join(
        f'<th style="background:#002b5c; color:#ffffff; padding:8px 10px; font-size:11px; text-align:{"right" if "Amount" in h else ("center" if h in ("S.No.", "Due Days", "Date") else "left")};">{escape(h)}</th>'
        for h in col_headers
    )

    html = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <style>
            body {{ font-family: Arial, Helvetica, sans-serif; color: #1e293b; font-size: 11px; margin: 0; padding: 14px; }}
            table {{ width: 100%; border-collapse: collapse; }}
            .ledger-table td {{ border: 1px solid #dce6f2; padding: 7px 9px; font-size: 10.5px; }}
            .ledger-table th {{ border: 1px solid #002b5c; }}
        </style>
    </head>
    <body>
        <div style="border-bottom:2px solid #002b5c; padding-bottom:8px; margin-bottom:10px;">
            <div style="font-size:15px; font-weight:800; color:#002b5c;">{escape(COMPANY_NAME)}</div>
            <div style="font-size:12px; font-weight:700; color:#334155; margin-top:2px;">{escape(title)} &nbsp;|&nbsp; Generated: {now_datetime().strftime('%d-%m-%Y %H:%M')}</div>
        </div>
        <table style="margin-bottom:10px;"><tr>{kpi_cards_html}</tr></table>
        <table class="ledger-table">
            <thead><tr>{th_html}</tr></thead>
            <tbody>{rows_html}{total_html}</tbody>
        </table>
    </body>
    </html>
    """

    pdf_bytes = get_pdf(html, options={"orientation": "Portrait", "page-size": "A4"})
    stamp = now_datetime().strftime("%Y%m%d_%H%M%S")
    frappe.response["filename"] = f"{report_type}_{stamp}.pdf"
    frappe.response["filecontent"] = pdf_bytes
    frappe.response["type"] = "download"
