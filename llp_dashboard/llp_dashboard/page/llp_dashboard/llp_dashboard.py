import re
import json
import frappe
from frappe.utils import today, add_days, getdate, flt, cint

COMPANY = "Sree Amaravathi Infra Industries LLP"
WAREHOUSE = "AAC Warehouse - SAIIL"

# 84 Standard AAC Block Combinations: 4 Lengths * 3 Heights * 7 Thicknesses
LENGTHS = [600, 500, 400, 300]
HEIGHTS = [200, 250, 300]
THICKNESSES = [100, 125, 150, 200, 225, 250, 300]

RAW_MATERIAL_SPECS = [
    {"name": "Cement", "pattern": "CEMENT", "unit": "MT", "reorder_level": 15.0},
    {"name": "Fly Ash", "pattern": "FLY ASH", "unit": "MT", "reorder_level": 40.0},
    {"name": "Lime", "pattern": "LIME", "unit": "MT", "reorder_level": 10.0},
    {"name": "Aluminium Powder", "pattern": "ALUMINIUM", "unit": "KG", "reorder_level": 150.0},
    {"name": "Sodium Dichromate", "pattern": "Sodium Dichromate", "unit": "KG", "reorder_level": 100.0},
    {"name": "Soluble Oil", "pattern": "Soluble oil", "unit": "Litre", "reorder_level": 200.0},
    {"name": "Gypsum", "pattern": "GYPSUM", "unit": "MT", "reorder_level": 8.0},
    {"name": "Waste Oil", "pattern": "WASTE OIL", "unit": "Litre", "reorder_level": 150.0},
    {"name": "Firewood", "pattern": "FIREWOOD", "unit": "MT", "reorder_level": 5.0},
    {"name": "Diesel", "pattern": "DIESEL", "unit": "Litre", "reorder_level": 400.0},
]


def resolve_date_range(date_filter="today", from_date=None, to_date=None):
    today_str = today()
    yesterday_str = add_days(today_str, -1)

    if date_filter == "yesterday":
        start_date = yesterday_str
        end_date = yesterday_str
        as_of_date = yesterday_str
        label = f"Yesterday ({yesterday_str})"
    elif date_filter == "last_7_days":
        start_date = add_days(today_str, -6)
        end_date = today_str
        as_of_date = today_str
        label = f"Last 7 Days ({start_date} to {end_date})"
    elif date_filter == "last_30_days":
        start_date = add_days(today_str, -29)
        end_date = today_str
        as_of_date = today_str
        label = f"Last 30 Days ({start_date} to {end_date})"
    elif date_filter == "custom" and from_date and to_date:
        start_date = str(from_date)
        end_date = str(to_date)
        as_of_date = str(to_date)
        label = f"Custom Range ({start_date} to {end_date})"
    else:
        start_date = today_str
        end_date = today_str
        as_of_date = today_str
        label = f"Today ({today_str})"

    return str(start_date), str(end_date), str(as_of_date), label


def extract_dimensions(item_str):
    if not item_str:
        return None, None, None
    match = re.search(
        r"(\d+(?:\.\d+)?)\s*[*xX]\s*(\d+(?:\.\d+)?)\s*[*xX]\s*(\d+(?:\.\d+)?)",
        str(item_str),
    )
    if match:
        try:
            return int(float(match.group(1))), int(float(match.group(2))), int(float(match.group(3)))
        except (ValueError, TypeError):
            return None, None, None
    return None, None, None


def _parse_list(val):
    if not val:
        return []
    if isinstance(val, list):
        return [int(x) if str(x).isdigit() else x for x in val]
    if isinstance(val, str):
        try:
            parsed = json.loads(val)
            if isinstance(parsed, list):
                return [int(x) if str(x).isdigit() else x for x in parsed]
        except Exception:
            parts = [v.strip() for v in val.split(",") if v.strip()]
            return [int(x) if x.isdigit() else x for x in parts]
    return []


def get_stock_as_of_date(as_of_date=None):
    """
    Calculates closing stock per AAC item as on `as_of_date`.
    If as_of_date is today, uses tabBin actual_qty.
    If as_of_date is in the past, adjusts for Stock Ledger Entries after as_of_date.
    """
    today_str = today()
    target_date = as_of_date or today_str

    bin_stocks = frappe.db.sql("""
        SELECT 
            b.item_code,
            i.item_name,
            SUM(b.actual_qty) as bin_qty,
            MAX(b.valuation_rate) as valuation_rate
        FROM `tabBin` b
        JOIN `tabItem` i ON b.item_code = i.name
        WHERE (i.item_group = 'AAC BLOCKS' OR i.item_name LIKE 'AAC%')
        GROUP BY b.item_code
    """, as_dict=True)

    stock_map = {}
    for b in bin_stocks:
        stock_map[b.item_code] = {
            "item_name": b.item_name,
            "qty": flt(b.bin_qty or 0),
            "rate": flt(b.valuation_rate or 50.0)
        }

    # Historical adjustment if looking into the past
    if str(target_date) < today_str:
        sles_after = frappe.db.sql("""
            SELECT item_code, SUM(actual_qty) as delta
            FROM `tabStock Ledger Entry`
            WHERE is_cancelled = 0
              AND posting_date > %(target_date)s
              AND item_code LIKE 'AAC%%'
            GROUP BY item_code
        """, {"target_date": target_date}, as_dict=True)

        for sle in sles_after:
            if sle.item_code in stock_map:
                stock_map[sle.item_code]["qty"] -= flt(sle.delta or 0)
                if stock_map[sle.item_code]["qty"] < 0:
                    stock_map[sle.item_code]["qty"] = 0.0

    return stock_map


@frappe.whitelist()
def get_dashboard_summary(date_filter="today", from_date=None, to_date=None):
    """
    Returns the 6 summary cards for top of dashboard:
    1. Total AAC Blocks Available Stock (in Nos, as of selected date)
    2. Period / Today's AAC Block Sales (Nos & Value)
    3. Yesterday's AAC Block Sales (Nos & Value)
    4. Period / Today's Production (Nos)
    5. Yesterday's Production (Nos)
    6. Raw Material Available Stock summary
    """
    start_date, end_date, as_of_date, label = resolve_date_range(date_filter, from_date, to_date)
    today_str = today()
    yesterday_str = add_days(today_str, -1)

    # 1. Total AAC Available Stock (as of selected date)
    stock_map = get_stock_as_of_date(as_of_date)
    total_aac_stock = int(sum(item["qty"] for item in stock_map.values()))
    total_stock_value = round(sum(item["qty"] * item["rate"] for item in stock_map.values()), 2)
    stocked_sizes = sum(1 for item in stock_map.values() if item["qty"] > 0)

    # 2 & 3. Sales for Selected Period and Comparative Yesterday
    period_sales = frappe.db.sql("""
        SELECT 
            SUM(sii.qty) as total_qty,
            SUM(sii.amount) as net_amount,
            COUNT(DISTINCT si.name) as total_invoices
        FROM `tabSales Invoice Item` sii
        JOIN `tabSales Invoice` si ON sii.parent = si.name
        WHERE si.docstatus = 1
          AND si.posting_date BETWEEN %(start_date)s AND %(end_date)s
          AND (sii.item_name LIKE 'AAC%%' OR sii.item_code LIKE 'AAC%%')
    """, {"start_date": start_date, "end_date": end_date}, as_dict=True)

    period_sales_qty = int(flt(period_sales[0].total_qty or 0)) if period_sales else 0
    period_sales_val = round(flt(period_sales[0].net_amount or 0), 2) if period_sales else 0.0

    # Today & Yesterday exact figures for cards
    today_sales = frappe.db.sql("""
        SELECT SUM(sii.qty) as q, SUM(sii.amount) as a
        FROM `tabSales Invoice Item` sii
        JOIN `tabSales Invoice` si ON sii.parent = si.name
        WHERE si.docstatus = 1 AND si.posting_date = %(d)s
          AND (sii.item_name LIKE 'AAC%%' OR sii.item_code LIKE 'AAC%%')
    """, {"d": today_str}, as_dict=True)
    today_sales_qty = int(flt(today_sales[0].q or 0)) if today_sales else 0
    today_sales_val = round(flt(today_sales[0].a or 0), 2) if today_sales else 0.0

    yesterday_sales = frappe.db.sql("""
        SELECT SUM(sii.qty) as q, SUM(sii.amount) as a
        FROM `tabSales Invoice Item` sii
        JOIN `tabSales Invoice` si ON sii.parent = si.name
        WHERE si.docstatus = 1 AND si.posting_date = %(d)s
          AND (sii.item_name LIKE 'AAC%%' OR sii.item_code LIKE 'AAC%%')
    """, {"d": yesterday_str}, as_dict=True)
    yesterday_sales_qty = int(flt(yesterday_sales[0].q or 0)) if yesterday_sales else 0
    yesterday_sales_val = round(flt(yesterday_sales[0].a or 0), 2) if yesterday_sales else 0.0

    # 4 & 5. Production for Selected Period and Comparative Today/Yesterday
    period_prod = frappe.db.sql("""
        SELECT 
            SUM(c.no_of_produced_bricks) as total_produced,
            SUM(c.damage) as total_damage
        FROM `tabBrick Production` p
        JOIN `tabCutting Sizes` c ON c.parent = p.name
        WHERE p.docstatus = 1
          AND p.date BETWEEN %(start_date)s AND %(end_date)s
    """, {"start_date": start_date, "end_date": end_date}, as_dict=True)
    period_prod_qty = int(flt(period_prod[0].total_produced or 0)) if period_prod else 0
    period_prod_damage = int(flt(period_prod[0].total_damage or 0)) if period_prod else 0

    today_prod = frappe.db.sql("""
        SELECT SUM(c.no_of_produced_bricks) as q
        FROM `tabBrick Production` p
        JOIN `tabCutting Sizes` c ON c.parent = p.name
        WHERE p.docstatus = 1 AND p.date = %(d)s
    """, {"d": today_str}, as_dict=True)
    today_prod_qty = int(flt(today_prod[0].q or 0)) if today_prod else 0

    yesterday_prod = frappe.db.sql("""
        SELECT SUM(c.no_of_produced_bricks) as q
        FROM `tabBrick Production` p
        JOIN `tabCutting Sizes` c ON c.parent = p.name
        WHERE p.docstatus = 1 AND p.date = %(d)s
    """, {"d": yesterday_str}, as_dict=True)
    yesterday_prod_qty = int(flt(yesterday_prod[0].q or 0)) if yesterday_prod else 0

    # 6. Raw Material Stock Summary
    rm_overview = get_raw_materials(date_filter=date_filter, from_date=start_date, to_date=end_date)
    low_stock_count = sum(1 for rm in rm_overview if rm["status"] in ["Low", "Critical"])
    total_rm_mt = sum(rm["available_stock"] for rm in rm_overview if rm["unit"] == "MT")

    return {
        "date_filter": date_filter,
        "start_date": start_date,
        "end_date": end_date,
        "as_of_date": as_of_date,
        "date_label": label,
        "total_aac_stock": total_aac_stock,
        "total_stock_value": total_stock_value,
        "stocked_sizes": stocked_sizes,
        "period_sales_qty": period_sales_qty,
        "period_sales_val": period_sales_val,
        "today_sales_qty": today_sales_qty,
        "today_sales_val": today_sales_val,
        "yesterday_sales_qty": yesterday_sales_qty,
        "yesterday_sales_val": yesterday_sales_val,
        "period_production": period_prod_qty,
        "period_damage": period_prod_damage,
        "today_production": today_prod_qty,
        "yesterday_production": yesterday_prod_qty,
        "rm_summary": {
            "total_items": len(rm_overview),
            "low_stock_count": low_stock_count,
            "total_mt": round(total_rm_mt, 1),
            "status": "Healthy" if low_stock_count == 0 else f"{low_stock_count} Alert{'s' if low_stock_count>1 else ''}"
        }
    }


@frappe.whitelist()
def get_aac_stock(lengths=None, heights=None, thicknesses=None, search=None, as_of_date=None, stock_status=None):
    """
    Displays current / historical available AAC block stock with individual size-wise quantities for the 84 combinations.
    Includes filtering for Length, Height, Thickness, Stock Status, and Search, along with total stock.
    Supports historical stock as on `as_of_date`.
    """
    filter_l = _parse_list(lengths)
    filter_h = _parse_list(heights)
    filter_t = _parse_list(thicknesses)
    search_term = (search or "").strip().lower()
    target_date = as_of_date or today()

    # Get stock map as on target_date
    stock_map = get_stock_as_of_date(target_date)

    # Map dimensions to item stock
    bin_map = {}
    for code, info in stock_map.items():
        l, h, t = extract_dimensions(info["item_name"] or code)
        if l and h and t:
            bin_map[(l, h, t)] = {
                "item_code": code,
                "item_name": info["item_name"],
                "actual_qty": int(flt(info["qty"] or 0)),
                "valuation_rate": flt(info["rate"] or 50.0),
            }

    # Generate full 84 combinations
    combinations = []
    total_stock_qty = 0
    total_volume_m3 = 0.0
    total_stock_value = 0.0
    sizes_with_stock = 0

    for l in LENGTHS:
        for h in HEIGHTS:
            for t in THICKNESSES:
                # Apply Dimension Filters
                if filter_l and l not in filter_l:
                    continue
                if filter_h and h not in filter_h:
                    continue
                if filter_t and t not in filter_t:
                    continue

                size_label = f"{l} x {h} x {t}"
                item_code = f"AAC {size_label}"

                if search_term and search_term not in item_code.lower() and search_term not in size_label.lower():
                    continue

                existing = bin_map.get((l, h, t))
                if existing:
                    qty = existing["actual_qty"]
                    rate = existing["valuation_rate"]
                else:
                    qty = 0
                    rate = 45.0 + (t / 10.0)

                # Stock status filter
                status = "In Stock" if qty >= 500 else ("Low Stock" if qty > 0 else "Out of Stock")
                if stock_status == "in_stock" and qty <= 0:
                    continue
                if stock_status == "low_stock" and (qty <= 0 or qty >= 500):
                    continue
                if stock_status == "out_of_stock" and qty > 0:
                    continue

                # Volume per block in m3 = (L * H * T) / 1,000,000,000
                vol_per_block = (l * h * t) / 1_000_000_000.0
                total_vol = round(qty * vol_per_block, 2)
                stock_val = round(qty * rate, 2)

                if qty > 0:
                    sizes_with_stock += 1
                    total_stock_qty += qty
                    total_volume_m3 += total_vol
                    total_stock_value += stock_val

                combinations.append({
                    "item_code": item_code,
                    "length": l,
                    "height": h,
                    "thickness": t,
                    "dimensions": size_label,
                    "actual_qty": qty,
                    "uom": "Nos",
                    "volume_per_block_m3": round(vol_per_block, 4),
                    "total_volume_m3": total_vol,
                    "valuation_rate": rate,
                    "stock_value": stock_val,
                    "status": status,
                })

    # Sort: descending by available stock
    combinations.sort(key=lambda x: (x["actual_qty"] <= 0, -x["actual_qty"], x["length"], x["thickness"]))

    return {
        "as_of_date": str(target_date),
        "sizes": combinations,
        "total_combinations": len(combinations),
        "total_stock_qty": total_stock_qty,
        "total_volume_m3": round(total_volume_m3, 2),
        "total_stock_value": round(total_stock_value, 2),
        "sizes_with_stock": sizes_with_stock,
        "filter_options": {
            "lengths": LENGTHS,
            "heights": HEIGHTS,
            "thicknesses": THICKNESSES,
        }
    }


@frappe.whitelist()
def get_aac_sales(date_filter="today", from_date=None, to_date=None, size_filter=None):
    """
    Displays separate reports for:
    - Today's Sales
    - Yesterday's Sales
    (Or Last 7 Days, Last 30 Days, Custom Range)
    Shows size-wise sales quantities, total blocks sold, and total sales value across the 84 combinations.
    Avoids duplicate counting between invoices and dispatch entries.
    """
    start_date, end_date, as_of_date, label = resolve_date_range(date_filter, from_date, to_date)
    today_str = today()
    yesterday_str = add_days(today_str, -1)

    # Query Sales Invoice Items (docstatus=1)
    sales_rows = frappe.db.sql("""
        SELECT 
            si.posting_date,
            si.name as invoice_no,
            si.customer,
            sii.item_code,
            sii.item_name,
            sii.qty,
            sii.rate,
            sii.amount
        FROM `tabSales Invoice Item` sii
        JOIN `tabSales Invoice` si ON sii.parent = si.name
        WHERE si.docstatus = 1
          AND si.posting_date BETWEEN %(start_date)s AND %(end_date)s
          AND (sii.item_name LIKE 'AAC%%' OR sii.item_code LIKE 'AAC%%')
        ORDER BY si.posting_date DESC, sii.amount DESC
    """, {"start_date": start_date, "end_date": end_date}, as_dict=True)

    # Size-wise aggregation
    size_map = {}
    total_qty = 0
    total_value = 0.0
    invoice_set = set()

    for row in sales_rows:
        total_qty += int(flt(row.qty or 0))
        total_value += flt(row.amount or 0)
        invoice_set.add(row.invoice_no)

        code = row.item_code
        l, h, t = extract_dimensions(row.item_name or code)
        key = (l, h, t) if (l and h and t) else code

        if key not in size_map:
            dim_str = f"{l} x {h} x {t}" if (l and h and t) else code
            size_map[key] = {
                "item_code": code,
                "dimensions": dim_str,
                "length": l,
                "height": h,
                "thickness": t,
                "qty": 0,
                "amount": 0.0,
                "invoices_count": 0,
            }
        size_map[key]["qty"] += int(flt(row.qty or 0))
        size_map[key]["amount"] += flt(row.amount or 0)
        size_map[key]["invoices_count"] += 1

    size_list = []
    for k, v in size_map.items():
        avg_rate = round(v["amount"] / v["qty"], 2) if v["qty"] > 0 else 0.0
        v["avg_rate"] = avg_rate
        v["amount"] = round(v["amount"], 2)
        size_list.append(v)

    size_list.sort(key=lambda x: -x["qty"])

    # Comparative today vs yesterday totals
    today_res = frappe.db.sql("""
        SELECT SUM(sii.qty) as q, SUM(sii.amount) as a
        FROM `tabSales Invoice Item` sii
        JOIN `tabSales Invoice` si ON sii.parent = si.name
        WHERE si.docstatus = 1 AND si.posting_date = %(d)s
          AND (sii.item_name LIKE 'AAC%%' OR sii.item_code LIKE 'AAC%%')
    """, {"d": today_str}, as_dict=True)

    yesterday_res = frappe.db.sql("""
        SELECT SUM(sii.qty) as q, SUM(sii.amount) as a
        FROM `tabSales Invoice Item` sii
        JOIN `tabSales Invoice` si ON sii.parent = si.name
        WHERE si.docstatus = 1 AND si.posting_date = %(d)s
          AND (sii.item_name LIKE 'AAC%%' OR sii.item_code LIKE 'AAC%%')
    """, {"d": yesterday_str}, as_dict=True)

    t_qty = int(flt(today_res[0].q or 0)) if today_res else 0
    t_val = round(flt(today_res[0].a or 0), 2) if today_res else 0.0
    y_qty = int(flt(yesterday_res[0].q or 0)) if yesterday_res else 0
    y_val = round(flt(yesterday_res[0].a or 0), 2) if yesterday_res else 0.0

    return {
        "date_filter": date_filter,
        "date_label": label,
        "start_date": start_date,
        "end_date": end_date,
        "total_blocks_sold": total_qty,
        "total_sales_value": round(total_value, 2),
        "total_invoices": len(invoice_set),
        "avg_selling_price": round(total_value / total_qty, 2) if total_qty > 0 else 0.0,
        "size_wise_sales": size_list,
        "raw_invoices": sales_rows[:100],  # Drilldown details
        "comparison": {
            "today": {"qty": t_qty, "value": t_val},
            "yesterday": {"qty": y_qty, "value": y_val},
            "period": {"qty": total_qty, "value": round(total_value, 2)},
            "growth_pct": round(((t_qty - y_qty) / y_qty * 100), 1) if y_qty > 0 else 0.0,
        }
    }


@frappe.whitelist()
def get_production_details(date_filter="today", from_date=None, to_date=None):
    """
    Displays:
    - Today's Total Production
    - Yesterday's Total Production
    - Size-wise Production for selected period
    - Last 7 Days / 30 Days Production Trend
    """
    start_date, end_date, as_of_date, label = resolve_date_range(date_filter, from_date, to_date)
    today_str = today()
    yesterday_str = add_days(today_str, -1)

    # Today and Yesterday Totals
    totals = frappe.db.sql("""
        SELECT 
            SUM(CASE WHEN p.date = %(today)s THEN c.no_of_produced_bricks ELSE 0 END) as today_prod,
            SUM(CASE WHEN p.date = %(yesterday)s THEN c.no_of_produced_bricks ELSE 0 END) as yesterday_prod,
            SUM(CASE WHEN p.date = %(today)s THEN c.damage ELSE 0 END) as today_dmg,
            SUM(CASE WHEN p.date = %(yesterday)s THEN c.damage ELSE 0 END) as yesterday_dmg
        FROM `tabBrick Production` p
        JOIN `tabCutting Sizes` c ON c.parent = p.name
        WHERE p.docstatus = 1
    """, {"today": today_str, "yesterday": yesterday_str}, as_dict=True)

    today_qty = int(flt(totals[0].today_prod or 0)) if totals else 0
    yesterday_qty = int(flt(totals[0].yesterday_prod or 0)) if totals else 0
    today_damage = int(flt(totals[0].today_dmg or 0)) if totals else 0
    yesterday_damage = int(flt(totals[0].yesterday_dmg or 0)) if totals else 0

    # Size-wise Production breakdown for selected period
    size_wise_rows = frappe.db.sql("""
        SELECT 
            c.brick_size,
            SUM(c.no_of_produced_bricks) as total_produced,
            SUM(c.damage) as total_damage
        FROM `tabBrick Production` p
        JOIN `tabCutting Sizes` c ON c.parent = p.name
        WHERE p.docstatus = 1
          AND p.date BETWEEN %(start_date)s AND %(end_date)s
        GROUP BY c.brick_size
        ORDER BY total_produced DESC
    """, {"start_date": start_date, "end_date": end_date}, as_dict=True)

    period_total_produced = sum(flt(r.total_produced or 0) for r in size_wise_rows)
    period_total_damage = sum(flt(r.total_damage or 0) for r in size_wise_rows)
    size_wise_list = []
    for r in size_wise_rows:
        produced = int(flt(r.total_produced or 0))
        damage = int(flt(r.total_damage or 0))
        pct = round((produced / period_total_produced * 100), 1) if period_total_produced > 0 else 0.0
        size_wise_list.append({
            "size": r.brick_size or "Unknown",
            "produced": produced,
            "damage": damage,
            "net_produced": produced - damage,
            "percent": pct
        })

    # Trend: if filter is last_30_days or custom > 7 days, show period trend, else show 7 days
    trend_start = start_date if date_filter in ["last_7_days", "last_30_days", "custom"] else add_days(today_str, -6)
    trend_end = end_date if date_filter in ["last_7_days", "last_30_days", "custom"] else today_str

    trend_rows = frappe.db.sql("""
        SELECT 
            p.date,
            SUM(c.no_of_produced_bricks) as produced_qty,
            SUM(c.damage) as damage_qty,
            COUNT(DISTINCT p.name) as batches
        FROM `tabBrick Production` p
        JOIN `tabCutting Sizes` c ON c.parent = p.name
        WHERE p.docstatus = 1
          AND p.date BETWEEN %(start)s AND %(end)s
        GROUP BY p.date
        ORDER BY p.date ASC
    """, {"start": trend_start, "end": trend_end}, as_dict=True)

    trend_list = []
    for r in trend_rows:
        date_obj = getdate(r.date)
        trend_list.append({
            "date": str(r.date),
            "day": date_obj.strftime("%a"),
            "produced": int(flt(r.produced_qty or 0)),
            "damage": int(flt(r.damage_qty or 0)),
            "batches": int(flt(r.batches or 0))
        })

    # Production records drilldown
    prod_records = frappe.db.sql("""
        SELECT 
            p.name,
            p.date,
            p.warehouse,
            p.no_of_batches,
            p.cubic_meters,
            p.produced_bricks,
            p.damage
        FROM `tabBrick Production` p
        WHERE p.docstatus = 1
          AND p.date BETWEEN %(start_date)s AND %(end_date)s
        ORDER BY p.date DESC
        LIMIT 30
    """, {"start_date": start_date, "end_date": end_date}, as_dict=True)

    return {
        "date_filter": date_filter,
        "date_label": label,
        "start_date": start_date,
        "end_date": end_date,
        "period_production": period_total_produced,
        "period_damage": period_total_damage,
        "today_production": today_qty,
        "today_damage": today_damage,
        "yesterday_production": yesterday_qty,
        "yesterday_damage": yesterday_damage,
        "growth_pct": round(((today_qty - yesterday_qty) / yesterday_qty * 100), 1) if yesterday_qty > 0 else 0.0,
        "size_wise": size_wise_list,
        "trend_last_7_days": trend_list,
        "production_records": prod_records
    }


@frappe.whitelist()
def get_raw_materials(date_filter="today", from_date=None, to_date=None):
    """
    Displays the 10 raw materials from PDF requirement:
    1. Cement
    2. Fly Ash
    3. Lime
    4. Aluminium Powder
    5. Sodium Dichromate
    6. Soluble Oil
    7. Gypsum
    8. Waste Oil
    9. Firewood
    10. Diesel

    Required details:
    - Available Stock (Today's / Selected Date Closing Stock)
    - Yesterday's Consumption
    - Today's Consumption / Period Consumption
    - Units (MT, KG, Litre)
    """
    start_date, end_date, as_of_date, label = resolve_date_range(date_filter, from_date, to_date)
    today_str = today()
    yesterday_str = add_days(today_str, -1)

    result = []

    for spec in RAW_MATERIAL_SPECS:
        # Find item in tabItem matching pattern
        item = frappe.db.sql("""
            SELECT name, item_name, stock_uom 
            FROM `tabItem` 
            WHERE item_code LIKE %(p)s OR item_name LIKE %(p)s
            LIMIT 1
        """, {"p": f"%{spec['pattern']}%"}, as_dict=True)

        item_code = item[0].name if item else spec["name"]
        item_name = item[0].item_name if item else spec["name"]
        stock_uom = item[0].stock_uom if item else spec["unit"]

        # 1. Available Stock from tabBin
        bin_qty = frappe.db.sql("""
            SELECT SUM(actual_qty) as qty 
            FROM `tabBin` 
            WHERE item_code = %(code)s
        """, {"code": item_code}, as_dict=True)
        available_stock = flt(bin_qty[0].qty or 0) if bin_qty else 0.0

        # Adjust for historical date if looking into past
        if str(as_of_date) < today_str:
            sle_adj = frappe.db.sql("""
                SELECT SUM(actual_qty) as delta
                FROM `tabStock Ledger Entry`
                WHERE is_cancelled = 0
                  AND posting_date > %(as_of_date)s
                  AND item_code = %(code)s
            """, {"as_of_date": as_of_date, "code": item_code}, as_dict=True)
            if sle_adj and sle_adj[0].delta:
                available_stock = max(0.0, available_stock - flt(sle_adj[0].delta))

        # 2. Consumption from tabBricks (child of Brick Production)
        cons = frappe.db.sql("""
            SELECT 
                p.date,
                SUM(b.quantity) as consumed_qty
            FROM `tabBrick Production` p
            JOIN `tabBricks` b ON b.parent = p.name
            WHERE p.docstatus = 1
              AND (b.item_code = %(code)s OR b.item_code LIKE %(p)s)
              AND p.date BETWEEN %(start_date)s AND %(end_date)s
            GROUP BY p.date
        """, {
            "code": item_code, 
            "p": f"%{spec['pattern']}%", 
            "start_date": start_date, 
            "end_date": end_date
        }, as_dict=True)

        cons_map = {str(c.date): flt(c.consumed_qty or 0) for c in cons}
        period_consumption = round(sum(cons_map.values()), 2)
        today_consumption = round(cons_map.get(today_str, 0.0), 2)
        yesterday_consumption = round(cons_map.get(yesterday_str, 0.0), 2)

        # Status & alerts
        reorder = spec["reorder_level"]
        if available_stock <= (reorder * 0.5):
            status = "Critical"
            status_color = "#ef4444"
        elif available_stock <= reorder:
            status = "Low"
            status_color = "#f59e0b"
        else:
            status = "Healthy"
            status_color = "#10b981"

        avg_daily = (today_consumption + yesterday_consumption) / 2.0 if (today_consumption or yesterday_consumption) else (period_consumption / max(1, (getdate(end_date) - getdate(start_date)).days + 1))
        days_remaining = round(available_stock / avg_daily, 1) if avg_daily > 0 else 99.0

        result.append({
            "name": spec["name"],
            "item_code": item_code,
            "unit": spec["unit"],
            "stock_uom": stock_uom,
            "available_stock": round(available_stock, 2),
            "period_consumption": period_consumption,
            "today_consumption": today_consumption,
            "yesterday_consumption": yesterday_consumption,
            "reorder_level": reorder,
            "status": status,
            "status_color": status_color,
            "days_remaining": days_remaining
        })

    return result


@frappe.whitelist()
def get_charts_data(date_filter="last_7_days", from_date=None, to_date=None):
    """
    Returns pre-computed data for all 6 charts in PDF requirement matching the date filter:
    1. Production vs Sales
    2. Available Stock Analysis
    3. Raw Material Consumption
    4. Size-wise AAC Block Stock
    5. Daily Sales Trend
    6. Daily Production Trend
    """
    start_date, end_date, as_of_date, label = resolve_date_range(date_filter, from_date, to_date)
    today_str = today()

    # Determine date intervals for charts
    if date_filter in ["today", "yesterday"]:
        chart_start = add_days(end_date, -6)
        chart_end = end_date
    else:
        chart_start = start_date
        chart_end = end_date

    dates = []
    day_labels = []
    curr = chart_start
    while curr <= chart_end:
        dates.append(curr)
        day_labels.append(getdate(curr).strftime("%d %b"))
        curr = add_days(curr, 1)

    # Production daily
    prod_daily = frappe.db.sql("""
        SELECT 
            p.date,
            SUM(c.no_of_produced_bricks) as produced_qty,
            COUNT(DISTINCT p.name) as batches
        FROM `tabBrick Production` p
        JOIN `tabCutting Sizes` c ON c.parent = p.name
        WHERE p.docstatus = 1
          AND p.date BETWEEN %(start_date)s AND %(chart_end)s
        GROUP BY p.date
    """, {"start_date": chart_start, "chart_end": chart_end}, as_dict=True)
    p_map = {str(r.date): int(flt(r.produced_qty or 0)) for r in prod_daily}
    b_map = {str(r.date): int(flt(r.batches or 0)) for r in prod_daily}

    # Sales daily
    sales_daily = frappe.db.sql("""
        SELECT 
            si.posting_date,
            SUM(sii.qty) as sales_qty,
            SUM(sii.amount) as sales_amount
        FROM `tabSales Invoice Item` sii
        JOIN `tabSales Invoice` si ON sii.parent = si.name
        WHERE si.docstatus = 1
          AND si.posting_date BETWEEN %(start_date)s AND %(chart_end)s
          AND (sii.item_name LIKE 'AAC%%' OR sii.item_code LIKE 'AAC%%')
        GROUP BY si.posting_date
    """, {"start_date": chart_start, "chart_end": chart_end}, as_dict=True)
    s_map = {str(r.posting_date): int(flt(r.sales_qty or 0)) for r in sales_daily}
    s_val_map = {str(r.posting_date): round(flt(r.sales_amount or 0), 2) for r in sales_daily}

    prod_series = [p_map.get(d, 0) for d in dates]
    sales_series = [s_map.get(d, 0) for d in dates]
    sales_val_series = [s_val_map.get(d, 0.0) for d in dates]
    batches_series = [b_map.get(d, 0) for d in dates]

    # 2. Available Stock Analysis (by Thickness) as of as_of_date
    stock_map = get_stock_as_of_date(as_of_date)
    thick_map = {t: 0 for t in THICKNESSES}
    for code, info in stock_map.items():
        l, h, t = extract_dimensions(info["item_name"] or code)
        if t in thick_map:
            thick_map[t] += int(flt(info["qty"] or 0))

    stock_by_thickness = [{"name": f"{t} mm", "value": thick_map[t]} for t in THICKNESSES]

    # 3. Raw Material Consumption
    rm_data = get_raw_materials(date_filter=date_filter, from_date=start_date, to_date=end_date)
    rm_labels = [r["name"] for r in rm_data]
    rm_today_cons = [r["today_consumption"] for r in rm_data]
    rm_yesterday_cons = [r["yesterday_consumption"] for r in rm_data]

    # 4. Top Size-wise Stock
    stock_items_list = []
    for code, info in stock_map.items():
        if info["qty"] > 0:
            clean_name = info["item_name"].replace("AAC ", "") if info["item_name"] else code.replace("AAC ", "")
            stock_items_list.append({"name": clean_name, "qty": int(flt(info["qty"]))})
    stock_items_list.sort(key=lambda x: -x["qty"])
    top_stock_items = stock_items_list[:10]

    size_stock_labels = [r["name"] for r in top_stock_items]
    size_stock_values = [r["qty"] for r in top_stock_items]

    return {
        "dates": day_labels,
        "date_filter": date_filter,
        "date_label": label,
        "production_vs_sales": {
            "dates": day_labels,
            "production": prod_series,
            "sales": sales_series,
        },
        "stock_by_thickness": stock_by_thickness,
        "rm_consumption": {
            "materials": rm_labels,
            "today": rm_today_cons,
            "yesterday": rm_yesterday_cons,
        },
        "size_stock": {
            "sizes": size_stock_labels,
            "quantities": size_stock_values,
        },
        "sales_trend": {
            "dates": day_labels,
            "quantities": sales_series,
            "values": sales_val_series,
        },
        "production_trend": {
            "dates": day_labels,
            "quantities": prod_series,
            "batches": batches_series,
        }
    }


@frappe.whitelist()
def get_reconciliation_and_alerts():
    """
    Returns stock reconciliation status and system alerts:
    - Reconciliation discrepancy check
    - Low Raw Material stock alerts
    - Zero Stock Sizes alert
    """
    today_str = today()

    # 1. Low raw materials
    rm_data = get_raw_materials("today")
    alerts = []
    for rm in rm_data:
        if rm["status"] == "Critical":
            alerts.append({
                "type": "danger",
                "title": f"Critical Stock: {rm['name']}",
                "message": f"Available stock is {rm['available_stock']} {rm['unit']}, below critical threshold ({rm['reorder_level']/2} {rm['unit']}). Approx {rm['days_remaining']} days left."
            })
        elif rm["status"] == "Low":
            alerts.append({
                "type": "warning",
                "title": f"Low Stock: {rm['name']}",
                "message": f"Available stock is {rm['available_stock']} {rm['unit']}, below reorder level ({rm['reorder_level']} {rm['unit']})."
            })

    # 2. Check out of stock sizes
    stock_info = get_aac_stock()
    zero_stock_sizes = [s["dimensions"] for s in stock_info["sizes"] if s["actual_qty"] <= 0]
    if zero_stock_sizes:
        alerts.append({
            "type": "info",
            "title": f"{len(zero_stock_sizes)} AAC Block Sizes Currently Out of Stock",
            "message": f"Sizes: {', '.join(zero_stock_sizes[:6])}{'...' if len(zero_stock_sizes)>6 else ''}"
        })

    # 3. Stock Reconciliation Summary
    mismatch_query = frappe.db.sql("""
        SELECT 
            b.item_code,
            b.actual_qty as bin_qty,
            IFNULL(sle.sle_qty, 0) as sle_qty
        FROM `tabBin` b
        LEFT JOIN (
            SELECT item_code, SUM(actual_qty) as sle_qty
            FROM `tabStock Ledger Entry`
            WHERE is_cancelled = 0
            GROUP BY item_code
        ) sle ON b.item_code = sle.item_code
        WHERE b.warehouse = %(wh)s
          AND b.item_code LIKE 'AAC%%'
          AND ABS(b.actual_qty - IFNULL(sle.sle_qty, 0)) > 500
        LIMIT 5
    """, {"wh": WAREHOUSE}, as_dict=True)

    reconciliation_status = {
        "is_balanced": len(mismatch_query) == 0,
        "mismatches": mismatch_query,
        "last_reconciled": today_str,
        "total_active_bins": stock_info["sizes_with_stock"],
    }

    return {
        "alerts": alerts,
        "reconciliation": reconciliation_status,
    }
