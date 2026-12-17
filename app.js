(() => {
  "use strict";

  const data = window.OECD_DATA;
  if (!data) {
    document.querySelectorAll(".chart-stage").forEach(el => {
      el.textContent = "图表数据未加载。请确认 data.js 与此 HTML 位于同一文件夹。";
    });
    return;
  }

  const names = Object.fromEntries(data.countries.map(country => [country.code, country.name]));
  names.ALL = "六国合计";
  const views = {
    overview: { code: "ALL", year: 2023, focus: null, pinned: false },
    country: { code: "IDN", year: 2023, focus: null, pinned: false },
  };
  const shareColors = ["#002B73", "#0759F6", "#79A9F5", "#9DB4D8", "#FF5A12", "#FF9A26"];
  const shortCountryNames = { IDN: "印尼", MYS: "马来西亚", PHL: "菲律宾", SGP: "新加坡", THA: "泰国", VNM: "越南" };
  let shareSelectedCode = "IDN";
  const fmt = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 1 });
  const fmt2 = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });
  const $ = selector => document.querySelector(selector);
  const sums = rows => rows.map(row => row.reduce((a, b) => a + b, 0));
  const amount = value => value > 0 && value < 1 ? fmt2.format(value) : fmt.format(value);
  const pct = (value, total) => total ? `${fmt.format(value / total * 100)}%` : "0%";

  function axisStep(maximum) {
    const raw = maximum / 4;
    const magnitude = 10 ** Math.floor(Math.log10(raw));
    const fraction = raw / magnitude;
    const step = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
    return step * magnitude;
  }

  function makeChart(viewName) {
    const state = views[viewName];
    const stage = $(`#${viewName === "overview" ? "overview-chart" : "country-chart"}`);
    const legend = $(`#${viewName === "overview" ? "overview-legend" : "country-legend"}`);
    const rows = data.series[state.code];
    const totals = sums(rows);
    const step = axisStep(Math.max(...totals));
    const ceiling = Math.ceil(Math.max(...totals) / step) * step;
    const W = 1200, H = 405, left = 74, right = 22, top = 39, bottom = 62;
    const plotW = W - left - right, plotH = H - top - bottom;
    const xStep = plotW / data.years.length, barW = Math.min(32, xStep * .76);
    const yPos = value => top + plotH - value / ceiling * plotH;
    const bits = [`<svg class="chart-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="${names[state.code]} 2000 至 2023 年总产出，按行业堆叠">`];

    for (let tick = 0; tick <= ceiling + step / 100; tick += step) {
      const y = yPos(tick);
      bits.push(`<line class="grid" x1="${left}" y1="${y}" x2="${W - right}" y2="${y}"/>`);
      bits.push(`<text class="y-label" x="${left - 13}" y="${y + 4}" text-anchor="end">${fmt.format(tick)}</text>`);
    }
    bits.push(`<text class="axis-caption" x="${left}" y="19">总产出 · 亿美元</text>`);

    data.years.forEach((year, index) => {
      const cx = left + xStep * (index + .5);
      if (year === state.year) {
        bits.push(`<rect class="year-highlight" x="${(cx - barW / 2 - 5).toFixed(2)}" y="${top - 7}" width="${barW + 10}" height="${plotH + 13}" rx="5"/>`);
      }
      let base = 0;
      rows[index].forEach((value, group) => {
        if (value <= 0) return;
        const height = value / ceiling * plotH;
        const y = yPos(base + value);
        bits.push(`<rect class="segment${state.focus !== null && state.focus !== group ? " dimmed" : ""}" x="${(cx - barW / 2).toFixed(2)}" y="${y.toFixed(3)}" width="${barW}" height="${Math.max(height, .05).toFixed(3)}" fill="${data.groups[group].color}" data-year="${year}" data-group="${group}" data-value="${value}" tabindex="0" role="button" aria-label="${year}年，${data.groups[group].name}，${amount(value)}亿美元"><title>${year}年 · ${data.groups[group].name} · ${amount(value)}亿美元</title></rect>`);
        base += value;
      });
      bits.push(`<text class="total-label" x="${cx.toFixed(2)}" y="${Math.max(31, yPos(totals[index]) - 6).toFixed(2)}" text-anchor="middle">${fmt.format(totals[index])}</text>`);
      bits.push(`<text class="x-label" x="${cx.toFixed(2)}" y="${H - 34}" text-anchor="middle" transform="rotate(-48 ${cx.toFixed(2)} ${H - 34})">${year}</text>`);
    });
    bits.push(`</svg><div class="chart-tooltip" role="status" aria-live="polite"></div>`);
    stage.innerHTML = bits.join("");

    const tooltip = stage.querySelector(".chart-tooltip");
    function showTip(rect, event) {
      if (state.pinned && event?.type !== "click" && event?.type !== "keydown") return;
      const year = Number(rect.dataset.year);
      const group = Number(rect.dataset.group);
      const value = Number(rect.dataset.value);
      const total = totals[year - 2000];
      tooltip.innerHTML = `<div class="tip-year">${names[state.code]} · ${year} 年</div><div class="tip-name">${data.groups[group].name}</div><div class="tip-value">${amount(value)} 亿美元</div><div class="tip-meta">占当年 ${pct(value, total)} · 当年合计 ${amount(total)} 亿美元</div>`;
      tooltip.classList.add("visible");
      const rectBox = rect.getBoundingClientRect();
      const stageBox = stage.getBoundingClientRect();
      const tooltipW = tooltip.offsetWidth;
      const x = rectBox.left + rectBox.width / 2 - stageBox.left;
      const y = rectBox.top - stageBox.top;
      tooltip.style.left = `${Math.max(8, Math.min(stage.clientWidth - tooltipW - 8, x + 15))}px`;
      tooltip.style.top = `${Math.max(8, Math.min(stage.clientHeight - tooltip.offsetHeight - 8, y - tooltip.offsetHeight - 12))}px`;
    }
    stage.querySelectorAll(".segment").forEach(rect => {
      rect.addEventListener("mouseenter", event => showTip(rect, event));
      rect.addEventListener("focus", event => showTip(rect, event));
      rect.addEventListener("click", () => {
        state.year = Number(rect.dataset.year);
        state.pinned = false;
        renderView(viewName);
        const replacement = stage.querySelector(`.segment[data-year="${rect.dataset.year}"][data-group="${rect.dataset.group}"]`);
        if (replacement) {
          replacement.dispatchEvent(new Event("mouseenter"));
          state.pinned = true;
        }
      });
      rect.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          rect.click();
        }
      });
    });
    stage.onmouseleave = () => {
      if (!state.pinned) tooltip.classList.remove("visible");
    };
    stage.onfocusout = event => {
      if (!stage.contains(event.relatedTarget) && !state.pinned) tooltip.classList.remove("visible");
    };

    legend.replaceChildren();
    data.groups.forEach((group, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "legend-button";
      button.setAttribute("aria-pressed", String(state.focus === index));
      button.innerHTML = `<span class="legend-swatch" style="background:${group.color}"></span>`;
      button.append(document.createTextNode(group.name));
      button.addEventListener("click", () => {
        state.focus = state.focus === index ? null : index;
        state.pinned = false;
        renderView(viewName);
        legend.children[index]?.focus();
      });
      legend.append(button);
    });
  }

  function makeYearPanel(viewName) {
    const state = views[viewName];
    const panel = $(`#${viewName === "overview" ? "overview-year" : "country-year"}`);
    const values = data.series[state.code][state.year - 2000];
    const total = values.reduce((a, b) => a + b, 0);
    const ordered = values.map((value, index) => ({ value, index })).sort((a, b) => b.value - a.value);
    const region = names[state.code];
    panel.innerHTML = `<div class="year-summary"><div class="year-kicker">已选年份 · ${region}</div><h3>${state.year} 年</h3><div class="year-total">${amount(total)}<span>亿美元</span></div><p>下列金额按当年行业产出由高到低排列。点击图中的其他年份可以切换。</p></div><div class="breakdown">${ordered.map(({ value, index }) => `<div class="breakdown-row"><span class="legend-swatch" style="background:${data.groups[index].color}"></span><span class="name" title="${data.groups[index].name}">${data.groups[index].name}</span><span class="value">${amount(value)}</span><span class="share">${pct(value, total)}</span></div>`).join("")}</div>`;
  }

  function renderView(viewName) {
    makeChart(viewName);
    makeYearPanel(viewName);
    if (viewName === "overview") renderSharePanel();
  }

  function renderSharePanel() {
    const year = views.overview.year;
    const index = year - 2000;
    const values = data.countries.map(country => data.series[country.code][index].reduce((a, b) => a + b, 0));
    const total = values.reduce((a, b) => a + b, 0);
    const ordered = data.countries.map((country, countryIndex) => ({ country, countryIndex, value: values[countryIndex] })).sort((a, b) => b.value - a.value || a.countryIndex - b.countryIndex);
    const bar = $("#share-bar");
    const grid = $("#share-grid");
    $("#share-year").value = String(year);
    bar.replaceChildren();
    grid.replaceChildren();
    ordered.forEach(({ country, countryIndex, value }) => {
      const share = value / total * 100;
      const color = shareColors[countryIndex];
      const pressed = shareSelectedCode === country.code;
      const segment = document.createElement("button");
      segment.type = "button";
      segment.className = "share-segment";
      segment.style.width = `${share}%`;
      segment.style.background = color;
      segment.dataset.code = country.code;
      segment.setAttribute("aria-pressed", String(pressed));
      segment.setAttribute("aria-label", `${year}年${country.name}占比${pct(value, total)}，总产出${amount(value)}亿美元`);
      segment.title = `${country.name} · ${pct(value, total)} · ${amount(value)} 亿美元`;
      segment.textContent = share >= 11 ? shortCountryNames[country.code] : "";
      segment.addEventListener("mouseenter", () => selectShareCountry(country.code));
      segment.addEventListener("click", () => selectShareCountry(country.code));
      bar.append(segment);

      const card = document.createElement("button");
      card.type = "button";
      card.className = "share-country";
      card.dataset.code = country.code;
      card.setAttribute("aria-pressed", String(pressed));
      card.innerHTML = `<span class="country-label"><span class="legend-swatch" style="background:${color}"></span>${country.name}</span><span class="country-share">${pct(value, total)}</span>`;
      card.addEventListener("mouseenter", () => selectShareCountry(country.code));
      card.addEventListener("click", () => selectShareCountry(country.code));
      grid.append(card);
    });
    showShareDetail(values, total);
  }

  function selectShareCountry(code) {
    shareSelectedCode = code;
    $("#share-bar").querySelectorAll(".share-segment").forEach(segment => segment.setAttribute("aria-pressed", String(segment.dataset.code === code)));
    $("#share-grid").querySelectorAll(".share-country").forEach(card => card.setAttribute("aria-pressed", String(card.dataset.code === code)));
    const yearIndex = views.overview.year - 2000;
    const values = data.countries.map(country => data.series[country.code][yearIndex].reduce((a, b) => a + b, 0));
    showShareDetail(values, values.reduce((a, b) => a + b, 0));
  }

  function showShareDetail(values, total) {
    const index = data.countries.findIndex(country => country.code === shareSelectedCode);
    const value = values[index];
    $("#share-detail").innerHTML = `<strong>${views.overview.year} 年 · ${names[shareSelectedCode]}</strong>总产出 ${amount(value)} 亿美元，占六国合计 ${pct(value, total)}。六国合计 ${amount(total)} 亿美元。`;
  }

  function makeCountryTabs() {
    const holder = $("#country-tabs");
    holder.replaceChildren();
    data.countries.forEach((country, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "country-tab";
      button.role = "tab";
      button.id = `tab-${country.code}`;
      button.setAttribute("aria-controls", "country-chart-card");
      button.setAttribute("aria-selected", String(views.country.code === country.code));
      button.tabIndex = views.country.code === country.code ? 0 : -1;
      const value = data.series[country.code].at(-1).reduce((a, b) => a + b, 0);
      button.innerHTML = `<span class="country-name">${country.name}</span><span class="country-value">${amount(value)}<small>亿美元</small></span>`;
      button.addEventListener("click", () => selectCountry(country.code));
      button.addEventListener("keydown", event => {
        if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
        event.preventDefault();
        const next = data.countries[(index + (event.key === "ArrowRight" ? 1 : -1) + data.countries.length) % data.countries.length];
        selectCountry(next.code);
        $(`#tab-${next.code}`).focus();
      });
      holder.append(button);
    });
  }

  function selectCountry(code) {
    views.country.code = code;
    views.country.year = 2023;
    views.country.focus = null;
    views.country.pinned = false;
    $("#country-chart-title").textContent = `${names[code]} · 年度总产出`;
    makeCountryTabs();
    renderView("country");
    $("#country-chart-card").setAttribute("aria-labelledby", `tab-${code}`);
  }

  function downloadCSV(code) {
    const header = ["年份", ...data.groups.map(group => group.name), "总产出（亿美元）"];
    const rows = data.years.map((year, index) => {
      const values = data.series[code][index];
      return [year, ...values.map(value => value.toFixed(6)), values.reduce((a, b) => a + b, 0).toFixed(6)];
    });
    const csv = "\uFEFF" + [header, ...rows].map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `OECD_${code === "ALL" ? "六国合计" : names[code]}_年度总产出_2000-2023.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const mapping = $("#mapping-grid");
  data.groups.forEach(group => {
    const item = document.createElement("div");
    item.className = "mapping-item";
    const name = document.createElement("strong");
    const swatch = document.createElement("span");
    swatch.className = "legend-swatch";
    swatch.style.background = group.color;
    name.append(swatch, document.createTextNode(group.name));
    const codes = document.createElement("span");
    codes.textContent = group.codes.join(" · ");
    item.append(name, codes);
    mapping.append(item);
  });

  document.querySelector('[data-download="ALL"]').addEventListener("click", () => downloadCSV("ALL"));
  $("#country-download").addEventListener("click", () => downloadCSV(views.country.code));
  const shareYear = $("#share-year");
  data.years.forEach(year => shareYear.add(new Option(String(year), String(year))));
  shareYear.addEventListener("change", () => {
    views.overview.year = Number(shareYear.value);
    views.overview.pinned = false;
    renderView("overview");
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    for (const [viewName, state] of Object.entries(views)) {
      state.pinned = false;
      const tooltip = $(`#${viewName === "overview" ? "overview-chart" : "country-chart"} .chart-tooltip`);
      tooltip?.classList.remove("visible");
    }
  });
  renderView("overview");
  selectCountry("IDN");
})();
