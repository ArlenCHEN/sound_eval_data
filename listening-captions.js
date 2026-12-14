"use strict";

const operationNames = { add: "添加", remove: "去除", replace: "替换" };
const taskNames = {
  "T2-01": "添加声音事件",
  "T2-02": "添加音效",
  "T2-03": "添加环境背景音",
  "T2-04": "去除声音事件",
  "T2-05": "去除音效",
  "T2-06": "去除环境背景音",
  "T2-08": "去除整个背景场景",
  "T2-17": "替换整个背景场景",
};
const tracks = { source: "源音频", target: "参考音频" };
const pageSize = 12;
const state = { operation: "add", subset: "all", query: "", page: 0 };
const id = value => document.getElementById(value);

function element(tag, label, className) {
  const node = document.createElement(tag);
  if (label !== undefined) node.textContent = label;
  if (className) node.className = className;
  return node;
}

function track(row, kind) {
  const item = element("div", undefined, "track");
  const link = element("a", tracks[kind]);
  link.href = row.audio[kind];
  link.target = "_blank";
  link.rel = "noopener";
  const audio = element("audio");
  audio.controls = true;
  audio.preload = "none";
  audio.src = row.audio[kind];
  audio.setAttribute("aria-label", row.id + " " + tracks[kind]);
  item.append(link, audio);
  return item;
}

function caseCard(row) {
  const article = element("article");
  const details = element("div");
  details.append(element("h2", row.subset + " · " + taskNames[row.subset]));
  details.append(element("p", row.id + " · " + row.language.toUpperCase() + " · " + row.duration.toFixed(2) + " 秒", "case-meta"));
  details.append(element("p", row.prompt, "caption"));
  const clapText = element("p", undefined, "clap-text");
  clapText.append(element("span", "CLAP 文本", "clap-label"), document.createTextNode(row.clap_text));
  details.append(clapText);
  const audio = element("div", undefined, "tracks");
  audio.append(track(row, "source"), track(row, "target"));
  article.append(details, audio);
  return article;
}

function initialize(data) {
  const operationButtons = id("operations");
  const subset = id("subset");
  const search = id("query");
  const results = id("results");
  const status = id("status");
  const pagers = ["", "-bottom"].map(suffix => ({
    previous: id("previous" + suffix),
    next: id("next" + suffix),
    position: id("page-number" + suffix),
  }));
  let pageCount = 1;
  const rowsByOperation = new Map();
  for (const operation of Object.keys(operationNames)) {
    rowsByOperation.set(operation, data.cases.filter(row => row.operation === operation));
  }
  const subsets = new Set(data.cases.map(row => row.subset));
  id("dataset-size").textContent = data.cases.length + " 条样本 · " + subsets.size + " 个子任务";

  function render() {
    for (const btn of operationButtons.children) {
      btn.setAttribute("aria-pressed", btn.value === state.operation ? "true" : "false");
    }
    const rows = rowsByOperation.get(state.operation).filter(row =>
      (state.subset === "all" || row.subset === state.subset)
      && [row.id, row.prompt, row.clap_text, row.subset, taskNames[row.subset]]
        .some(value => value.toLowerCase().includes(state.query)));
    pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
    state.page = Math.min(state.page, pageCount - 1);
    const start = state.page * pageSize;
    results.replaceChildren(...rows.slice(start, start + pageSize).map(caseCard));
    if (!rows.length) results.append(element("p", "没有匹配的样本。", "empty"));
    status.textContent = "匹配 " + rows.length + " 条";
    id("bottom-pager").hidden = pageCount === 1;
    for (const pager of pagers) {
      pager.position.textContent = (state.page + 1) + " / " + pageCount;
      pager.previous.disabled = state.page === 0;
      pager.next.disabled = state.page === pageCount - 1;
    }
  }

  function showSubsets() {
    const values = [...new Set(rowsByOperation.get(state.operation).map(row => row.subset))].sort();
    subset.replaceChildren(new Option("全部子任务", "all"), ...values.map(value => new Option(value + " · " + taskNames[value], value)));
  }

  for (const op of Object.keys(operationNames)) {
    const button = element("button", operationNames[op] + " · " + rowsByOperation.get(op).length);
    button.type = "button";
    button.value = op;
    button.addEventListener("click", () => {
      state.operation = op;
      state.subset = "all";
      state.page = 0;
      showSubsets();
      render();
    });
    operationButtons.append(button);
  }

  subset.addEventListener("change", () => { state.subset = subset.value; state.page = 0; render(); });
  search.addEventListener("input", () => { state.query = search.value.trim().toLowerCase(); state.page = 0; render(); });
  function changePage(step) {
    const nextPage = state.page + step;
    if (nextPage < 0 || nextPage >= pageCount) return;
    state.page = nextPage;
    render();
    status.focus({ preventScroll: true });
    status.scrollIntoView({ block: "start" });
  }
  for (const pager of pagers) {
    pager.previous.addEventListener("click", () => changePage(-1));
    pager.next.addEventListener("click", () => changePage(1));
  }
  document.addEventListener("play", event => {
    if (event.target instanceof HTMLAudioElement) {
      for (const audio of results.querySelectorAll("audio")) if (audio !== event.target && !audio.paused) audio.pause();
    }
  }, true);
  showSubsets();
  render();
}

try {
  initialize(JSON.parse(id("evaluation-data").textContent));
} catch (error) {
  id("status").textContent = "评测数据加载失败，请重新打开页面。";
  console.error(error);
}
