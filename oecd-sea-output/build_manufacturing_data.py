"""Build the manufacturing drilldown from OECD's bilateral output CSV.

Usage: python3 build_manufacturing_data.py /path/to/aamne-bilateral-output.csv
"""
import csv
import json
import sys
from pathlib import Path

COUNTRIES = ("IDN", "VNM", "MYS", "THA", "PHL", "SGP")
YEARS = tuple(range(2000, 2024))
INDUSTRIES = (
    ("C10T12", "食品、饮料及烟草"),
    ("C13T15", "纺织、服装及皮革"),
    ("C16", "木材及木制品"),
    ("C17T18", "造纸及印刷"),
    ("C19", "焦炭及精炼石油"),
    ("C20", "化学品"),
    ("C21", "医药产品"),
    ("C22", "橡胶及塑料制品"),
    ("C23", "其他非金属矿物制品"),
    ("C24", "基本金属"),
    ("C25", "金属制品"),
    ("C26", "计算机、电子及光学产品"),
    ("C27", "电气设备"),
    ("C28", "机械设备"),
    ("C29", "汽车、挂车及半挂车"),
    ("C30", "其他运输设备"),
    ("C31T33", "其他制造业及设备维修安装"),
)


def main(source):
    codes = {code for code, _ in INDUSTRIES}
    values = {}
    with open(source, newline="", encoding="utf-8-sig") as handle:
        for row in csv.DictReader(handle):
            country, code = row["cou"], row["isic"]
            year = int(row["year"])
            if country in COUNTRIES and year in YEARS and code in codes:
                key = (country, year, code)
                assert key not in values, key
                values[key] = float(row["CHN"]) / 100  # million to hundred million USD
    assert len(values) == len(COUNTRIES) * len(YEARS) * len(INDUSTRIES)
    payload = {
        "years": YEARS,
        "countries": COUNTRIES,
        "industries": [{"code": code, "name": name} for code, name in INDUSTRIES],
        "series": {
            country: [[round(values[(country, year, code)], 8) for code, _ in INDUSTRIES] for year in YEARS]
            for country in COUNTRIES
        },
    }
    target = Path(__file__).with_name("manufacturing-data.js")
    target.write_text("window.MANUFACTURING_DATA = " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    print(target, len(values), "observations")


if __name__ == "__main__":
    main(sys.argv[1])
