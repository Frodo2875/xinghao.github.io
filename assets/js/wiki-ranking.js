// Recompute the five-page example in the article. Only A, B and C have direct hits.
document.querySelectorAll(".wiki-rank").forEach(figure => {
  const size = figure.querySelector("select");
  const vector = figure.querySelector("input");
  const pages = [
    { id: "A", title: "超时复盘", keyword: 118, distances: [1], neighbor: "D" },
    { id: "B", title: "采集断点", keyword: 18, distances: [0.25, 1], neighbor: "D" },
    { id: "C", title: "报表变慢", keyword: 3, distances: [1/3], neighbor: "E" }
  ];
  const byVector = pages.map(page => {
    const [first, ...rest] = page.distances.map(d => 1/(1+d));
    return {page, score: Math.min(1, first + 0.3 * rest.reduce((a,b) => a+b, 0))};
  }).sort((a,b) => b.score-a.score).map(hit => hit.page);
  function update() {
    const k = Number(size.value);
    const votes = {D: 0, E: 0};
    const score = page => vector.checked
      ? 1/(61+pages.indexOf(page)) + 1/(61+byVector.indexOf(page))
      : page.keyword;
    const ranked = [...pages].sort((a,b) => score(b)-score(a));
    const hits = vector.checked ? byVector.length : 0;
    const quota = Math.min(k-1, Math.ceil(0.30*k-0.15*Math.min(k,hits)));
    figure.querySelector("[data-rank]").textContent = vector.checked ? "融合榜" : "关键词榜";
    figure.querySelectorAll("[data-seed]").forEach((node,i) => {
      const page = ranked[i];
      node.querySelector("text").textContent = page.id + "  " + page.title;
      node.style.opacity = i < k ? "1" : ".45";
      if(i < k) votes[page.neighbor] += 1/(i+1);
    });
    figure.querySelectorAll("[data-vote]").forEach((node,i) => {
      node.textContent = i >= k ? "—" : i === 0 ? "1" : "1/"+(i+1);
    });
    const neighbors = Object.keys(votes).filter(id => votes[id]>0)
      .sort((a,b) => votes[b]-votes[a]).slice(0,quota);
    figure.querySelectorAll("[data-neighbor]").forEach((node,i) => {
      const id = i === 0 ? "D" : "E";
      node.querySelector("[data-score]").textContent = (votes[id] === 1/3 ? "1/3" : votes[id]) + " 票";
      node.querySelector("rect").setAttribute("stroke-width",neighbors.includes(id) ? "2.5" : "1");
      node.style.opacity = votes[id] ? "1" : ".45";
    });
    const result = ranked.slice(0,k-neighbors.length).map(p => p.id).concat(neighbors);
    figure.querySelector("output").textContent = "返回　" + result.join(" → ");
    figure.querySelector("figcaption").textContent = quota
      ? "D 获得 1 个名额，替换了 " + ranked[k-1].id + "。"
      : "K = 1 时不留图扩展名额，只返回榜首。";
  }
  figure.addEventListener("change",update);
  update();
});
