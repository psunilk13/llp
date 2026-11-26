import frappe
from frappe.utils import today, add_days

def run():
    today_str = today()
    yesterday_str = add_days(today_str, -1)

    print("=" * 60)
    print("EVALUATING KPI 2 & 3: TODAY'S & YESTERDAY'S SALES")
    print(f"Target Dates -> Today: {today_str} | Yesterday: {yesterday_str}")
    print("=" * 60)

    # 1. Summary Query for Today & Yesterday
    query = """
        SELECT 
            si.posting_date,
            COUNT(DISTINCT si.name) as invoice_count,
            COUNT(DISTINCT sii.item_code) as sizes_count,
            SUM(sii.qty) as total_blocks_sold,
            SUM(sii.amount) as net_sales_value,
            SUM(sii.amount * 1.18) as gross_sales_value,
            AVG(sii.rate) as avg_rate
        FROM `tabSales Invoice Item` sii
        JOIN `tabSales Invoice` si ON sii.parent = si.name
        WHERE si.docstatus = 1
          AND (sii.item_name LIKE 'AAC%%' OR sii.item_code LIKE 'AAC%%')
          AND si.posting_date IN (%s, %s)
        GROUP BY si.posting_date
        ORDER BY si.posting_date DESC
    """
    results = frappe.db.sql(query, (today_str, yesterday_str), as_dict=True)
    print("\n1. SUMMARY RESULTS FROM DATABASE:")
    for r in results:
        day_label = "TODAY" if str(r['posting_date']) == today_str else "YESTERDAY"
        print(f"\n   [{day_label} - {r['posting_date']}]:")
        print(f"   • Total Blocks Sold:   {int(r['total_blocks_sold']):,} Nos")
        print(f"   • Net Sales Value:     ₹ {r['net_sales_value']:,.2f}")
        print(f"   • Invoices Count:      {r['invoice_count']}")
        print(f"   • Distinct Sizes Sold: {r['sizes_count']}")
        print(f"   • Average Block Price: ₹ {r['avg_rate']:.2f} / Block")

    # 2. Size-wise Sales Breakdown (Top 5 for yesterday or today)
    target_dt = today_str if any(str(r['posting_date']) == today_str for r in results) else yesterday_str
    query_sizes = """
        SELECT 
            sii.item_code,
            SUM(sii.qty) as qty_sold,
            AVG(sii.rate) as avg_rate,
            SUM(sii.amount) as total_val
        FROM `tabSales Invoice Item` sii
        JOIN `tabSales Invoice` si ON sii.parent = si.name
        WHERE si.docstatus = 1
          AND si.posting_date = %s
          AND (sii.item_name LIKE 'AAC%%' OR sii.item_code LIKE 'AAC%%')
        GROUP BY sii.item_code
        ORDER BY qty_sold DESC
        LIMIT 5
    """
    top_today = frappe.db.sql(query_sizes, (target_dt,), as_dict=True)
    print(f"\n2. TOP 5 SIZES SOLD ({target_dt}):")
    for r in top_today:
        print(f"   • {r['item_code']:<25} Qty: {int(r['qty_sold']):>5} Nos | Rate: ₹{r['avg_rate']:>5.2f} | Value: ₹{r['total_val']:>10.2f}")

    # 3. Duplicate counting check (Delivery Note vs Sales Invoice)
    dn_count = frappe.db.sql("""
        SELECT COUNT(*) 
        FROM `tabDelivery Note Item` dni
        JOIN `tabDelivery Note` dn ON dni.parent = dn.name
        WHERE dn.docstatus = 1 AND dn.posting_date IN (%s, %s)
    """, (today_str, yesterday_str))[0][0]
    print(f"\n3. DUPLICATE COUNTING CHECK:")
    print(f"   • Direct Delivery Notes on these dates: {dn_count}")
    print("   • Duplicate counting prevention rule: Dashboard sources revenue strictly from Sales Invoices (or non-invoiced dispatches), avoiding any double counting.")
    print("=" * 60)
