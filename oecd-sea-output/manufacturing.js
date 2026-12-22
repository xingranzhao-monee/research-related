(() => {
  "use strict";
  const data = window.MANUFACTURING_DATA;
  if (!data) return;
  const names = {IDN:"印度尼西亚",VNM:"越南",MYS:"马来西亚",THA:"泰国",PHL:"菲律宾",SGP:"新加坡"};
  const colors = {IDN:"#003A8C",VNM:"#ECA222",MYS:"#0860E8",THA:"#E55A24",PHL:"#3296CB",SGP:"#8264B4"};
  const subcolors = ["#0043A8","#E65A21","#0875D7","#FF9A22","#654CA8","#188C9C","#C34370","#729734","#0E4971","#C87B22","#7A70CC","#D94D4D","#4A8F76","#686F95","#B47351","#596A32","#B25D9B"];
  const fmt = new Intl.NumberFormat("zh-CN", {maximumFractionDigits:1});
  const sum = values => values.reduce((a,b)=>a+b,0);
  const totals = Object.fromEntries(data.countries.map(code => [code,data.series[code].map(sum)]));
  const $ = selector => document.querySelector(selector);
  let country = "VNM";
  let year = 2023;

  function grid(max) {
    const rough=max/4, p=10**Math.floor(Math.log10(rough)), m=rough/p;
    return (m<=1?1:m<=2?2:m<=2.5?2.5:m<=5?5:10)*p;
  }

  function lineChart() {
    const w=1120,h=360,l=62,r=22,t=25,b=48,pw=w-l-r,ph=h-t-b;
    const peak=Math.max(...Object.values(totals).flat());
    const step=grid(peak), ceiling=Math.ceil(peak/step)*step;
    const x=i=>l+i*pw/23, y=v=>t+ph*(1-v/ceiling);
    const bits=[`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="六国制造业年度总产出折线图">`];
    for(let tick=0;tick<=ceiling;tick+=step){const yy=y(tick);bits.push(`<line class="manufacturing-gridline" x1="${l}" x2="${w-r}" y1="${yy}" y2="${yy}"/><text class="manufacturing-axis" x="${l-12}" y="${yy+4}" text-anchor="end">${fmt.format(tick)}</text>`);}
    for(const i of [0,5,10,15,20,23])bits.push(`<text class="manufacturing-axis" x="${x(i)}" y="${h-15}" text-anchor="middle">${data.years[i]}</text>`);
    for(const code of data.countries){
      const points=totals[code].map((v,i)=>`${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
      bits.push(`<polyline class="manufacturing-line${code===country?" selected":""}" points="${points}" stroke="${colors[code]}"/>`);
      totals[code].forEach((v,i)=>bits.push(`<circle class="manufacturing-dot${code===country?" selected":""}" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="5" fill="${colors[code]}" data-code="${code}" tabindex="0" role="button" aria-label="${data.years[i]} 年${names[code]}制造业总产出 ${fmt.format(v)} 亿美元"><title>${data.years[i]} 年 · ${names[code]} · ${fmt.format(v)} 亿美元</title></circle>`));
    }
    bits.push("</svg>");
    $("#manufacturing-country-chart").innerHTML=bits.join("");
    $("#manufacturing-country-chart").querySelectorAll("[data-code]").forEach(dot=>{
      const select=()=>selectCountry(dot.dataset.code);
      dot.addEventListener("click",select);
      dot.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select();}});
    });
  }

  function countryButtons() {
    const holder=$("#manufacturing-country-buttons");
    holder.innerHTML=data.countries.map(code=>`<button type="button" data-code="${code}" aria-pressed="${code===country}"><span style="background:${colors[code]}"></span>${names[code]}</button>`).join("");
    holder.querySelectorAll("button").forEach(button=>button.addEventListener("click",()=>selectCountry(button.dataset.code)));
  }

  function topFive() {
    return data.industries.map((_,i)=>({i,total:sum(data.series[country].map(row=>row[i]))})).sort((a,b)=>b.total-a.total).slice(0,5).map(item=>item.i);
  }

  function subChart() {
    const five=topFive();
    $("#manufacturing-detail-title").textContent=`${names[country]}制造业子行业`;
    $("#manufacturing-sublegend").innerHTML=five.map(i=>`<span><b style="background:${subcolors[i]}"></b>${data.industries[i].name}</span>`).join("")+`<span><b style="background:#A8B5C8"></b>其他 12 项</span>`;
    const w=1120,h=360,l=62,r=20,t=25,b=50,pw=w-l-r,ph=h-t-b;
    const max=Math.max(...totals[country]),step=grid(max),ceiling=Math.ceil(max/step)*step;
    const y=v=>t+ph*(1-v/ceiling), dx=pw/24, bw=Math.min(30,dx*.7);
    const bits=[`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${names[country]}制造业子行业年度堆叠柱状图">`];
    for(let tick=0;tick<=ceiling;tick+=step){const yy=y(tick);bits.push(`<line class="manufacturing-gridline" x1="${l}" x2="${w-r}" y1="${yy}" y2="${yy}"/><text class="manufacturing-axis" x="${l-12}" y="${yy+4}" text-anchor="end">${fmt.format(tick)}</text>`);}
    data.years.forEach((yr,yi)=>{
      const row=data.series[country][yi],xx=l+dx*(yi+.5)-bw/2;
      const other=sum(row)-sum(five.map(i=>row[i]));
      let base=0;
      [...five.map(i=>({name:data.industries[i].name,value:row[i],color:subcolors[i]})),{name:"其他 12 项",value:other,color:"#A8B5C8"}].forEach(item=>{
        const yy=y(base+item.value),height=Math.max(ph*item.value/ceiling,.1);
        bits.push(`<rect class="manufacturing-segment" x="${xx.toFixed(1)}" y="${yy.toFixed(1)}" width="${bw.toFixed(1)}" height="${height.toFixed(1)}" fill="${item.color}" data-year="${yr}" tabindex="0" role="button" aria-label="${yr} 年${item.name} ${fmt.format(item.value)} 亿美元"><title>${yr} 年 · ${item.name} · ${fmt.format(item.value)} 亿美元</title></rect>`);
        base+=item.value;
      });
      if(yi%2===0||yi===23)bits.push(`<text class="manufacturing-axis" x="${(xx+bw/2).toFixed(1)}" y="${h-15}" text-anchor="middle">${yr}</text>`);
      if(yr===year)bits.push(`<line class="manufacturing-selected-year" x1="${xx-3}" x2="${xx+bw+3}" y1="${h-b+4}" y2="${h-b+4}"/>`);
    });
    bits.push("</svg>");
    $("#manufacturing-sub-chart").innerHTML=bits.join("");
    $("#manufacturing-sub-chart").querySelectorAll("[data-year]").forEach(mark=>{
      const select=()=>selectYear(Number(mark.dataset.year));
      mark.addEventListener("click",select);
      mark.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select();}});
    });
    detail();
  }

  function detail() {
    const i=data.years.indexOf(year),row=data.series[country][i],total=sum(row);
    const ordered=row.map((v,j)=>({value:v,industry:data.industries[j]})).sort((a,b)=>b.value-a.value);
    $("#manufacturing-detail").innerHTML=`<div class="manufacturing-detail-head"><div><span>选定年份 · ${names[country]}</span><h4>${year} 年 · ${fmt.format(total)} 亿美元</h4></div><span>17 个 OECD 子行业 · 按产出排序</span></div><div class="manufacturing-detail-grid">${ordered.map(({value,industry})=>`<div><span>${industry.name}<small>${industry.code}</small></span><strong>${fmt.format(value)} 亿</strong><em>${fmt.format(value/total*100)}%</em></div>`).join("")}</div>`;
  }

  function selectCountry(code){country=code;year=2023;lineChart();countryButtons();subChart();}
  function selectYear(value){year=value;subChart();}
  selectCountry(country);
})();
