import re
import frappe
from frappe.utils import add_days, today


def extract_dimensions(item_name):
    """
    Extracts individual dimensions (length, height, thickness) from the item name.
    Returns a tuple (length, height, thickness) or (None, None, None) if not found.
    """
    if not item_name:
        return None, None, None

    match = re.search(
        r"(\d+(?:\.\d+)?)\s*[*xX]\s*(\d+(?:\.\d+)?)\s*[*xX]\s*(\d+(?:\.\d+)?)",
        item_name,
    )
    if match:
        return match.group(1), match.group(2), match.group(3)
    return None, None, None


def _parse_list_param(val):
    if isinstance(val, str):
        return frappe.parse_json(val)
    return val or []


def _matches_dimensions(l, h, t, lengths, heights, thicknesses):
    if lengths and l not in lengths:
        return False
    if heights and h not in heights:
        return False
    if thicknesses and t not in thicknesses:
        return False
    return True


@frappe.whitelist()
def get_item_stock(item_groups=None, warehouses=None, lengths=None, heights=None, thicknesses=None):
    item_groups = _parse_list_param(item_groups)
    warehouses = _parse_list_param(warehouses)
    lengths = _parse_list_param(lengths)
    heights = _parse_list_param(heights)
    thicknesses = _parse_list_param(thicknesses)

    conditions = []
    values = {}

    if item_groups:
        conditions.append("i.item_group IN %(item_groups)s")
        values["item_groups"] = tuple(item_groups)

    if warehouses:
        conditions.append("b.warehouse IN %(warehouses)s")
        values["warehouses"] = tuple(warehouses)

    where_clause = "WHERE " + " AND ".join(conditions) if conditions else ""

    raw_data = frappe.db.sql(
        f"""
        SELECT
            i.item_name,
            i.item_group,
            b.warehouse,
            b.actual_qty
        FROM `tabBin` b
        INNER JOIN `tabItem` i ON b.item_code = i.name
        {where_clause}
        """,
        values,
        as_dict=True,
    )

    filtered_data = []
    for row in raw_data:
        l, h, t = extract_dimensions(row.get("item_name"))

        if not _matches_dimensions(l, h, t, lengths, heights, thicknesses):
            continue

        row["length"] = l
        row["height"] = h
        row["thickness"] = t
        row["actual_qty"] = int(round(float(row.get("actual_qty") or 0)))
        filtered_data.append(row)

    return filtered_data


@frappe.whitelist()
def get_brick_filter_options(item_groups=None, warehouses=None, lengths=None, heights=None, thicknesses=None):
    item_groups = _parse_list_param(item_groups)
    warehouses = _parse_list_param(warehouses)
    lengths = _parse_list_param(lengths)
    heights = _parse_list_param(heights)
    thicknesses = _parse_list_param(thicknesses)

    conditions = []
    values = {}

    if item_groups:
        conditions.append("i.item_group IN %(item_groups)s")
        values["item_groups"] = tuple(item_groups)

    if warehouses:
        conditions.append("b.warehouse IN %(warehouses)s")
        values["warehouses"] = tuple(warehouses)

    where_clause = "WHERE " + " AND ".join(conditions) if conditions else ""

    data = frappe.db.sql(
        f"""
        SELECT DISTINCT
            i.item_name,
            i.item_group,
            b.warehouse
        FROM `tabBin` b
        INNER JOIN `tabItem` i ON b.item_code = i.name
        {where_clause}
        """,
        values,
        as_dict=True,
    )

    all_item_groups = [
        d.item_group
        for d in frappe.get_all("Item", fields=["item_group"], distinct=True)
        if d.item_group
    ]
    valid_warehouses = sorted(list({d.warehouse for d in data if d.warehouse}))

    extracted_lengths = set()
    extracted_heights = set()
    extracted_thicknesses = set()

    for row in data:
        l, h, t = extract_dimensions(row.get("item_name"))
        if not (l and h and t):
            continue

        match_l = not lengths or l in lengths
        match_h = not heights or h in heights
        match_t = not thicknesses or t in thicknesses

        if match_h and match_t:
            extracted_lengths.add(l)
        if match_l and match_t:
            extracted_heights.add(h)
        if match_l and match_h:
            extracted_thicknesses.add(t)

    return {
        "item_groups": sorted(all_item_groups),
        "warehouses": valid_warehouses,
        "lengths": sorted(list(extracted_lengths), key=lambda x: float(x)),
        "heights": sorted(list(extracted_heights), key=lambda x: float(x)),
        "thicknesses": sorted(list(extracted_thicknesses), key=lambda x: float(x)),
    }


@frappe.whitelist()
def get_production_summary():
    """
    Fetches production metrics dynamically resolving column names from `tabCutting Sizes`.
    """
    today_str = today()
    yesterday_str = add_days(today_str, -1)

    child_columns = frappe.db.get_table_columns("Cutting Sizes")

    # Automatically find the correct size/dimension column in the child table
    size_field = "size"
    for candidate in ["size", "item_size", "brick_size", "dimension", "sizes", "cutting_size"]:
        if candidate in child_columns:
            size_field = candidate
            break

    # 1 & 2. Today and Yesterday Totals
    totals = frappe.db.sql(
        """
        SELECT
            SUM(CASE WHEN p.date = %(today_date)s THEN c.no_of_produced_bricks ELSE 0 END) AS today_qty,
            SUM(CASE WHEN p.date = %(yesterday_date)s THEN c.no_of_produced_bricks ELSE 0 END) AS yesterday_qty
        FROM `tabBrick Production` p
        INNER JOIN `tabCutting Sizes` c ON c.parent = p.name
        WHERE p.docstatus = 1
        """,
        {"today_date": today_str, "yesterday_date": yesterday_str},
        as_dict=True,
    )

    today_qty = int(round(float(totals[0].get("today_qty") or 0))) if totals and totals[0].get("today_qty") else 0
    yesterday_qty = int(round(float(totals[0].get("yesterday_qty") or 0))) if totals and totals[0].get("yesterday_qty") else 0

    # 3. Size-wise Production breakdown
    size_wise = frappe.db.sql(
        f"""
        SELECT
            c.{size_field} AS size,
            SUM(c.no_of_produced_bricks) AS total_produced
        FROM `tabBrick Production` p
        INNER JOIN `tabCutting Sizes` c ON c.parent = p.name
        WHERE p.docstatus = 1
        GROUP BY c.{size_field}
        ORDER BY total_produced DESC
        """,
        as_dict=True,
    )

    size_data = [
        {
            "size": str(row.get("size") or "Unassigned"),
            "total_produced": int(round(float(row.get("total_produced") or 0)))
        }
        for row in size_wise
    ]

    # 4. Last 7 Days Production Trend
    trend_rows = frappe.db.sql(
        """
        SELECT
            p.date,
            SUM(c.no_of_produced_bricks) AS daily_produced
        FROM `tabBrick Production` p
        INNER JOIN `tabCutting Sizes` c ON c.parent = p.name
        WHERE p.docstatus = 1
          AND p.date >= DATE_SUB(%(today_date)s, INTERVAL 6 DAY)
          AND p.date <= %(today_date)s
        GROUP BY p.date
        ORDER BY p.date ASC
        """,
        {"today_date": today_str},
        as_dict=True,
    )

    trend_data = [
        {
            "posting_date": str(row.get("date")),
            "daily_produced": int(round(float(row.get("daily_produced") or 0)))
        }
        for row in trend_rows
    ]

    return {
        "today_production": today_qty,
        "yesterday_production": yesterday_qty,
        "size_wise": size_data,
        "trend_last_7_days": trend_data,
    }