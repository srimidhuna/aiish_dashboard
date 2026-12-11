import json
import sys
from io import BytesIO
import openpyxl
from openpyxl.styles import Border, Side, PatternFill, Font, Alignment
from openpyxl.chart import PieChart, BarChart, Reference
from openpyxl.chart.label import DataLabelList


def main() -> None:
    d = json.load(sys.stdin)
    wb = openpyxl.Workbook()
    # remove default sheet
    wb.remove(wb.active)

    thin = Side(style="thin", color="000000")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    yellow = PatternFill(start_color="FFFF00", end_color="FFFF00", fill_type="solid")
    bold = Font(bold=True)

    def style_range(ws, r1, c1, r2, c2):
        for r in range(r1, r2 + 1):
            for c in range(c1, c2 + 1):
                ws.cell(r, c).border = border

    def configure_bar(chart: BarChart):
        chart.dataLabels = DataLabelList()
        chart.dataLabels.showVal = True
        chart.dataLabels.showCatName = False
        chart.dataLabels.showSerName = False
        chart.dataLabels.showLegendKey = False
        chart.dataLabels.showPercent = False
        chart.x_axis.delete = False
        chart.y_axis.delete = False

    # ── 1. Across centres ────────────────────────────────────────────────────
    s1 = wb.create_sheet("Across centres ")
    s1["C2"] = "Frequency"
    s1["D2"] = "Percent"
    for idx, row in enumerate(d["acrossCentres"]):
        r = 3 + idx
        s1.cell(r, 2, row["label"])
        c_cnt = s1.cell(r, 3, row["count"])
        c_cnt.number_format = "###0"
        c_pct = s1.cell(r, 4, row["percent"])
        c_pct.number_format = "###0.0"
    s1.merge_cells("A2:B2")
    s1["A7"] = "Valid"
    s1.merge_cells("A7:D8")
    style_range(s1, 2, 1, 5, 4)
    s1.column_dimensions["B"].width = 14
    s1.column_dimensions["C"].width = 12
    s1.column_dimensions["D"].width = 12

    pie1 = PieChart()
    pie1.title = "Newborns screened across centres"
    pie1.add_data(Reference(s1, min_col=3, min_row=2, max_row=5), titles_from_data=True)
    pie1.set_categories(Reference(s1, min_col=2, min_row=3, max_row=5))
    pie1.legend.position = "b"
    pie1.dataLabels = DataLabelList()
    pie1.dataLabels.showPercent = True
    pie1.dataLabels.showVal = False
    pie1.dataLabels.showCatName = False
    pie1.width = 16
    pie1.height = 11
    s1.add_chart(pie1, "E2")

    # ── 2. Age ───────────────────────────────────────────────────────────────
    s2 = wb.create_sheet("Age")
    s2.merge_cells("A1:B1")
    s2["C1"] = "Months"
    s2["D1"] = "Number of newborns"
    s2["E1"] = "Percent"
    for idx, row in enumerate(d["age"]):
        r = 2 + idx
        s2.cell(r, 3, row["label"])
        c1 = s2.cell(r, 4, row["count"])
        c1.number_format = "###0"
        c2 = s2.cell(r, 5, row["percent"])
        c2.number_format = "###0.0"
    s2["C8"] = "Total"
    s2.cell(8, 4, d["ageTotal"]).number_format = "###0"
    s2.cell(8, 5, 100.0 if d["ageTotal"] > 0 else 0.0).number_format = "###0.0"
    style_range(s2, 1, 3, 8, 5)
    s2.column_dimensions["C"].width = 16
    s2.column_dimensions["D"].width = 20
    s2.column_dimensions["E"].width = 12

    bar2 = BarChart()
    bar2.type = "col"
    bar2.title = "Age of newborns when screened"
    bar2.add_data(Reference(s2, min_col=4, min_row=1, max_row=7), titles_from_data=True)
    bar2.set_categories(Reference(s2, min_col=3, min_row=2, max_row=7))
    bar2.legend = None
    bar2.dataLabels = DataLabelList()
    bar2.dataLabels.showVal = True
    bar2.dataLabels.showCatName = False
    bar2.dataLabels.showSerName = False
    bar2.dataLabels.showLegendKey = False
    bar2.dataLabels.showPercent = False
    bar2.x_axis.delete = False
    bar2.y_axis.delete = False
    bar2.width = 16
    bar2.height = 10
    s2.add_chart(bar2, "F6")

    # ── 3. socio demographic ─────────────────────────────────────────────────
    s3 = wb.create_sheet("socio demographic")
    s3.merge_cells("B1:C1")
    s3["B1"] = "Socio demographic"
    for idx, row in enumerate(d["socioDemographic"]["overall"]):
        r = 2 + idx
        s3.cell(r, 2, row["label"])
        s3.cell(r, 3, row["count"]).number_format = "###0"
        s3.cell(r, 4, row["percent"]).number_format = "###0.0"
    s3["C15"] = "Pass"
    s3["D15"] = "Refer"
    pr_rows = d["socioDemographic"]["passRefer"]
    for idx, row in enumerate(pr_rows):
        r = 16 + idx
        s3.cell(r, 1, row["group"])
        s3.cell(r, 2, row["label"])
        s3.cell(r, 3, row["pass"]).number_format = "###0"
        s3.cell(r, 4, row["refer"]).number_format = "###0"
    s3.column_dimensions["A"].width = 22
    s3.column_dimensions["B"].width = 22

    n_overall = len(d["socioDemographic"]["overall"])
    if n_overall > 0:
        bar3a = BarChart()
        bar3a.title = "Socio demographic Profile"
        bar3a.add_data(Reference(s3, min_col=3, min_row=1, max_row=1 + n_overall), titles_from_data=True)
        bar3a.set_categories(Reference(s3, min_col=2, min_row=2, max_row=1 + n_overall))
        configure_bar(bar3a)
        bar3a.width = 18
        bar3a.height = 10
        s3.add_chart(bar3a, "F2")

    if len(pr_rows) > 0:
        bar3b = BarChart()
        bar3b.title = "Pass vs Refer by Socio-demographic"
        bar3b.add_data(Reference(s3, min_col=3, max_col=4, min_row=15, max_row=15 + len(pr_rows)), titles_from_data=True)
        bar3b.set_categories(Reference(s3, min_col=2, min_row=16, max_row=15 + len(pr_rows)))
        configure_bar(bar3b)
        bar3b.width = 18
        bar3b.height = 11
        s3.add_chart(bar3b, "F24")

    # ── 4. hrr ───────────────────────────────────────────────────────────────
    s4 = wb.create_sheet("hrr")
    s4["B1"] = "Number of newborns"
    s4["C1"] = "Percent"
    for idx, row in enumerate(d["hrr"]["overall"]):
        r = 2 + idx
        s4.cell(r, 1, row["label"])
        s4.cell(r, 2, row["count"]).number_format = "###0"
        s4.cell(r, 3, row["percent"]).number_format = "###0.0"
    s4["B16"] = "Pass"
    s4["C16"] = "Refer"
    for idx, row in enumerate(d["hrr"]["passRefer"]):
        r = 17 + idx
        s4.cell(r, 1, row["label"])
        s4.cell(r, 2, row["pass"]).number_format = "###0"
        s4.cell(r, 3, row["refer"]).number_format = "###0"
    s4["A21"] = "Total"
    s4.cell(21, 2, d["hrr"]["totalPass"]).number_format = "###0"
    s4.cell(21, 3, d["hrr"]["totalRefer"]).number_format = "###0"
    s4.column_dimensions["A"].width = 24

    bar4a = BarChart()
    bar4a.title = "High Risk Register (HRR)"
    bar4a.add_data(Reference(s4, min_col=2, min_row=1, max_row=5), titles_from_data=True)
    bar4a.set_categories(Reference(s4, min_col=1, min_row=2, max_row=5))
    configure_bar(bar4a)
    bar4a.width = 16
    bar4a.height = 9
    s4.add_chart(bar4a, "E1")

    bar4b = BarChart()
    bar4b.title = "Screening results across high risk rates"
    bar4b.add_data(Reference(s4, min_col=2, max_col=3, min_row=16, max_row=20), titles_from_data=True)
    bar4b.set_categories(Reference(s4, min_col=1, min_row=17, max_row=20))
    configure_bar(bar4b)
    bar4b.width = 16
    bar4b.height = 9
    s4.add_chart(bar4b, "E21")

    # ── 5. separate hrr ──────────────────────────────────────────────────────
    s5 = wb.create_sheet("separate hrr")
    s5["A2"] = "Consanguinity"
    for idx, row in enumerate(d["separateHrr"]["consanguinity"]):
        r = 2 + idx
        s5.cell(r, 2, row["label"])
        s5.cell(r, 3, row["pass"])
        s5.cell(r, 4, row["refer"])
    s5["A6"] = "Total"
    s5["C6"] = "=SUM(C3:C5)"
    s5["D6"] = "=SUM(D3:D5)"

    for idx, row in enumerate(d["separateHrr"]["summary"]):
        r = 2 + idx
        s5.cell(r, 6, row["label"]).fill = yellow
        s5.cell(r, 7, row["pass"]).fill = yellow
        s5.cell(r, 8, row["refer"]).fill = yellow

    s5["G7"] = "Prenatal HRI"
    s5["H7"] = "Pass"
    s5["I7"] = "Refer"
    prenatal = d["separateHrr"]["prenatal"]
    for idx, row in enumerate(prenatal):
        r = 8 + idx
        s5.cell(r, 7, row["label"])
        s5.cell(r, 8, row["pass"])
        s5.cell(r, 9, row["refer"])
    if prenatal:
        b5a = BarChart()
        b5a.title = "Prenatal high-risk indicators"
        b5a.add_data(Reference(s5, min_col=8, max_col=9, min_row=7, max_row=7 + len(prenatal)), titles_from_data=True)
        b5a.set_categories(Reference(s5, min_col=7, min_row=8, max_row=7 + len(prenatal)))
        configure_bar(b5a)
        b5a.width = 16
        b5a.height = 9
        s5.add_chart(b5a, "K2")

    natal_start = 8 + len(prenatal) + 2
    s5.cell(natal_start, 7, "Natal HRI")
    s5.cell(natal_start, 8, "Pass")
    s5.cell(natal_start, 9, "Refer")
    natal = d["separateHrr"]["natal"]
    for idx, row in enumerate(natal):
        r = natal_start + 1 + idx
        s5.cell(r, 7, row["label"])
        s5.cell(r, 8, row["pass"])
        s5.cell(r, 9, row["refer"])
    if natal:
        b5b = BarChart()
        b5b.title = "Natal HRI"
        b5b.add_data(Reference(s5, min_col=8, max_col=9, min_row=natal_start, max_row=natal_start + len(natal)), titles_from_data=True)
        b5b.set_categories(Reference(s5, min_col=7, min_row=natal_start + 1, max_row=natal_start + len(natal)))
        configure_bar(b5b)
        b5b.width = 16
        b5b.height = 8
        s5.add_chart(b5b, f"K{max(natal_start, 22)}")

    post_start = natal_start + len(natal) + 3
    s5.cell(post_start, 7, "Post-natal HRI")
    s5.cell(post_start, 8, "Pass")
    s5.cell(post_start, 9, "Refer")
    postnatal = d["separateHrr"]["postnatal"]
    for idx, row in enumerate(postnatal):
        r = post_start + 1 + idx
        s5.cell(r, 7, row["label"])
        s5.cell(r, 8, row["pass"])
        s5.cell(r, 9, row["refer"])
    if postnatal:
        b5c = BarChart()
        b5c.title = "Post-natal HRI"
        b5c.add_data(Reference(s5, min_col=8, max_col=9, min_row=post_start, max_row=post_start + len(postnatal)), titles_from_data=True)
        b5c.set_categories(Reference(s5, min_col=7, min_row=post_start + 1, max_row=post_start + len(postnatal)))
        configure_bar(b5c)
        b5c.width = 16
        b5c.height = 8
        s5.add_chart(b5c, f"K{max(post_start, 42)}")

    s5.column_dimensions["B"].width = 24
    s5.column_dimensions["G"].width = 36

    # ── 6. ear specific ──────────────────────────────────────────────────────
    s6 = wb.create_sheet("ear specific")
    ear_blocks = [
        ("OAE RIGHT", 1, d["earSpecific"]["oaeRight"]),
        ("OAE LEFT", 6, d["earSpecific"]["oaeLeft"]),
        ("AABR R", 11, d["earSpecific"]["aabrRight"]),
        ("AABR L", 16, d["earSpecific"]["aabrLeft"]),
    ]
    for title, start_row, rows in ear_blocks:
        s6.cell(start_row, 1, title).font = bold
        if start_row == 1:
            s6.cell(1, 2, "No. newborns")
        for idx, row in enumerate(rows):
            r = start_row + 1 + idx
            s6.cell(r, 1, row["label"])
            s6.cell(r, 2, row["count"]).number_format = "###0"
            s6.cell(r, 3, row["percent"]).number_format = "###0.0"
    s6["A21"] = "Total"
    s6.cell(21, 2, d["earSpecific"]["totalScreened"]).number_format = "###0"
    s6.cell(21, 3, 100.0 if d["earSpecific"]["totalScreened"] > 0 else 0.0).number_format = "###0.0"

    for header_row, rows in [(2, d["earSpecific"]["oaeSummary"]), (17, d["earSpecific"]["aabrSummary"])]:
        s6.cell(header_row, 8, "Ear")
        s6.cell(header_row, 9, "Pass")
        s6.cell(header_row, 10, "Refer")
        s6.cell(header_row, 11, "CNT")
        s6.cell(header_row, 12, "Not done")
        for idx, row in enumerate(rows):
            r = header_row + 1 + idx
            s6.cell(r, 8, row["label"])
            s6.cell(r, 9, row["pass"]).number_format = "###0"
            s6.cell(r, 10, row["refer"]).number_format = "###0"
            s6.cell(r, 11, row["cnt"]).number_format = "###0"
            s6.cell(r, 12, row["notDone"]).number_format = "###0"

    bar6a = BarChart()
    bar6a.title = "OAE Ear-Specific"
    bar6a.add_data(Reference(s6, min_col=9, max_col=12, min_row=2, max_row=4), titles_from_data=True)
    bar6a.set_categories(Reference(s6, min_col=8, min_row=3, max_row=4))
    configure_bar(bar6a)
    bar6a.width = 15
    bar6a.height = 8
    s6.add_chart(bar6a, "N1")

    bar6b = BarChart()
    bar6b.title = "AABR Ear-Specific"
    bar6b.add_data(Reference(s6, min_col=9, max_col=12, min_row=17, max_row=19), titles_from_data=True)
    bar6b.set_categories(Reference(s6, min_col=8, min_row=18, max_row=19))
    configure_bar(bar6b)
    bar6b.width = 15
    bar6b.height = 8
    s6.add_chart(bar6b, "N19")

    s6.column_dimensions["A"].width = 16
    s6.column_dimensions["H"].width = 18

    # ── 7. followup type ─────────────────────────────────────────────────────
    s7 = wb.create_sheet("followup type")
    s7["B1"] = "Count"
    s7["C1"] = "Percent"
    for idx, row in enumerate(d["followupType"]["types"]):
        r = 2 + idx
        s7.cell(r, 1, row["label"])
        s7.cell(r, 2, row["count"]).number_format = "###0"
        s7.cell(r, 3, row["percent"]).number_format = "###0.0"

    s7["B9"] = "Count"
    s7["C9"] = "Percent"
    for idx, row in enumerate(d["followupType"]["outcomes"]):
        r = 10 + idx
        s7.cell(r, 1, row["label"])
        s7.cell(r, 2, row["count"]).number_format = "###0"
        s7.cell(r, 3, row["percent"]).number_format = "###0.0"

    pie7a = PieChart()
    pie7a.title = "Follow-up Type"
    pie7a.add_data(Reference(s7, min_col=2, min_row=1, max_row=4), titles_from_data=True)
    pie7a.set_categories(Reference(s7, min_col=1, min_row=2, max_row=4))
    pie7a.dataLabels = DataLabelList()
    pie7a.dataLabels.showPercent = True
    pie7a.width = 14
    pie7a.height = 9
    s7.add_chart(pie7a, "E1")

    pie7b = PieChart()
    pie7b.title = "Screening Outcome"
    pie7b.add_data(Reference(s7, min_col=2, min_row=9, max_row=11), titles_from_data=True)
    pie7b.set_categories(Reference(s7, min_col=1, min_row=10, max_row=11))
    pie7b.dataLabels = DataLabelList()
    pie7b.dataLabels.showPercent = True
    pie7b.width = 14
    pie7b.height = 9
    s7.add_chart(pie7b, "E21")

    s7.column_dimensions["A"].width = 22

    # ── 8. HRR refer ─────────────────────────────────────────────────────────
    s8 = wb.create_sheet("HRR refer")
    s8["C1"] = "Refer"
    hrr_refer = d["hrrRefer"]
    for idx, row in enumerate(hrr_refer):
        r = 2 + idx
        c_lbl = s8.cell(r, 2, row["label"])
        c_val = s8.cell(r, 3, row["refer"])
        c_val.number_format = "###0"
        if row.get("highlight"):
            c_lbl.fill = yellow
            c_val.fill = yellow
    s8.column_dimensions["B"].width = 42

    if hrr_refer:
        bar8 = BarChart()
        bar8.type = "bar"
        bar8.grouping = "clustered"
        bar8.title = "Refer"
        bar8.add_data(Reference(s8, min_col=3, min_row=1, max_row=1 + len(hrr_refer)), titles_from_data=True)
        bar8.set_categories(Reference(s8, min_col=2, min_row=2, max_row=1 + len(hrr_refer)))
        bar8.legend = None
        bar8.varyColors = False
        if bar8.series:
            bar8.series[0].graphicalProperties.solidFill = "4F9FC2"
        bar8.dataLabels = DataLabelList()
        bar8.dataLabels.showVal = True
        bar8.dataLabels.showCatName = False
        bar8.dataLabels.showSerName = False
        bar8.dataLabels.showLegendKey = False
        bar8.dataLabels.showPercent = False
        bar8.x_axis.delete = False
        bar8.y_axis.delete = False
        bar8.x_axis.scaling.orientation = "maxMin"
        bar8.width = 22
        bar8.height = max(16, len(hrr_refer) * 1.1)
        s8.add_chart(bar8, "F1")

    buf = BytesIO()
    wb.save(buf)
    sys.stdout.buffer.write(buf.getvalue())


if __name__ == "__main__":
    main()
