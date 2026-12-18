# 中国出海企业在东南亚六国的总产出

交互式研究页面：展示 OECD Analytical AMNE 2026 版中，中国大陆最终控股企业在印尼、马来西亚、菲律宾、新加坡、泰国、越南的年度总产出与行业结构（2000—2023 年）。页面包含指标解释、交易额量级参考、六国总览、六国分国图表与来源链接。

## 更新页面

- `index.html`：文案与页面结构。
- `styles.css`：视觉样式。
- `app.js`：图表及交互。
- `data.js`：由 OECD 原始 CSV 生成的图表数据。

本项目位于仓库的 `oecd-sea-output/` 目录。提交到 `main` 后，GitHub Pages 会更新[项目页面](https://xingranzhao-monee.github.io/research-related/oecd-sea-output/)；[仓库首页](https://xingranzhao-monee.github.io/research-related/)是全部研究的目录。

## 数据来源与重建

- [OECD 数据集说明](https://www.oecd.org/en/data/datasets/global-value-chain-data-across-trade-multinationals-and-services.html)
- [OECD 双边产出 CSV](https://www.oecd.org/content/dam/oecd/en/data/datasets/global-value-chain-data-across-trade-multinationals-and-services/analytical-amne/2026/aamne-bilateral-output.csv)
- [OECD Read Me](https://www.oecd.org/content/dam/oecd/en/data/datasets/global-value-chain-data-across-trade-multinationals-and-services/analytical-amne/2026/readme-aamne.xlsx)

如需重建 `data.js`，将原始 CSV 保存到本项目目录，文件名为 `aamne-bilateral-output.csv`，然后在该目录运行 `python3 build_data.py`。脚本选取六国、2000—2023 年、41 个行业及 `CHN` 列，将百万美元换算为亿美元，再归并为 11 组行业。原始 CSV 不提交到仓库；页面所需的生成结果已包含在 `data.js`。

**使用边界：**总产出不是收款交易额；页面对交易额“千亿美元量级”的判断仅供内部讨论，不是 OECD 发布的交易额统计。
