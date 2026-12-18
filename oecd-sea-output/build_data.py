"""Build the browser-local chart dataset from OECD's bilateral output matrix."""

import csv
import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT
SOURCE = ROOT / "aamne-bilateral-output.csv"
COUNTRIES = [
    ("IDN", "印度尼西亚"),
    ("MYS", "马来西亚"),
    ("PHL", "菲律宾"),
    ("SGP", "新加坡"),
    ("THA", "泰国"),
    ("VNM", "越南"),
]
GROUPS = [
    {"name": "制造业", "color": "#0655D6"},
    {"name": "农业、采矿及公用事业", "color": "#72A7F6"},
    {"name": "金融保险", "color": "#F45A16"},
    {"name": "批发零售", "color": "#FF9A26"},
    {"name": "建筑业", "color": "#002B73"},
    {"name": "信息通信", "color": "#238DCE"},
    {"name": "运输仓储", "color": "#D74216"},
    {"name": "专业及商务服务", "color": "#6C54B5"},
    {"name": "住宿餐饮", "color": "#F4C44E"},
    {"name": "房地产业", "color": "#9A76DC"},
    {"name": "公共及其他服务", "color": "#9AABC6"},
]


def group_index(code):
    if code.startswith("C"):
        return 0
    if code.startswith(("A", "B", "D")):
        return 1
    if code.startswith("K"):
        return 2
    if code.startswith("G"):
        return 3
    if code.startswith("F"):
        return 4
    if code.startswith("J"):
        return 5
    if code.startswith("H"):
        return 6
    if code.startswith(("M", "N")):
        return 7
    if code.startswith("I"):
        return 8
    if code.startswith("L"):
        return 9
    if code.startswith(("O", "P", "Q", "R", "S", "T")):
        return 10
    raise ValueError(f"Unmapped OECD ISIC code: {code}")


def main():
    years = list(range(2000, 2024))
    host_codes = {c for c, _ in COUNTRIES}
    values = defaultdict(float)
    counts = defaultdict(int)
    industry_codes = set()
    with SOURCE.open(encoding="utf-8-sig", newline="") as file:
        for row in csv.DictReader(file):
            host = row["cou"]
            year = int(row["year"])
            if host not in host_codes or year not in years:
                continue
            code = row["isic"]
            industry_codes.add(code)
            values[(host, year, group_index(code))] += float(row["CHN"]) / 100
            counts[(host, year)] += 1

    assert len(industry_codes) == 41
    assert all(counts[(host, year)] == 41 for host in host_codes for year in years)
    series = {}
    for host, _ in COUNTRIES:
        series[host] = [
            [round(values[(host, year, group)], 8) for group in range(len(GROUPS))]
            for year in years
        ]
    series["ALL"] = [
        [round(sum(values[(host, year, group)] for host in host_codes), 8)
         for group in range(len(GROUPS))]
        for year in years
    ]
    total_2023 = sum(series["ALL"][-1])
    assert abs(total_2023 - 1475.00002) < 0.01, total_2023
    for index, year in enumerate(years):
        assert all(
            abs(series["ALL"][index][group] - sum(series[h][index][group] for h in host_codes)) < 0.00001
            for group in range(len(GROUPS))
        ), year

    data = {
        "years": years,
        "countries": [{"code": code, "name": name} for code, name in COUNTRIES],
        "groups": [
            {**group, "codes": sorted(code for code in industry_codes if group_index(code) == index)}
            for index, group in enumerate(GROUPS)
        ],
        "series": series,
        "unit": "亿美元",
        "source": "OECD Analytical AMNE 2026, AAMNE_bilateral_output",
    }
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "data.js").write_text(
        "window.OECD_DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    print("years", len(years), "industries", len(industry_codes), "2023 total", round(total_2023, 2))


if __name__ == "__main__":
    main()
