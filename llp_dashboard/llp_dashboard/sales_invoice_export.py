import io
import json
import re
from bs4 import BeautifulSoup
from pypdf import PdfReader, PdfWriter

import frappe
from frappe import _
from frappe.utils import cint, flt, getdate, today
from frappe.utils.pdf import get_pdf, scrub_urls

TARGET_PRINT_FORMAT = "All Invoices"
BATCH_SIZE = 15
PDF_OPTIONS = {
    "page-size": "A4",
    "margin-top": "5mm",
    "margin-bottom": "5mm",
    "margin-left": "5mm",
    "margin-right": "5mm",
    "zoom": "0.9",
    "load-error-handling": "ignore",
    "load-media-error-handling": "ignore",
}


def _resolve_print_format():
    """Return the active Sales Invoice 'All Invoices' Print Format name."""
    if frappe.db.exists("Print Format", TARGET_PRINT_FORMAT):
        return TARGET_PRINT_FORMAT
    if frappe.db.exists("Print Format", "All Invoice"):
        return "All Invoice"
    frappe.throw(_("Print Format '{0}' was not found.").format(TARGET_PRINT_FORMAT))


def _build_filters(from_date=None, to_date=None, names=None):
    # Strictly exclude Drafts (docstatus = 0); include Submitted (1) and Cancelled (2)
    filters = [["Sales Invoice", "docstatus", "!=", 0]]

    if names:
        if isinstance(names, str):
            names = json.loads(names)
        clean_names = [str(n).strip() for n in (names or []) if str(n).strip()]
        if clean_names:
            filters.append(["Sales Invoice", "name", "in", clean_names])

    if from_date and to_date:
        filters.append(["Sales Invoice", "posting_date", "between", [str(getdate(from_date)), str(getdate(to_date))]])
    elif from_date:
        filters.append(["Sales Invoice", "posting_date", ">=", str(getdate(from_date))])
    elif to_date:
        filters.append(["Sales Invoice", "posting_date", "<=", str(getdate(to_date))])

    return filters


def _fetch_matching_invoices(from_date=None, to_date=None, names=None):
    if not frappe.has_permission("Sales Invoice", "read"):
        frappe.throw(_("Not permitted to access Sales Invoices."), frappe.PermissionError)

    filters = _build_filters(from_date=from_date, to_date=to_date, names=names)
    return frappe.get_list(
        "Sales Invoice",
        filters=filters,
        fields=["name", "posting_date", "customer", "grand_total", "status", "docstatus"],
        order_by="posting_date asc, name asc",
        limit_page_length=0,
    )


WKHTML_PDF_FIX_STYLE = """<style id="llp-wkhtml-fix">
@media all {
    html, body, .print-format-gutter, .print-format {
        padding: 0 !important;
        margin: 0 !important;
        max-width: 100% !important;
        width: 100% !important;
        background: #ffffff !important;
    }
    .invoice-box {
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 auto !important;
        margin-left: 0 !important;
        transform: none !important;
        -webkit-transform: none !important;
        box-sizing: border-box !important;
    }
    .main-table {
        border-top: none !important;
        border-bottom: none !important;
    }
    .main-table td {
        border: 1px solid #000 !important;
    }
    .main-table tr:first-child td,
    .main-table td.party-cell {
        border-top: none !important;
    }
    .main-table td.party-cell,
    .main-table tr:last-child td {
        border-bottom: none !important;
    }
    .bottom-table {
        border-collapse: collapse !important;
    }
    table.bottom-table > tbody > tr > td,
    table.bottom-table > tr > td {
        border: 1px solid #000 !important;
        border-top: none !important;
        border-bottom: none !important;
    }
    table.bottom-table > tbody > tr > td.remarks-cell,
    table.bottom-table > tr > td.remarks-cell {
        border-top: none !important;
        border-right: 1px solid #000 !important;
        border-bottom: none !important;
        border-left: 1px solid #000 !important;
    }
    table.bottom-table > tbody > tr > td.signature-cell,
    table.bottom-table > tr > td.signature-cell {
        border-top: none !important;
        border-left: 1px solid #000 !important;
        border-right: 1px solid #000 !important;
        border-bottom: 1px solid #000 !important;
    }
    table.bottom-table > tbody > tr + tr > td,
    table.bottom-table > tr + tr > td {
        border-top: 1px solid #000 !important;
        border-left: 1px solid #000 !important;
        border-right: 1px solid #000 !important;
        border-bottom: none !important;
    }
    table.bottom-table table tr td,
    table.bottom-table table tr th,
    table.bottom-table table td,
    table.bottom-table table th {
        border: none !important;
        border-top: none !important;
        border-right: none !important;
        border-bottom: none !important;
        border-left: none !important;
    }
    .page-break {
        display: block !important;
        height: 0 !important;
        margin: 0 !important;
        padding: 0 !important;
        border: 0 !important;
        page-break-before: always !important;
        break-before: page !important;
    }
}
</style>"""


def _fix_invoice_table_borders(html):
    """Fix Print Format HTML structural bugs that cause broken borders in wkhtmltopdf."""
    if "main-table" not in html and "bottom-table" not in html and "hsn-table" not in html:
        return html

    soup = BeautifulSoup(html, "html.parser")

    for table in soup.select("table.main-table"):
        rows = [r for r in table.find_all("tr") if r.find_parent("table") == table]
        party_td = table.find("td", class_="party-cell")
        if party_td and rows:
            party_td["rowspan"] = str(len(rows))

    for table in soup.select("table.hsn-table"):
        thead = table.find("thead")
        if thead:
            head_rows = [r for r in thead.find_all("tr") if r.find_parent("table") == table]
            if len(head_rows) >= 2:
                for th in head_rows[0].find_all("th", recursive=False):
                    if not th.get("colspan") and not th.get("rowspan"):
                        th["rowspan"] = "2"

        tfoot = table.find("tfoot")
        if tfoot:
            for tr in list(tfoot.find_all("tr")):
                if tr.find_parent("table") != table:
                    continue
                if not tr.find(["td", "th"]):
                    tr.decompose()
                elif not tr.find(["td", "th"], recursive=False) and tr.find("tr", recursive=False):
                    tr.unwrap()

            tfoot_rows = [r for r in tfoot.find_all("tr") if r.find_parent("table") == table]
            if len(tfoot_rows) >= 2:
                total_cols = sum(
                    cint(c.get("colspan") or 1)
                    for c in tfoot_rows[0].find_all(["td", "th"], recursive=False)
                )
                words_cells = tfoot_rows[-1].find_all(["td", "th"], recursive=False)
                if total_cols > 1 and len(words_cells) == 2:
                    if cint(words_cells[1].get("colspan") or 1) >= total_cols:
                        words_cells[1]["colspan"] = str(total_cols - 1)

    for table in soup.select("table.bottom-table"):
        for td in table.select("td.remarks-cell, td.signature-cell"):
            if td.find_parent("table") != table:
                continue
            style = td.get("style") or ""
            if "remarks-cell" in (td.get("class") or []):
                td["style"] = (
                    re.sub(r"border-right\s*:\s*[^;]+;?", "", style, flags=re.IGNORECASE).strip()
                    + "; border-right: 1px solid #000 !important;"
                )
            elif "signature-cell" in (td.get("class") or []):
                cleaned = re.sub(
                    r"(?:position|border-left|border-bottom)\s*:\s*[^;]+;?",
                    "",
                    style,
                    flags=re.IGNORECASE,
                ).strip()
                td["style"] = cleaned + "; border-left: 1px solid #000 !important; border-bottom: 1px solid #000 !important;"

    return str(soup)


def _normalize_print_html(html):
    """Scrub asset URLs, fix local bench ports, and normalize print borders/layout for wkhtmltopdf."""
    html = scrub_urls(html)
    site = getattr(frappe.local, "site", None)
    port = cint(frappe.conf.get("webserver_port") or 8000)
    if site:
        html = html.replace(f"http://{site}:{port}/", f"http://127.0.0.1:{port}/")
        html = html.replace(f"https://{site}:{port}/", f"http://127.0.0.1:{port}/")
    html = _fix_invoice_table_borders(html)
    if "</head>" in html:
        html = html.replace("</head>", WKHTML_PDF_FIX_STYLE + "</head>", 1)
    else:
        html = WKHTML_PDF_FIX_STYLE + html
    return html


def _parse_page_filter(page_filter):
    """Parse '2', '1,3', '1-2' into a sorted list of unique 1-based page numbers, or None for all pages."""
    if page_filter is None:
        return None
    raw = str(page_filter).strip()
    if not raw or raw.lower() in ("all", "all pages"):
        return None

    pages = []
    seen = set()
    for part in raw.split(","):
        token = part.strip()
        if not token:
            continue
        if "-" in token:
            pieces = token.split("-", 1)
            if len(pieces) != 2 or not pieces[0].strip().isdigit() or not pieces[1].strip().isdigit():
                frappe.throw(_("Invalid page range '{0}'. Use format like '2' or '1-2' or '1,3'.").format(raw))
            start_p = int(pieces[0].strip())
            end_p = int(pieces[1].strip())
            if start_p < 1 or end_p < start_p:
                frappe.throw(_("Invalid page range '{0}'.").format(raw))
            for p in range(start_p, end_p + 1):
                if p not in seen:
                    seen.add(p)
                    pages.append(p)
        else:
            if not token.isdigit():
                frappe.throw(_("Invalid page number '{0}'. Use numbers like '2' or '1-2' or '1,3'.").format(raw))
            p = int(token)
            if p < 1:
                frappe.throw(_("Page numbers must be 1 or greater."))
            if p not in seen:
                seen.add(p)
                pages.append(p)

    return pages or None


def _slice_pdf_pages(pdf_bytes, selected_pages, invoice_name=None):
    """Filter rendered PDF bytes to the selected 1-based page numbers."""
    if not selected_pages:
        return pdf_bytes

    reader = PdfReader(io.BytesIO(pdf_bytes))
    total = len(reader.pages)
    valid_indices = [p - 1 for p in selected_pages if 1 <= p <= total]

    if not valid_indices:
        label = invoice_name or "Invoice"
        frappe.throw(
            _("Requested page(s) {0} do not exist in {1} (total pages: {2}).").format(
                ", ".join(str(p) for p in selected_pages),
                label,
                total,
            )
        )

    writer = PdfWriter()
    for idx in valid_indices:
        writer.add_page(reader.pages[idx])
    out = io.BytesIO()
    writer.write(out)
    return out.getvalue()


def _safe_pdf_filename(invoice_name, page_filter=None):
    safe_stem = re.sub(r'[\\/:*?"<>|]+', "-", str(invoice_name or "Sales_Invoice")).strip("-")
    pages = _parse_page_filter(page_filter)
    if pages:
        tag = "-".join(f"p{p}" for p in pages)
        return f"{safe_stem}_{tag}.pdf"
    return f"{safe_stem}.pdf"


def _render_single_invoice_pdf(invoice_name, print_format, page_filter=None):
    selected_pages = _parse_page_filter(page_filter)
    html = _normalize_print_html(
        frappe.get_print(
            "Sales Invoice",
            invoice_name,
            print_format=print_format,
            as_pdf=False,
            no_letterhead=0,
        )
    )
    pdf_bytes = get_pdf(html, options=dict(PDF_OPTIONS))
    return _slice_pdf_pages(pdf_bytes, selected_pages, invoice_name=invoice_name)


def _render_chunk_pdf(invoice_names, print_format):
    """Render a batch of invoices using one wkhtmltopdf invocation."""
    if len(invoice_names) == 1:
        return _render_single_invoice_pdf(invoice_names[0], print_format)

    first_html = _normalize_print_html(
        frappe.get_print(
            "Sales Invoice",
            invoice_names[0],
            print_format=print_format,
            as_pdf=False,
            no_letterhead=0,
        )
    )
    base_soup = BeautifulSoup(first_html, "html.parser")
    container = base_soup.find(class_="print-format-gutter") or base_soup.body

    for inv_name in invoice_names[1:]:
        next_html = _normalize_print_html(
            frappe.get_print(
                "Sales Invoice",
                inv_name,
                print_format=print_format,
                as_pdf=False,
                no_letterhead=0,
            )
        )
        next_soup = BeautifulSoup(next_html, "html.parser")
        pb = base_soup.new_tag("div", **{"class": "page-break"})
        container.append(pb)
        sec = next_soup.find(class_="print-format-gutter") or next_soup.body
        if sec:
            for child in list(sec.contents):
                container.append(child)

    return get_pdf(str(base_soup), options=dict(PDF_OPTIONS))


@frappe.whitelist()
def get_invoice_pdf_count(from_date=None, to_date=None, names=None, page_filter=None):
    # Validate syntax early if page_filter passed
    _parse_page_filter(page_filter)
    rows = _fetch_matching_invoices(from_date=from_date, to_date=to_date, names=names)
    total_amount = sum(flt(r.grand_total) for r in rows)
    return {
        "count": len(rows),
        "total_amount": flt(total_amount, 2),
        "print_format": _resolve_print_format(),
        "first_invoice": rows[0].name if rows else None,
        "last_invoice": rows[-1].name if rows else None,
        "invoices": [
            {
                "name": r.name,
                "posting_date": str(r.posting_date) if r.posting_date else "",
                "customer": r.customer,
                "grand_total": flt(r.grand_total, 2),
                "docstatus": cint(r.docstatus),
                "filename": _safe_pdf_filename(r.name, page_filter=page_filter),
            }
            for r in rows
        ],
    }


@frappe.whitelist()
def download_single_invoice_pdf(invoice_name, page_filter=None):
    """Render and download a single non-draft Sales Invoice PDF (optionally filtered to specific page numbers)."""
    if not invoice_name or not str(invoice_name).strip():
        frappe.throw(_("Invoice No. is required."))

    inv_name = str(invoice_name).strip()
    doc = frappe.get_doc("Sales Invoice", inv_name)
    if not doc.has_permission("read"):
        frappe.throw(_("Not permitted to access Sales Invoice {0}.").format(inv_name), frappe.PermissionError)
    if cint(doc.docstatus) == 0:
        frappe.throw(_("Draft Sales Invoice {0} cannot be downloaded (docstatus != 0 required).").format(inv_name))

    print_format = _resolve_print_format()
    pdf_bytes = _render_single_invoice_pdf(inv_name, print_format, page_filter=page_filter)

    frappe.response["filename"] = _safe_pdf_filename(inv_name, page_filter=page_filter)
    frappe.response["filecontent"] = pdf_bytes
    frappe.response["type"] = "download"


@frappe.whitelist()
def download_invoices_pdf(from_date=None, to_date=None, names=None, page_filter=None):
    """Compile matching non-draft Sales Invoices into a single PDF using Print Format 'All Invoices'."""
    if not (from_date or to_date or names):
        frappe.throw(_("Please specify From Date and To Date (or select invoices) to download PDF."))

    if from_date and to_date and getdate(from_date) > getdate(to_date):
        frappe.throw(_("From Date cannot be greater than To Date."))

    selected_pages = _parse_page_filter(page_filter)
    print_format = _resolve_print_format()
    rows = _fetch_matching_invoices(from_date=from_date, to_date=to_date, names=names)

    if not rows:
        frappe.throw(_("No non-draft Sales Invoices found for the selected From/To Date filters."))

    invoice_names = [r.name for r in rows]
    writer = PdfWriter()

    if selected_pages:
        for inv_name in invoice_names:
            sliced = _render_single_invoice_pdf(inv_name, print_format, page_filter=page_filter)
            writer.append_pages_from_reader(PdfReader(io.BytesIO(sliced)))
    else:
        for idx in range(0, len(invoice_names), BATCH_SIZE):
            chunk = invoice_names[idx : idx + BATCH_SIZE]
            chunk_pdf = _render_chunk_pdf(chunk, print_format)
            writer.append_pages_from_reader(PdfReader(io.BytesIO(chunk_pdf)))

    output = io.BytesIO()
    writer.write(output)

    from_lbl = str(getdate(from_date)) if from_date else "start"
    to_lbl = str(getdate(to_date)) if to_date else str(today())

    frappe.response["filename"] = f"Sales_Invoices_{from_lbl}_to_{to_lbl}.pdf"
    frappe.response["filecontent"] = output.getvalue()
    frappe.response["type"] = "download"
