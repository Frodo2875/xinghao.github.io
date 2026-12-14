(() => {
  const input = document.getElementById("post-search-query");
  const form = input.form;
  const results = document.getElementById("post-search-results");
  const status = document.getElementById("post-search-status");
  const hint = status.textContent;
  const { index, section } = form.dataset;
  let posts;
  let timer;

  async function loadPosts() {
    const response = await fetch(index);
    if (!response.ok) throw new Error("Search index unavailable");
    const entries = await response.json();
    return entries.filter(({ permalink, type }) =>
      type === "posts" && permalink.startsWith(section) && permalink !== section
    ).map(post => ({
      ...post,
      titleKey: post.title.toLowerCase(),
      summary: post.summary.trim(),
      body: post.content.replace(/\s+/g, " ").trim(),
      textKey: (post.summary + " " + post.content).toLowerCase()
    }));
  }

  function addResult(post, words) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    const body = document.createElement("div");
    const title = document.createElement("h2");
    const snippet = document.createElement("p");
    link.href = post.permalink;
    title.textContent = post.title;
    // Use the author's summary when it covers the query, otherwise show the matching passage.
    const lead = post.titleKey + " " + post.summary.toLowerCase();
    const missing = words.find(word => !lead.includes(word));
    if (!missing && post.summary) {
      snippet.textContent = post.summary;
    } else {
      const offset = post.body.toLowerCase().indexOf(missing || words[0]);
      let start = Math.max(0, offset - 24);
      while (start > 0 && /[a-z0-9]/i.test(post.body[start - 1])) start--;
      let end = start + 90;
      while (end < post.body.length && /[a-z0-9]/i.test(post.body[end])) end++;
      snippet.textContent = (start ? "…" : "") + post.body.slice(start, end)
        + (end < post.body.length ? "…" : "");
    }
    body.append(title, snippet);
    link.append(body);
    item.append(link);
    results.append(item);
  }

  async function search() {
    const query = input.value.trim();
    const url = new URL(location.href);
    if (query) url.searchParams.set("q", query);
    else url.searchParams.delete("q");
    if (url.href !== location.href) history.replaceState(null, "", url);
    results.replaceChildren();
    status.textContent = query ? "正在搜索…" : hint;
    if (!query) return;

    let entries;
    try {
      posts ??= loadPosts();
      entries = await posts;
    } catch {
      posts = null;
      if (query === input.value.trim()) status.textContent = "暂时无法加载索引，请点击搜索重试。";
      return;
    }
    if (query !== input.value.trim()) return;
    const words = query.toLowerCase().split(/\s+/);
    const matches = entries.filter(post =>
      words.every(word => post.titleKey.includes(word) || post.textKey.includes(word))
    );
    const score = post => words.filter(word => post.titleKey.includes(word)).length;
    matches.sort((a, b) => score(b) - score(a));
    status.textContent = matches.length ? `找到 ${matches.length} 篇文章` : "没有找到相关文章，试试其他关键词。";
    results.replaceChildren();
    matches.forEach(post => addResult(post, words));
  }

  input.addEventListener("input", event => {
    clearTimeout(timer);
    if (!event.isComposing) timer = setTimeout(search, 160);
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    clearTimeout(timer);
    search();
  });
  input.value = (new URLSearchParams(location.search).get("q") || "").slice(0, input.maxLength);
  search();
})();
