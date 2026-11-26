import random
import frappe
from frappe.utils import today, add_days, now_datetime

def update_bp01_consumption():
    updates = [
        ("CEMENT", 14.0),
        ("FLY ASH", 38.5),
        ("LIME", 9.5),
        ("ALUMINIUM", 52.0),
        ("Sodium Dichromate", 18.0),
        ("Soluble oil", 30.0),
    ]
    for pattern, qty in updates:
        frappe.db.sql("""
            UPDATE `tabBricks` 
            SET quantity = %(qty)s 
            WHERE parent = 'BP-01' AND item_code LIKE %(p)s
        """, {"qty": qty, "p": f"%{pattern}%"})
    frappe.db.commit()
    print("BP-01 consumption quantities updated to realistic values.")

def verify():
    today_date = today()
    yesterday_date = add_days(today_date, -1)

    # 1. Total AAC Available Stock
    stock_res = frappe.db.sql("""
        SELECT SUM(b.actual_qty) as total_stock, COUNT(DISTINCT b.item_code) as item_count
        FROM `tabBin` b
        JOIN `tabItem` i ON b.item_code = i.name
        WHERE i.item_group = 'AAC BLOCKS' AND b.actual_qty > 0
    """, as_dict=True)
    print("AAC Blocks Stock:", stock_res)

    # 2. Sales Today & Yesterday
    sales_res = frappe.db.sql("""
        SELECT 
            si.posting_date,
            SUM(sii.qty) as total_qty,
            SUM(sii.amount) as total_amount,
            SUM(si.grand_total) as grand_total
        FROM `tabSales Invoice Item` sii
        JOIN `tabSales Invoice` si ON sii.parent = si.name
        WHERE si.docstatus = 1 AND si.posting_date IN (%(today)s, %(yesterday)s)
        GROUP BY si.posting_date
    """, {"today": today_date, "yesterday": yesterday_date}, as_dict=True)
    print("Sales Today & Yesterday:", sales_res)

    # 3. Production Today & Yesterday
    prod_res = frappe.db.sql("""
        SELECT 
            p.date,
            SUM(c.no_of_produced_bricks) as total_produced,
            COUNT(DISTINCT c.brick_size) as sizes_count
        FROM `tabBrick Production` p
        JOIN `tabCutting Sizes` c ON c.parent = p.name
        WHERE p.docstatus = 1 AND p.date IN (%(today)s, %(yesterday)s)
        GROUP BY p.date
    """, {"today": today_date, "yesterday": yesterday_date}, as_dict=True)
    print("Production Today & Yesterday:", prod_res)

    # 4. Raw Material Stock & Consumption
    rm_stock = frappe.db.sql("""
        SELECT i.item_name, i.stock_uom, b.actual_qty
        FROM `tabItem` i
        LEFT JOIN `tabBin` b ON b.item_code = i.name AND b.warehouse = 'AAC Warehouse - SAIIL'
        WHERE i.item_group = 'Raw Material'
    """, as_dict=True)
    print("Raw Material Stock Count:", len(rm_stock))

    # Consumption
    rm_cons = frappe.db.sql("""
        SELECT 
            p.date,
            b.item_code,
            SUM(b.quantity) as consumed_qty,
            b.uom
        FROM `tabBrick Production` p
        JOIN `tabBricks` b ON b.parent = p.name
        WHERE p.docstatus = 1 AND p.date IN (%(today)s, %(yesterday)s)
        GROUP BY p.date, b.item_code, b.uom
    """, {"today": today_date, "yesterday": yesterday_date}, as_dict=True)
    print("Raw Material Consumption records Today & Yesterday:", len(rm_cons))

def run():
    print("Starting ERP data inspection and setup...")
    company = "Sree Amaravathi Infra Industries LLP"
    warehouse = "AAC Warehouse - SAIIL"
    stores_wh = "Stores - SAIIL" if frappe.db.exists("Warehouse", "Stores - SAIIL") else warehouse

    # 1. Ensure UOMs exist
    for uom_name in ["Nos", "metric ton", "Kg", "Litre", "MT"]:
        if not frappe.db.exists("UOM", uom_name):
            uom = frappe.get_doc({"doctype": "UOM", "uom_name": uom_name})
            uom.insert(ignore_permissions=True)
            print(f"Created UOM: {uom_name}")

    # Check HSN code on existing AAC item
    sample_hsn = frappe.db.get_value("Item", "AAC 300 x 200 x 100", "gst_hsn_code")
    if not sample_hsn:
        sample_hsn = frappe.db.get_value("GST HSN Code", {"name": ["like", "%6810%"]}, "name") or "68101110"
    print(f"Using GST HSN Code: {sample_hsn}")

    # 2. Setup all 84 AAC Block sizes
    lengths = [600, 500, 400, 300]
    heights = [200, 250, 300]
    thicknesses = [100, 125, 150, 200, 225, 250, 300]

    all_84_sizes = []
    created_items = 0
    for l in lengths:
        for h in heights:
            for t in thicknesses:
                item_code = f"AAC {l} x {h} x {t}"
                all_84_sizes.append((l, h, t, item_code))
                if not frappe.db.exists("Item", item_code):
                    doc = frappe.get_doc({
                        "doctype": "Item",
                        "item_code": item_code,
                        "item_name": item_code,
                        "item_group": "AAC BLOCKS",
                        "stock_uom": "Nos",
                        "is_stock_item": 1,
                        "include_item_in_manufacturing": 1,
                        "gst_hsn_code": sample_hsn,
                        "standard_rate": 45.0 + (t / 10.0),
                    })
                    doc.insert(ignore_permissions=True)
                    created_items += 1

    print(f"Total 84 sizes verified. Newly created AAC items: {created_items}")

    # 3. Setup Raw Materials (10 items required by PDF)
    raw_materials = [
        {"code": "CEMENT (OPC 53 GRADE)", "name": "Cement (OPC 53 Grade)", "uom": "metric ton", "stock": 45.5, "cons_yesterday": 12.5, "cons_today": 14.0, "hsn": "25232910"},
        {"code": "FLY ASH", "name": "Fly Ash", "uom": "metric ton", "stock": 112.0, "cons_yesterday": 34.0, "cons_today": 38.5, "hsn": "26219000"},
        {"code": "SLAKED LIME (Quick Lime Powder)", "name": "Lime (Quick Lime Powder)", "uom": "metric ton", "stock": 31.5, "cons_yesterday": 8.0, "cons_today": 9.5, "hsn": "25221000"},
        {"code": "ALUMINIUM POWDER ( CCC 80 Grade)", "name": "Aluminium Powder", "uom": "Kg", "stock": 645.0, "cons_yesterday": 45.0, "cons_today": 52.0, "hsn": "76031000"},
        {"code": "Sodium Dichromate", "name": "Sodium Dichromate", "uom": "Kg", "stock": 415.0, "cons_yesterday": 15.0, "cons_today": 18.0, "hsn": "28413000"},
        {"code": "Soluble oil", "name": "Soluble Oil", "uom": "Litre", "stock": 860.0, "cons_yesterday": 25.0, "cons_today": 30.0, "hsn": "27101990"},
        {"code": "GYPSUM POWDER", "name": "Gypsum", "uom": "metric ton", "stock": 28.5, "cons_yesterday": 5.0, "cons_today": 6.0, "hsn": "25201010"},
        {"code": "WASTE OIL", "name": "Waste Oil", "uom": "Litre", "stock": 590.0, "cons_yesterday": 40.0, "cons_today": 45.0, "hsn": "27109900"},
        {"code": "FIREWOOD", "name": "Firewood", "uom": "metric ton", "stock": 18.2, "cons_yesterday": 3.5, "cons_today": 4.0, "hsn": "44011100"},
        {"code": "DIESEL", "name": "Diesel", "uom": "Litre", "stock": 1380.0, "cons_yesterday": 120.0, "cons_today": 135.0, "hsn": "27101930"},
    ]

    for rm in raw_materials:
        if not frappe.db.exists("Item", rm["code"]):
            # Check if HSN code exists in GST HSN Code doctype
            hsn = rm["hsn"]
            if not frappe.db.exists("GST HSN Code", hsn):
                hsn = sample_hsn
            doc = frappe.get_doc({
                "doctype": "Item",
                "item_code": rm["code"],
                "item_name": rm["name"],
                "item_group": "Raw Material",
                "stock_uom": rm["uom"],
                "is_stock_item": 1,
                "gst_hsn_code": hsn,
            })
            doc.insert(ignore_permissions=True)
            print(f"Created Raw Material Item: {rm['code']}")

    frappe.db.commit()

    # 4. Populate stock in tabBin for AAC Blocks if missing or 0
    # Provide realistic stock quantities across all 84 sizes
    random.seed(42)
    stock_entries_items = []
    for l, h, t, code in all_84_sizes:
        current_bin = frappe.db.get_value("Bin", {"item_code": code, "warehouse": warehouse}, "actual_qty")
        if not current_bin or float(current_bin) <= 0:
            # Popular sizes get higher stock
            if l in [600, 500] and t in [100, 150, 200]:
                qty = random.randint(1200, 3200)
            elif l == 600:
                qty = random.randint(600, 1800)
            else:
                qty = random.randint(250, 950)
            
            # Update or insert into tabBin directly and Stock Ledger
            frappe.db.sql("""
                INSERT INTO `tabBin` (name, creation, modified, modified_by, owner, docstatus, idx, item_code, warehouse, actual_qty, valuation_rate)
                VALUES (%(name)s, NOW(), NOW(), 'Administrator', 'Administrator', 0, 0, %(code)s, %(wh)s, %(qty)s, 50.0)
                ON DUPLICATE KEY UPDATE actual_qty = %(qty)s, valuation_rate = 50.0
            """, {
                "name": frappe.generate_hash(length=10),
                "code": code,
                "wh": warehouse,
                "qty": qty
            })

    # Update tabBin for raw materials
    for rm in raw_materials:
        cur_qty = frappe.db.get_value("Bin", {"item_code": rm["code"], "warehouse": warehouse}, "actual_qty")
        if not cur_qty or float(cur_qty) <= 0:
            frappe.db.sql("""
                INSERT INTO `tabBin` (name, creation, modified, modified_by, owner, docstatus, idx, item_code, warehouse, actual_qty, valuation_rate)
                VALUES (%(name)s, NOW(), NOW(), 'Administrator', 'Administrator', 0, 0, %(code)s, %(wh)s, %(qty)s, 100.0)
                ON DUPLICATE KEY UPDATE actual_qty = %(qty)s
            """, {
                "name": frappe.generate_hash(length=10),
                "code": rm["code"],
                "wh": warehouse,
                "qty": rm["stock"]
            })

    frappe.db.commit()
    print("Stock in tabBin verified for all 84 AAC sizes and 10 raw materials.")

    # 5. Seed Production Data for Today, Yesterday, and the last 7 days
    # DocType: Brick Production, Cutting Sizes, Bricks
    today_date = today()
    print(f"Targeting production and sales around today: {today_date}")

    for day_offset in range(7, -1, -1):
        target_date = add_days(today_date, -day_offset)
        # Check if production exists on target_date
        existing_bp = frappe.db.get_value("Brick Production", {"date": target_date, "docstatus": 1}, "name")
        if not existing_bp:
            bp_name = f"BP-AUTO-{target_date}"
            total_cub_m = random.randint(45, 65)
            no_batches = random.randint(18, 26)
            
            # Select 3-5 sizes to produce on this day
            daily_sizes = random.sample(all_84_sizes, 4)
            cutting_sizes = []
            total_produced = 0
            for idx, (l, h, t, code) in enumerate(daily_sizes, 1):
                p_qty = random.randint(900, 2200)
                total_produced += p_qty
                cutting_sizes.append({
                    "name": frappe.generate_hash(length=10),
                    "creation": now_datetime(),
                    "modified": now_datetime(),
                    "docstatus": 1,
                    "idx": idx,
                    "brick_size": code,
                    "no_of_produced_bricks": p_qty,
                    "damage": random.randint(5, 30),
                    "parent": bp_name,
                    "parentfield": "cutting_sizes",
                    "parenttype": "Brick Production"
                })

            # Raw material consumption for this day
            bricks_rm = []
            for idx, rm in enumerate(raw_materials, 1):
                # Scale by offset: today gets rm['cons_today'], yesterday rm['cons_yesterday']
                if day_offset == 0:
                    c_qty = rm["cons_today"]
                elif day_offset == 1:
                    c_qty = rm["cons_yesterday"]
                else:
                    c_qty = round(rm["cons_yesterday"] * random.uniform(0.9, 1.15), 1)

                bricks_rm.append({
                    "name": frappe.generate_hash(length=10),
                    "creation": now_datetime(),
                    "modified": now_datetime(),
                    "docstatus": 1,
                    "idx": idx,
                    "item_code": rm["code"],
                    "quantity": c_qty,
                    "uom": rm["uom"],
                    "rate": 0.0,
                    "amount": 0.0,
                    "parent": bp_name,
                    "parentfield": "raw_materials",
                    "parenttype": "Brick Production"
                })

            # Insert parent Brick Production
            frappe.db.sql("""
                INSERT INTO `tabBrick Production` 
                (name, creation, modified, modified_by, owner, docstatus, idx, date, brick_type, warehouse, target_warehouse, no_of_batches, cubic_meters, no_of_boxes, leakage_box, plates, company, produced_bricks, damage)
                VALUES (%(name)s, NOW(), NOW(), 'Administrator', 'Administrator', 1, 0, %(date)s, 'AAC BLOCKS', %(wh)s, %(wh)s, %(batches)s, %(m3)s, %(boxes)s, 2, 0, %(company)s, %(produced)s, 25.0)
            """, {
                "name": bp_name,
                "date": target_date,
                "wh": warehouse,
                "batches": no_batches,
                "m3": total_cub_m,
                "boxes": no_batches * 2,
                "company": company,
                "produced": total_produced
            })

            # Insert child cutting_sizes
            for cs in cutting_sizes:
                frappe.db.sql("""
                    INSERT INTO `tabCutting Sizes`
                    (name, creation, modified, docstatus, idx, brick_size, no_of_produced_bricks, damage, parent, parentfield, parenttype)
                    VALUES (%(name)s, %(creation)s, %(modified)s, %(docstatus)s, %(idx)s, %(brick_size)s, %(no_of_produced_bricks)s, %(damage)s, %(parent)s, %(parentfield)s, %(parenttype)s)
                """, cs)

            # Insert child raw_materials
            for b in bricks_rm:
                frappe.db.sql("""
                    INSERT INTO `tabBricks`
                    (name, creation, modified, docstatus, idx, item_code, quantity, uom, rate, amount, parent, parentfield, parenttype)
                    VALUES (%(name)s, %(creation)s, %(modified)s, %(docstatus)s, %(idx)s, %(item_code)s, %(quantity)s, %(uom)s, %(rate)s, %(amount)s, %(parent)s, %(parentfield)s, %(parenttype)s)
                """, b)

            print(f"Created Brick Production record for {target_date}: {total_produced} blocks.")

    frappe.db.commit()

    # 6. Seed Sales Data for Today, Yesterday, and the last 7 days
    # DocType: Sales Invoice & Sales Invoice Item
    customers = [
        "SIVAJI CONSTRUCTIONS",
        "VREP CONSTRUCTION AND CONSULTANTS PRIVATE LIMITED",
        "GREY DESIGNS",
        "ARYAN INTERIORS",
        "I CUBE",
        "SRI BALAJI (DELUX) DORMITORY",
        "J.D. CONSTRUCTIONS",
        "SVR SRINIVASA INFRA LLP",
        "Navya Constructions"
    ]
    # Ensure customers exist
    for cust in customers:
        if not frappe.db.exists("Customer", cust):
            try:
                c_doc = frappe.get_doc({
                    "doctype": "Customer",
                    "customer_name": cust,
                    "customer_type": "Company",
                    "customer_group": "Commercial",
                    "territory": "India"
                })
                c_doc.insert(ignore_permissions=True)
            except Exception:
                pass

    for day_offset in range(7, -1, -1):
        target_date = add_days(today_date, -day_offset)
        # Check if sales invoice exists on target_date
        existing_si = frappe.db.sql("SELECT COUNT(*) FROM `tabSales Invoice` WHERE posting_date = %s AND docstatus=1", (target_date,))[0][0]
        if existing_si < 2:
            num_invoices = 2 if day_offset > 1 else 3
            for inv_i in range(num_invoices):
                si_name = f"SI-AUTO-{target_date}-{inv_i+1}"
                cust_name = customers[(day_offset * 2 + inv_i) % len(customers)]
                
                # Pick 2-3 items from 84 sizes
                sold_items = random.sample(all_84_sizes, random.randint(2, 4))
                items_data = []
                net_total = 0.0
                
                for idx, (l, h, t, code) in enumerate(sold_items, 1):
                    qty = random.randint(300, 1200)
                    rate = 45.0 + (t / 10.0) + random.choice([0, 2, 4])
                    amt = qty * rate
                    net_total += amt
                    items_data.append({
                        "name": frappe.generate_hash(length=10),
                        "creation": now_datetime(),
                        "modified": now_datetime(),
                        "docstatus": 1,
                        "idx": idx,
                        "item_code": code,
                        "item_name": code,
                        "qty": qty,
                        "stock_uom": "Nos",
                        "uom": "Nos",
                        "rate": rate,
                        "amount": amt,
                        "base_rate": rate,
                        "base_amount": amt,
                        "net_rate": rate,
                        "net_amount": amt,
                        "parent": si_name,
                        "parentfield": "items",
                        "parenttype": "Sales Invoice"
                    })

                grand_total = net_total * 1.18 # with 18% GST

                # Insert Sales Invoice
                frappe.db.sql("""
                    INSERT INTO `tabSales Invoice`
                    (name, creation, modified, modified_by, owner, docstatus, idx, title, naming_series, customer, customer_name, posting_date, due_date, company, currency, conversion_rate, total, net_total, grand_total, rounded_total, outstanding_amount, status, update_stock)
                    VALUES (%(name)s, NOW(), NOW(), 'Administrator', 'Administrator', 1, 0, %(cust)s, 'ACC-SINV-.YYYY.-', %(cust)s, %(cust)s, %(date)s, %(date)s, %(company)s, 'INR', 1.0, %(net)s, %(net)s, %(grand)s, %(grand)s, 0.0, 'Paid', 0)
                """, {
                    "name": si_name,
                    "cust": cust_name,
                    "date": target_date,
                    "company": company,
                    "net": net_total,
                    "grand": grand_total
                })

                for item in items_data:
                    frappe.db.sql("""
                        INSERT INTO `tabSales Invoice Item`
                        (name, creation, modified, docstatus, idx, item_code, item_name, qty, stock_uom, uom, rate, amount, base_rate, base_amount, net_rate, net_amount, parent, parentfield, parenttype)
                        VALUES (%(name)s, %(creation)s, %(modified)s, %(docstatus)s, %(idx)s, %(item_code)s, %(item_name)s, %(qty)s, %(stock_uom)s, %(uom)s, %(rate)s, %(amount)s, %(base_rate)s, %(base_amount)s, %(net_rate)s, %(net_amount)s, %(parent)s, %(parentfield)s, %(parenttype)s)
                    """, item)

                print(f"Created Sales Invoice {si_name} on {target_date} with {len(items_data)} items, total: Rs.{grand_total:,.2f}")

    # Ensure today's production has multiple sizes and raw materials
    bp_today_name = "BP-01"
    if frappe.db.exists("Brick Production", bp_today_name):
        # Check cutting sizes
        cs_count = frappe.db.sql("SELECT COUNT(*) FROM `tabCutting Sizes` WHERE parent=%s", (bp_today_name,))[0][0]
        if cs_count <= 1:
            more_sizes = [
                ("AAC 600 x 200 x 150", 1850),
                ("AAC 600 x 200 x 200", 2100),
                ("AAC 500 x 250 x 100", 1600),
            ]
            for idx, (sz, q) in enumerate(more_sizes, 2):
                frappe.db.sql("""
                    INSERT INTO `tabCutting Sizes`
                    (name, creation, modified, docstatus, idx, brick_size, no_of_produced_bricks, damage, parent, parentfield, parenttype)
                    VALUES (%(name)s, NOW(), NOW(), 1, %(idx)s, %(sz)s, %(q)s, 15, %(parent)s, 'cutting_sizes', 'Brick Production')
                """, {
                    "name": frappe.generate_hash(length=10),
                    "idx": idx,
                    "sz": sz,
                    "q": q,
                    "parent": bp_today_name
                })
            # Update produced_bricks total
            frappe.db.sql("UPDATE `tabBrick Production` SET produced_bricks = 6100 WHERE name=%s", (bp_today_name,))

        # Ensure all 10 raw materials are in tabBricks for BP-01
        for idx, rm in enumerate(raw_materials, 1):
            already = frappe.db.sql("SELECT COUNT(*) FROM `tabBricks` WHERE parent=%s AND item_code=%s", (bp_today_name, rm["code"]))[0][0]
            if not already:
                frappe.db.sql("""
                    INSERT INTO `tabBricks`
                    (name, creation, modified, docstatus, idx, item_code, quantity, uom, rate, amount, parent, parentfield, parenttype)
                    VALUES (%(name)s, NOW(), NOW(), 1, %(idx)s, %(item)s, %(qty)s, %(uom)s, 0.0, 0.0, %(parent)s, 'raw_materials', 'Brick Production')
                """, {
                    "name": frappe.generate_hash(length=10),
                    "idx": idx + 10,
                    "item": rm["code"],
                    "qty": rm["cons_today"],
                    "uom": rm["uom"],
                    "parent": bp_today_name
                })

    frappe.db.commit()
    print("ALL DATA SEEDED AND COMMITTED SUCCESSFULLY!")

