const state = { equipment: [], scope: "all", category: "all", selectedId: null };
const $ = (selector) => document.querySelector(selector);
const list = $("#equipmentList");
const search = $("#search");

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function roomOf(item) {
  const value = String(item.room || item.lab || item.science || item.field || "").toLowerCase();
  if (value.includes("physics") || value.includes("earth") || value.includes("물리") || value.includes("지학")) return "physics";
  if (value.includes("bio") || value.includes("chem") || value.includes("생물") || value.includes("화학")) return "bio";
  // The existing equipment.json is the school's original bio/chem inventory.
  return "bio";
}

function areaLabel(room) { return room === "physics" ? "물리지학실" : "생물화학실"; }
function categoryLabel(item) { return item.type || item.category || "장비"; }
function itemId(item, index) { return item.id || `${roomOf(item)}-${index}-${item.name}`; }
function quantityLabel(item) {
  if (item.quantity === undefined || item.quantity === null || item.quantity === "") return "수량 미등록";
  const unit = item.unit || (item.category === "시약" ? "밀리리터" : "개");
  return `${item.quantity}${unit}`;
}

function visibleItems() {
  const keyword = search.value.trim().toLocaleLowerCase("ko");
  return state.equipment.map((item, index) => ({ ...item, _index: index, _id: itemId(item, index), _room: roomOf(item) }))
    .filter((item) => state.scope === "all" || item._room === state.scope)
    .filter((item) => state.category === "all" || categoryLabel(item) === state.category)
    .filter((item) => {
      if (!keyword) return true;
      const fields = [item.name, item.englishName, item.english_name, item.category, item.type, item.description, item.use, item.usage, item.experiments, item.experiment, item.location, item.storageLocation, item.storage_location, item.room, item.lab, item.notes, item.precautions, item.precaution];
      return fields.some((field) => Array.isArray(field) ? field.join(" ").toLocaleLowerCase("ko").includes(keyword) : String(field || "").toLocaleLowerCase("ko").includes(keyword));
    });
}

function renderCounts() {
  const bio = state.equipment.filter((item) => roomOf(item) === "bio").length;
  const physics = state.equipment.filter((item) => roomOf(item) === "physics").length;
  $("#allCount").textContent = state.equipment.length;
  $("#bioCount").textContent = bio;
  $("#physicsCount").textContent = physics;
  $("#bioOverview").textContent = bio;
  $("#physicsOverview").textContent = physics;
  renderCategoryOptions();
}

function renderCategoryOptions() {
  const select = $("#categoryFilter");
  const categories = [...new Set(state.equipment.filter((item) => state.scope === "all" || roomOf(item) === state.scope).map(categoryLabel))].sort((a, b) => a.localeCompare(b, "ko"));
  if (state.category !== "all" && !categories.includes(state.category)) state.category = "all";
  select.innerHTML = `<option value="all">모든 유형</option>${categories.map((category) => `<option value="${escapeHTML(category)}">${escapeHTML(category)}</option>`).join("")}`;
  select.value = state.category;
}

function imageMarkup(item) {
  const source = item.image || item.imageUrl || item.image_url;
  return source
    ? `<img src="${escapeHTML(source)}" alt="${escapeHTML(item.name)}" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="list-thumb-fallback" hidden>＋</span>`
    : `<span class="list-thumb-fallback">＋</span>`;
}

function renderList() {
  const items = visibleItems();
  $("#listCount").textContent = `${items.length}개`;
  list.innerHTML = items.length ? items.map((item) => `
    <button class="equipment-row ${item._id === state.selectedId ? "selected" : ""}" type="button" data-item-id="${escapeHTML(item._id)}" aria-pressed="${item._id === state.selectedId}">
      <span class="list-thumb">${imageMarkup(item)}</span>
      <span class="row-copy"><strong>${escapeHTML(item.name || "이름 미등록")}</strong><small>${escapeHTML(item.location || item.storageLocation || item.storage_location || categoryLabel(item))}</small></span>
      <span class="row-meta"><strong>${escapeHTML(quantityLabel(item))}</strong><small><i class="category-dot ${item.category === "시약" ? "reagent-dot" : ""}"></i>${escapeHTML(categoryLabel(item))}</small></span>
      <span class="row-chevron">›</span>
    </button>`).join("") : `<div class="list-empty"><span>⌕</span><strong>${search.value.trim() ? "검색 결과가 없습니다." : state.scope === "physics" ? "물리지학실 장비가 아직 등록되지 않았습니다." : "등록된 장비가 없습니다."}</strong><p>${search.value.trim() ? "다른 이름, 용도 또는 보관 위치로 검색해 보세요." : "장비 목록을 받으면 이곳에서 분야별로 확인할 수 있습니다."}</p></div>`;
  list.querySelectorAll("[data-item-id]").forEach((button) => button.addEventListener("click", () => selectItem(button.dataset.itemId)));
  const current = items.find((item) => item._id === state.selectedId);
  if (!current && state.selectedId) clearSelection();
  renderChart();
}

function detailRow(label, value) {
  if (value === undefined || value === null || value === "" || (Array.isArray(value) && !value.length)) return "";
  const content = Array.isArray(value) ? value.join(" · ") : value;
  return `<div class="info-cell"><span>${label}</span><strong>${escapeHTML(content)}</strong></div>`;
}

function selectItem(id) {
  const item = state.equipment.map((entry, index) => ({ ...entry, _index: index, _id: itemId(entry, index), _room: roomOf(entry) })).find((entry) => entry._id === id);
  if (!item) return;
  $(".app-shell").classList.remove("map-mode");
  search.disabled = false;
  $(".workspace").classList.toggle("mobile-item-selected", window.innerWidth <= 760);
  document.querySelectorAll(".rail-button").forEach((button) => button.classList.toggle("active", button.dataset.view === state.scope));
  $(".detail-pane").classList.add("item-selected");
  const caution = item.precautions || item.precaution;
  state.selectedId = id;
  $("#detailHeading").textContent = item.name || "장비 상세 정보";
  $("#recordId").textContent = `기록 ${String(item._index + 1).padStart(3, "0")}`;
  $("#detailContent").innerHTML = `
    <div class="profile-top">
      <div class="profile-visual">${item.image || item.imageUrl || item.image_url ? `<img src="${escapeHTML(item.image || item.imageUrl || item.image_url)}" alt="${escapeHTML(item.name)}">` : `<span class="profile-visual-mark">${item._room === "bio" ? "⌬" : "⌁"}</span>`}</div>
      <div class="profile-intro"><span class="field-tag">${areaLabel(item._room)}</span><span class="record-category">${escapeHTML(categoryLabel(item))}</span><h3>${escapeHTML(item.name || "이름 미등록")}</h3><p class="profile-description">${escapeHTML(item.description || item.use || item.usage || "등록된 설명이 없습니다.")}</p><div class="quantity-big"><strong>${escapeHTML(item.quantity ?? "—")}</strong><span>${escapeHTML(item.unit || (item.category === "시약" ? "밀리리터" : "개"))}<small>보유 수량</small></span></div></div>
    </div>
    <div class="info-grid">${detailRow("보관 실험실", item.roomName || item.labName || areaLabel(item._room))}${detailRow("보관 위치", item.storageLocation || item.storage_location || item.location)}${detailRow("장비 유형", categoryLabel(item))}${detailRow("장비 상태", item.status)}${detailRow("주요 용도", item.use || item.usage)}${detailRow("관련 실험", item.experiments || item.experiment)}${detailRow("참고 사항", item.notes)}${detailRow("주의 사항", caution)}</div>
    ${caution ? `<div class="caution-note"><span>!</span><div><strong>사용 전 확인</strong><p>${escapeHTML(caution)}</p></div></div>` : ""}
    <p class="data-note">학교 보유 정보는 등록된 장비 목록 기준입니다. 일반적인 장비 설명과 실제 보유 수량은 별도로 확인해 주세요.</p>`;
  $("#crumbLabel").textContent = areaLabel(item._room);
  renderList();
  if (window.innerWidth <= 760) window.scrollTo({ top: 0, behavior: "smooth" });
}

function clearSelection() {
  state.selectedId = null;
  $(".workspace").classList.remove("mobile-item-selected");
  $(".detail-pane").classList.remove("item-selected");
  $("#detailHeading").textContent = "장비를 선택해 주세요";
  $("#recordId").textContent = "선택된 항목 없음";
  $("#crumbLabel").textContent = state.scope === "all" ? "전체" : areaLabel(state.scope);
  $("#detailContent").innerHTML = `<div class="detail-placeholder"><span class="placeholder-symbol">＋</span><div><strong>목록에서 장비를 선택하면 상세 정보를 확인할 수 있습니다.</strong><p>장비명, 분류, 용도, 관련 실험과 보관 위치를 검색할 수 있습니다.</p></div></div>`;
}

function renderChart() {
  const entries = [
    { name: "생물화학실", short: "생물화학실", count: state.equipment.filter((item) => roomOf(item) === "bio").length },
    { name: "물리지학실", short: "물리지학실", count: state.equipment.filter((item) => roomOf(item) === "physics").length },
  ];
  const max = Math.max(1, ...entries.map((entry) => entry.count));
  $("#inventoryChart").innerHTML = entries.map((entry, index) => `<div class="chart-column"><div class="bar-track"><div class="bar-fill ${index ? "bar-alt" : ""}" style="height:${entry.count ? Math.max(8, entry.count / max * 100) : 3}%"></div><span class="bar-value">${entry.count}</span></div><span class="bar-label">${entry.short}</span></div>`).join("");
}

function setScope(scope) {
  if ($(".workspace").classList.contains("mobile-item-selected")) clearSelection();
  $(".app-shell").classList.remove("map-mode");
  search.disabled = false;
  state.scope = scope;
  state.category = "all";
  $("#crumbLabel").textContent = scope === "all" ? "전체" : areaLabel(scope);
  renderCategoryOptions();
  document.querySelectorAll(".filter-button").forEach((button) => button.classList.toggle("active", button.dataset.scope === scope));
  document.querySelectorAll(".rail-button").forEach((button) => button.classList.toggle("active", button.dataset.view === scope));
  $("#sectionTitle").textContent = scope === "all" ? "전체 장비" : areaLabel(scope);
  if (state.selectedId) {
    const selected = state.equipment.find((item, index) => itemId(item, index) === state.selectedId);
    if (selected && roomOf(selected) !== scope && scope !== "all") clearSelection();
  }
  renderList();
}

document.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => {
  const scope = button.dataset.view;
  if (scope === "maps") {
    clearSelection();
    $(".app-shell").classList.add("map-mode");
    search.disabled = true;
    $("#crumbLabel").textContent = "실험실 배치도";
    document.querySelectorAll(".rail-button").forEach((item) => item.classList.toggle("active", item.dataset.view === "maps"));
    renderList();
    return;
  }
  setScope(scope);
  document.querySelector(".catalog-pane").scrollTop = 0;
}));
$("#homeLogo").addEventListener("click", (event) => {
  event.preventDefault();
  search.value = "";
  state.selectedId = null;
  setScope("all");
  clearSelection();
  window.scrollTo({ top: 0, behavior: "smooth" });
});
$("#mobileBack").addEventListener("click", () => {
  clearSelection();
  renderList();
  window.scrollTo({ top: 0, behavior: "smooth" });
});
document.querySelectorAll("[data-scope]").forEach((button) => button.addEventListener("click", () => setScope(button.dataset.scope)));
$("#categoryFilter").addEventListener("change", (event) => { state.category = event.target.value; renderList(); });
search.addEventListener("input", renderList);
const mapLightbox = $("#mapLightbox");
const lightboxImage = $("#lightboxImage");
let lastMapTrigger = null;
let pageOverflowBeforeLightbox = "";

function closeMapLightbox() {
  mapLightbox.classList.remove("is-open");
  mapLightbox.setAttribute("aria-hidden", "true");
  document.body.style.overflow = pageOverflowBeforeLightbox;
  if (lastMapTrigger) lastMapTrigger.focus();
}

document.querySelectorAll(".lab-map-image img").forEach((mapImage) => mapImage.addEventListener("click", () => {
  lastMapTrigger = mapImage;
  lightboxImage.src = mapImage.currentSrc || mapImage.src;
  lightboxImage.alt = mapImage.alt;
  pageOverflowBeforeLightbox = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  mapLightbox.classList.add("is-open");
  mapLightbox.setAttribute("aria-hidden", "false");
  $(".map-lightbox-close").focus();
}));
lightboxImage.addEventListener("click", (event) => event.stopPropagation());
mapLightbox.addEventListener("click", (event) => { if (event.target === mapLightbox) closeMapLightbox(); });
$(".map-lightbox-close").addEventListener("click", closeMapLightbox);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && mapLightbox.classList.contains("is-open")) { closeMapLightbox(); return; }
  if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) { event.preventDefault(); search.focus(); }
  if (event.key === "Escape" && document.activeElement === search) { search.value = ""; renderList(); search.blur(); }
});

function readEquipmentFile(path) {
  return fetch(path).then((response) => {
    if (!response.ok) throw new Error(`${path} could not be loaded`);
    return response.json();
  }).then((data) => {
    const items = Array.isArray(data) ? data : data.equipment || data.items;
    if (!Array.isArray(items)) throw new Error(`${path} must contain an array`);
    return items;
  });
}

Promise.allSettled([readEquipmentFile("data/biochem.json"), readEquipmentFile("data/physgeo.json")])
  .then(async ([bioResult, physicsResult]) => {
    let bioItems = bioResult.status === "fulfilled" ? bioResult.value : [];
    const physicsItems = physicsResult.status === "fulfilled" ? physicsResult.value : [];
    // Keep the original inventory visible until a separate bio/chem list is supplied.
    if (!bioItems.length) bioItems = await readEquipmentFile("data/equipment.json");
    state.equipment = [
      ...bioItems.map((item) => ({ ...item, lab: item.lab || item.science || item.field || "생물화학실" })),
      ...physicsItems.map((item) => ({ ...item, lab: item.lab || item.science || item.field || "물리지학실" })),
    ];
    renderCounts();
    renderList();
  })
  .catch(() => {
    list.innerHTML = `<div class="list-empty"><span>!</span><strong>장비 목록을 불러오지 못했습니다.</strong><p>로컬 서버로 페이지를 실행하고 자료 파일을 확인해 주세요.</p></div>`;
    $("#listCount").textContent = "불러오기 실패";
    renderChart();
  });
