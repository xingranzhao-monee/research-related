(() => {
  "use strict";

  const data = window.OECD_DATA;
  if (!data) return;

  const colors = {
    IDN: "#003A8C",
    MYS: "#0860E8",
    PHL: "#3296CB",
    SGP: "#8264B4",
    THA: "#E55A24",
    VNM: "#ECA222",
  };
  const fmt = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 1 });
  const fmtSmall = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });
  const amount = n => n > 0 && n < 1 ? fmtSmall.format(n) : fmt.format(n);
  const sum = a => a.reduce((x, y) => x + y, 0);
  const totals = data.countries.map(country => data.series[country.code].map(sum));
  const annual = data.years.map((_, i) => sum(totals.map(row => row[i])));
  const countryName = Object.fromEntries(data.countries.map(c => [c.code, c.name]));
  const $ = selector => document.querySelector(selector);
  let focusedCountry = null;
  let pinned = false;

  function axisStep(maximum) {
    const raw = maximum / 4;
    const magnitude = 10 ** Math.floor(Math.log10(raw));
    const scaled = raw / magnitude;
    return (scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 2.5 ? 2.5 : scaled <= 5 ? 5 : 10) * magnitude;
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  function chartFrame(stage, svg, chartType) {
    stage.innerHTML = `${svg}<div class="trend-legend" aria-label="选择国别以突出两张图中的对应数据"></div><div class="trend-tooltip" role="status" aria-live="polite"></div>`;
    const tooltip = stage.querySelector(".trend-tooltip");
    const marks = stage.querySelectorAll("[data-country][data-year]");

    function show(mark, isClick) {
      if (pinned && !isClick) return;
      const country = mark.dataset.country;
      const year = Number(mark.dataset.year);
      const i = data.years.indexOf(year);
      const c = data.countries.findIndex(item => item.code === country);
      const value = totals[c][i];
      const share = 100 * value / annual[i];
      tooltip.innerHTML = `<strong>${year} 年 · ${escapeHTML(countryName[country])}</strong><span>总产出 ${amount(value)} 亿美元</span><span>占六国合计 ${fmt.format(share)}%</span>`;
      tooltip.classList.add("visible");
      const markBox = mark.getBoundingClientRect();
      const stageBox = stage.getBoundingClientRect();
      const tx = markBox.left + markBox.width / 2 - stageBox.left;
      const ty = markBox.top - stageBox.top;
      tooltip.style.left = `${Math.max(8, Math.min(stage.clientWidth - tooltip.offsetWidth - 8, tx + 12))}px`;
      tooltip.style.top = `${Math.max(8, Math.min(stage.clientHeight - tooltip.offsetHeight - 8, ty - tooltip.offsetHeight - 12))}px`;
      if (isClick) pinned = true;
    }

    marks.forEach(mark => {
      mark.addEventListener("mouseenter", () => show(mark, false));
      mark.addEventListener("focus", () => show(mark, false));
      mark.addEventListener("click", () => show(mark, true));
      mark.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          show(mark, true);
        }
      });
    });
    stage.addEventListener("mouseleave", () => {
      if (!pinned) tooltip.classList.remove("visible");
    });
    stage.addEventListener("focusout", event => {
      if (!stage.contains(event.relatedTarget) && !pinned) tooltip.classList.remove("visible");
    });
    stage.dataset.chart = chartType;
  }

  function shareChart() {
    const stage = $("#share-trend-chart");
    const W = 1120, H = 370, left = 58, right = 18, top = 70, bottom = 54;
    const plotW = W - left - right, plotH = H - top - bottom;
    const dx = plotW / data.years.length, barW = Math.min(31, dx * .71);
    const y = share => top + plotH * (1 - share / 100);
    const bits = [`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="六国总产出国别占比，2000 至 2023 年每年一根堆叠柱">`];
    for (const tick of [0, 25, 50, 75, 100]) {
      const yy = y(tick);
      bits.push(`<line class="trend-gridline" x1="${left}" x2="${W - right}" y1="${yy}" y2="${yy}"/><text class="trend-axis-label" x="${left - 11}" y="${yy + 5}" text-anchor="end">${tick}%</text>`);
    }
    data.years.forEach((year, i) => {
      const x = left + dx * (i + .5) - barW / 2;
      let base = 0;
      data.countries.forEach((country, c) => {
        const share = totals[c][i] / annual[i] * 100;
        const yy = y(base + share);
        const hh = Math.max(share / 100 * plotH, .15);
        const dimmed = focusedCountry && focusedCountry !== country.code;
        bits.push(`<rect class="trend-mark${dimmed ? " is-dim" : ""}" x="${x.toFixed(2)}" y="${yy.toFixed(2)}" width="${barW.toFixed(2)}" height="${hh.toFixed(2)}" fill="${colors[country.code]}" data-country="${country.code}" data-year="${year}" tabindex="0" role="button" aria-label="${year} 年${country.name}占比 ${fmt.format(share)}%，总产出 ${amount(totals[c][i])} 亿美元"><title>${year} 年 · ${country.name} · ${fmt.format(share)}% · ${amount(totals[c][i])} 亿美元</title></rect>`);
        base += share;
      });
      if (i % 2 === 0 || i === data.years.length - 1) {
        bits.push(`<text class="trend-axis-label" x="${(x + barW / 2).toFixed(2)}" y="${H - 20}" text-anchor="middle">${year}</text>`);
      }
    });
    bits.push("</svg>");
    chartFrame(stage, bits.join(""), "share");
  }

  function amountChart() {
    const stage = $("#amount-trend-chart");
    const W = 1120, H = 370, left = 58, right = 20, top = 70, bottom = 54;
    const plotW = W - left - right, plotH = H - top - bottom;
    const step = axisStep(Math.max(...totals.flat()));
    const ceiling = Math.ceil(Math.max(...totals.flat()) / step) * step;
    const x = i => left + i * plotW / (data.years.length - 1);
    const y = value => top + plotH * (1 - value / ceiling);
    const bits = [`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="六国年度总产出金额折线图，2000 至 2023 年，单位亿美元">`];
    for (let tick = 0; tick <= ceiling + step / 100; tick += step) {
      const yy = y(tick);
      bits.push(`<line class="trend-gridline" x1="${left}" x2="${W - right}" y1="${yy}" y2="${yy}"/><text class="trend-axis-label" x="${left - 11}" y="${yy + 5}" text-anchor="end">${fmt.format(tick)}</text>`);
    }
    for (const i of [0, 5, 10, 15, 20, 23]) {
      bits.push(`<text class="trend-axis-label" x="${x(i)}" y="${H - 20}" text-anchor="middle">${data.years[i]}</text>`);
    }
    data.countries.forEach((country, c) => {
      const dimmed = focusedCountry && focusedCountry !== country.code;
      const points = totals[c].map((value, i) => `${x(i).toFixed(2)},${y(value).toFixed(2)}`).join(" ");
      bits.push(`<polyline class="trend-line${dimmed ? " is-dim" : ""}" points="${points}" stroke="${colors[country.code]}"/>`);
      totals[c].forEach((value, i) => {
        bits.push(`<circle class="trend-dot${dimmed ? " is-dim" : ""}" cx="${x(i).toFixed(2)}" cy="${y(value).toFixed(2)}" r="5" fill="${colors[country.code]}" data-country="${country.code}" data-year="${data.years[i]}" tabindex="0" role="button" aria-label="${data.years[i]} 年${country.name}总产出 ${amount(value)} 亿美元，占六国合计 ${fmt.format(100 * value / annual[i])}%"><title>${data.years[i]} 年 · ${country.name} · ${amount(value)} 亿美元</title></circle>`);
      });
    });
    bits.push("</svg>");
    chartFrame(stage, bits.join(""), "amount");
  }

  function legend() {
    document.querySelectorAll(".trend-stage .trend-legend").forEach(holder => {
      holder.replaceChildren();
      data.countries.forEach(country => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "trend-legend-button";
        button.setAttribute("aria-pressed", String(focusedCountry === country.code));
        button.innerHTML = `<span style="background:${colors[country.code]}"></span>${country.name}`;
        button.addEventListener("click", () => {
          focusedCountry = focusedCountry === country.code ? null : country.code;
          pinned = false;
          shareChart();
          amountChart();
          legend();
          [...document.querySelectorAll(".trend-stage .trend-legend-button")].find(el => el.textContent === country.name)?.focus();
        });
        holder.append(button);
      });
    });
  }

  function renderTopThree(year) {
    const i = data.years.indexOf(year);
    const holder = $("#top-three-grid");
    const displayOrder = ["IDN", "VNM", "MYS", "THA", "PHL", "SGP"];
    holder.innerHTML = displayOrder.map(code => {
      const country = data.countries.find(item => item.code === code);
      const values = data.series[country.code][i];
      const total = sum(values);
      const ordered = values.map((value, index) => ({ value, index })).sort((a, b) => b.value - a.value || a.index - b.index).slice(0, 3);
      return `<article class="top-three-card"><div class="top-three-card-head"><h4>${escapeHTML(country.name)}</h4><span>合计 ${amount(total)} 亿美元</span></div><ol>${ordered.map(({ value, index }, rank) => `<li><span class="top-three-rank">${rank + 1}</span><span class="top-three-name">${escapeHTML(data.groups[index].name)}</span><strong>${amount(value)} <small>亿</small></strong><em>${fmt.format(100 * value / total)}%</em></li>`).join("")}</ol></article>`;
    }).join("");
  }

  const yearSelect = $("#top3-year");
  data.years.slice().reverse().forEach(year => yearSelect.add(new Option(String(year), String(year))));
  yearSelect.value = "2023";
  yearSelect.addEventListener("change", () => renderTopThree(Number(yearSelect.value)));
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    pinned = false;
    document.querySelectorAll(".trend-tooltip").forEach(tip => tip.classList.remove("visible"));
  });
  shareChart();
  amountChart();
  legend();
  renderTopThree(2023);
})();
