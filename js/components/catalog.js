/**
 * Composant Catalogue :
 * - Rendu des 4 onglets catégories (A, B, C, D)
 * - Rendu de l'onglet Recherche (champ texte + filtres rapides chips)
 * - Rendu de la sélection actuelle dans l'onglet Choix & Quotas
 * - Cartes recette horizontales : visuel à gauche + contenu à droite
 */

import {
  CATEGORIES_META,
  SEASONS_META,
  getEffectiveQuotas,
  getEffectiveSeason,
  isDishInSeason,
  normalizeSearchText
} from "../constants.js";

const INFINITY_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="icon-xs" aria-hidden="true"><path d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8z"/></svg>`;

const CHECK_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;

// Icône multicuiseur (Cookeo)
const COOKEO_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M5 11h14a2 2 0 0 1 2 2v3a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5v-3a2 2 0 0 1 2-2Z"/>
  <path d="M6 11a6 6 0 0 1 12 0"/>
  <path d="M10 5h4"/>
  <line x1="12" y1="3" x2="12" y2="5"/>
  <circle cx="12" cy="16" r="1.6" fill="currentColor" stroke="none"/>
  <line x1="1.5" y1="13" x2="3" y2="13"/>
  <line x1="21" y1="13" x2="22.5" y2="13"/>
</svg>`;

// Icône feuille (Végétarien)
const LEAF_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/>
  <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>
</svg>`;

// Icône marmite / casserole unique (One-pot)
const ONEPOT_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M4 11h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-6Z"/>
  <path d="M2 12h2"/>
  <path d="M20 12h2"/>
  <path d="M7 7c0-1.5 1-2 1-3"/>
  <path d="M12 7c0-1.5 1-2 1-3"/>
  <path d="M17 7c0-1.5 1-2 1-3"/>
  <line x1="3" y1="11" x2="21" y2="11"/>
</svg>`;

// Icône friteuse sans huile (Air fryer)
const AIRFRYER_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="4" y="3" width="16" height="18" rx="4"/>
  <circle cx="12" cy="7.5" r="1.4" fill="currentColor" stroke="none"/>
  <line x1="4" y1="11.5" x2="20" y2="11.5"/>
  <path d="M9.5 15.5h5"/>
  <path d="M12 15.5v2.5"/>
</svg>`;

const TAG_ICONS_META = [
  { key: "végétarien", aliases: ["végétarien", "vegetarien"], label: "Végétarien", className: "dish-tag-veg", svg: LEAF_SVG },
  { key: "cookeo", aliases: ["cookeo"], label: "Cookeo", className: "dish-appliance-tag", svg: COOKEO_SVG },
  { key: "one-pot", aliases: ["one-pot"], label: "One-pot", className: "dish-tag-onepot", svg: ONEPOT_SVG },
  { key: "air fryer", aliases: ["air fryer", "airfryer"], label: "Air fryer", className: "dish-tag-airfryer", svg: AIRFRYER_SVG }
];

function getTagMeta(tag) {
  const lowerTag = String(tag || "").toLowerCase();
  return TAG_ICONS_META.find((item) => item.aliases.includes(lowerTag)) || null;
}

function renderTagsLegendHtml({ spanGrid = false } = {}) {
  return `
    <div class="tags-legend${spanGrid ? " tags-legend-grid-span" : ""}" role="note" aria-label="Légende des icônes">
      <ul class="tags-legend-list">
        ${TAG_ICONS_META.map(
          (item) => `
          <li class="tags-legend-item">
            <span class="dish-tag-icon ${item.className}" aria-hidden="true">${item.svg}</span>
            <span>${item.label}</span>
          </li>`
        ).join("")}
      </ul>
    </div>
  `;
}

function enhanceSearchTagChips(dom) {
  if (!dom.searchFilterChips) return;
  dom.searchFilterChips.querySelectorAll('.search-chip-tag[data-filter^="TAG:"]').forEach((chip) => {
    if (chip.dataset.iconEnhanced === "true") return;
    const tag = chip.dataset.filter.slice(4);
    const meta = getTagMeta(tag);
    if (!meta) return;
    chip.innerHTML = `<span class="dish-tag-icon search-chip-icon ${meta.className}" aria-hidden="true">${meta.svg}</span><span>${meta.label}</span>`;
    chip.dataset.iconEnhanced = "true";
  });
}

function renderDishCardHtml(
  dish,
  { isSelected, isLocked, showCategoryBadge = false, activeSeason = null }
) {
  const tags = Array.isArray(dish.tags) ? dish.tags : [];
  const offSeason = Boolean(activeSeason && !isDishInSeason(dish, activeSeason));
  const tagsHtml = tags.length
    ? `<div class="dish-card-tags">${tags
        .map((tag) => {
          const meta = getTagMeta(tag);
          if (meta) {
            return `<span class="dish-tag-icon ${meta.className}" role="img" aria-label="${meta.label}" title="${meta.label}">${meta.svg}</span>`;
          }
          return `<span class="dish-tag dish-appliance-tag">${tag}</span>`;
        })
        .join("")}</div>`
    : "";
  const offSeasonHtml = offSeason
    ? `<span class="dish-season-badge" title="Recette plutôt pour une autre saison">Hors saison</span>`
    : "";

  const noteItems = String(dish.fatSugarNote || "")
    .split("•")
    .map((part) => part.trim())
    .filter(Boolean);
  const macroItems = [`Protéines : ${dish.proteinLevel}`, ...noteItems];
  const macrosListHtml = `
    <ul class="dish-macros-list">
      ${macroItems.map((item) => `<li>${item}</li>`).join("")}
    </ul>
  `;

  const scoreColorClass =
    dish.score >= 80
      ? "grade-a"
      : dish.score >= 65
      ? "grade-b"
      : dish.score >= 50
      ? "grade-c"
      : "grade-d";

  const catClass = dish.category.toLowerCase();
  const imageSrc = dish.image || `./assets/recipes/${dish.id}.svg`;
  const catBadgeHtml = showCategoryBadge
    ? `<span class="cat-badge-xs grade-${catClass}" title="Catégorie ${dish.category}">${dish.category}</span>`
    : "";

  return `
    <button
      type="button"
      class="dish-card dish-card-horizontal ${isSelected ? "is-selected" : ""} ${isLocked ? "is-quota-locked" : ""} ${offSeason ? "is-off-season" : ""}"
      data-dish-id="${dish.id}"
      aria-pressed="${isSelected}"
    >
      <div class="dish-thumb dish-thumb-${catClass}" aria-hidden="true">
        <img
          src="${imageSrc}"
          alt=""
          loading="lazy"
          decoding="async"
          width="88"
          height="88"
          class="dish-thumb-img"
        >
        <span class="dish-thumb-fallback-letter">${dish.category}</span>
        ${isSelected ? `<span class="dish-selected-check">${CHECK_SVG}</span>` : ""}
      </div>

      <div class="dish-card-content">
        <span class="dish-title">${dish.name}</span>
        ${macrosListHtml}
        ${offSeasonHtml}
      </div>

      <div class="dish-card-aside">
        <div class="dish-card-scores">
          ${catBadgeHtml}
          <span class="dish-score-pill ${scoreColorClass}" aria-label="Note ${dish.score} sur 100">${dish.score}</span>
        </div>
        ${tagsHtml}
      </div>
    </button>
  `;
}

function renderCategoryTabPanel(catCode, dom, state, quotas, counts) {
  const container = dom.categoryPanels?.[catCode];
  if (!container) return;

  const meta = CATEGORIES_META[catCode];
  const dishesInCat = state.dishes.filter((d) => d.category === catCode);
  const q = quotas[catCode];
  const current = counts[catCode];
  const isUnlimited = !Number.isFinite(q.max);
  const isCategoryFull = !isUnlimited && current >= q.max;

  const quotaPillHtml = isUnlimited ? `${current} / ${INFINITY_SVG}` : `${current} / ${q.max}`;
  const quotaAriaLabel = isUnlimited
    ? `${current} sélectionné${current > 1 ? "s" : ""}, illimité`
    : `${current} sur ${q.max} max conseillé`;

  const activeSeason = getEffectiveSeason(state.seasonFilter);
  const cardsHtml = dishesInCat
    .map((dish) => {
      const isSelected = state.selectedDishIds.has(dish.id);
      const isLocked = state.strictQuotas && !isSelected && isCategoryFull;
      return renderDishCardHtml(dish, {
        isSelected,
        isLocked,
        showCategoryBadge: false,
        activeSeason
      });
    })
    .join("");

  container.innerHTML = `
    <section class="category-section category-section-${catCode.toLowerCase()}" aria-labelledby="cat-heading-${catCode}">
      <div class="category-section-inner container">
        <div class="category-banner">
          <div class="category-banner-left">
            <div class="nutri-grade-circle ${meta.badgeClass}" aria-hidden="true">${catCode}</div>
            <div>
              <h2 id="cat-heading-${catCode}">${meta.title}</h2>
              <p>${meta.subtitle}</p>
            </div>
          </div>
          <span class="category-quota-pill ${meta.quotaTagClass}" aria-label="${quotaAriaLabel}">${quotaPillHtml}</span>
        </div>

        ${renderTagsLegendHtml()}

        <div class="dishes-grid">
          ${cardsHtml || `<div class="empty-state-box">Aucun plat dans cette catégorie.</div>`}
        </div>
      </div>
    </section>
  `;
}

function renderSearchPanel(dom, state, quotas, counts) {
  if (!dom.searchResultsContainer) return;

  const query = normalizeSearchText(state.searchQuery.trim());
  const isTagFilter = state.activeFilter.startsWith("TAG:");
  const isSeasonFilter = state.activeFilter === "SEASON:CURRENT";
  const activeTag = isTagFilter ? state.activeFilter.slice(4) : null;
  const activeSeason = getEffectiveSeason(state.seasonFilter);

  const filtered = state.dishes.filter((dish) => {
    if (
      !isTagFilter &&
      !isSeasonFilter &&
      state.activeFilter !== "ALL" &&
      dish.category !== state.activeFilter
    ) {
      return false;
    }
    if (isSeasonFilter && !isDishInSeason(dish, activeSeason || getEffectiveSeason("auto"))) {
      return false;
    }
    if (activeTag && (!Array.isArray(dish.tags) || !dish.tags.includes(activeTag))) {
      return false;
    }
    if (!query) return true;
    const haystack =
      dish.searchText ||
      normalizeSearchText(
        [
          dish.name,
          dish.rawDescription,
          dish.nutritionHighlight || "",
          ...(Array.isArray(dish.tags) ? dish.tags : [])
        ].join(" ")
      );
    return haystack.includes(query);
  });

  if (dom.searchResultsCount) {
    dom.searchResultsCount.textContent = `${filtered.length} plat${filtered.length > 1 ? "s" : ""}`;
  }

  if (filtered.length === 0) {
    dom.searchResultsContainer.innerHTML = `
      <div class="empty-state-box search-empty-span">
        Aucun plat ne correspond à votre recherche${query ? ` « ${state.searchQuery} »` : ""}.
      </div>
    `;
    return;
  }

  if (dom.searchFilterChips) {
    const seasonChip = dom.searchFilterChips.querySelector('[data-filter="SEASON:CURRENT"]');
    if (seasonChip) {
      const seasonLabel = SEASONS_META[activeSeason || getEffectiveSeason("auto")]?.shortLabel;
      seasonChip.textContent = seasonLabel ? `De saison · ${seasonLabel}` : "De saison";
    }
  }

  dom.searchResultsContainer.innerHTML = filtered
    .map((dish) => {
      const isSelected = state.selectedDishIds.has(dish.id);
      const q = quotas[dish.category];
      const isCategoryFull = Number.isFinite(q.max) && counts[dish.category] >= q.max;
      const isLocked = state.strictQuotas && !isSelected && isCategoryFull;
      return renderDishCardHtml(dish, {
        isSelected,
        isLocked,
        showCategoryBadge: false,
        activeSeason
      });
    })
    .join("");
}

function renderSettingsSelectedList(dom, state) {
  if (!dom.settingsSelectedList) return;

  const selectedDishes = state.dishes.filter((d) => state.selectedDishIds.has(d.id));
  const categoryOrder = { A: 0, B: 1, C: 2, D: 3 };
  selectedDishes.sort(
    (a, b) => (categoryOrder[a.category] ?? 9) - (categoryOrder[b.category] ?? 9) || b.score - a.score
  );

  if (dom.settingsSelectedCount) {
    dom.settingsSelectedCount.textContent = `${selectedDishes.length} / ${state.targetMeals}`;
  }

  if (selectedDishes.length === 0) {
    dom.settingsSelectedList.innerHTML = `
      <div class="empty-state-box search-empty-span">
        Aucun plat sélectionné pour le moment. Choisissez vos repas dans les onglets A, B, C ou D, ou lancez une suggestion équilibrée.
      </div>
    `;
    return;
  }

  const hasAnyTag = selectedDishes.some((d) => Array.isArray(d.tags) && d.tags.length > 0);
  const legendHtml = hasAnyTag ? renderTagsLegendHtml({ spanGrid: true }) : "";

  const activeSeason = getEffectiveSeason(state.seasonFilter);
  dom.settingsSelectedList.innerHTML =
    legendHtml +
    selectedDishes
      .map((dish) =>
        renderDishCardHtml(dish, {
          isSelected: true,
          isLocked: false,
          showCategoryBadge: false,
          activeSeason
        })
      )
      .join("");
}

export function renderCatalog(dom, state, getSelectedCountsByCategory) {
  const quotas = getEffectiveQuotas(state);
  const counts = getSelectedCountsByCategory();

  if (dom.totalDishesCount) {
    dom.totalDishesCount.textContent = String(state.dishes.length);
  }

  ["A", "B", "C", "D"].forEach((catCode) => {
    renderCategoryTabPanel(catCode, dom, state, quotas, counts);
  });

  renderSearchPanel(dom, state, quotas, counts);
  renderSettingsSelectedList(dom, state);
}

export function initCatalogEvents(
  dom,
  state,
  { getSelectedCountsByCategory, onDishToggled, onFilterChange }
) {
  enhanceSearchTagChips(dom);

  if (dom.dishSearchInput) {
    dom.dishSearchInput.addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      onFilterChange();
    });
  }

  if (dom.searchFilterChips) {
    dom.searchFilterChips.addEventListener("click", (e) => {
      const chip = e.target.closest(".search-chip");
      if (!chip) return;
      const filterVal = chip.dataset.filter;
      state.activeFilter = filterVal;

      dom.searchFilterChips.querySelectorAll(".search-chip").forEach((el) => {
        const active = el.dataset.filter === filterVal;
        el.classList.toggle("is-selected", active);
        el.setAttribute("aria-pressed", String(active));
      });

      onFilterChange();
    });
  }

  // Délégation globale sur tous les panneaux contenant des cartes recette
  const handleCardClick = (e) => {
    const card = e.target.closest(".dish-card");
    if (!card) return;

    const dishId = card.dataset.dishId;
    const dish = state.dishes.find((d) => d.id === dishId);
    if (!dish) return;

    if (state.selectedDishIds.has(dishId)) {
      state.selectedDishIds.delete(dishId);
      state.quotaAlertMessage = "";
      onDishToggled(false);
      return;
    }

    if (state.strictQuotas) {
      const quotas = getEffectiveQuotas(state);
      const counts = getSelectedCountsByCategory();
      const maxAllowed = quotas[dish.category].max;

      if (counts[dish.category] >= maxAllowed) {
        state.quotaAlertMessage =
          `Quota atteint pour la Catégorie ${dish.category} (${maxAllowed} max conseillé). ` +
          `Choisissez un plat Cat. A ou B, ou passez les quotas en mode perso dans l'onglet Choix.`;
        onFilterChange(true);
        return;
      }
    }

    state.quotaAlertMessage = "";
    state.selectedDishIds.add(dishId);
    onDishToggled(state.selectedDishIds.size === state.targetMeals);
  };

  if (dom.tabPanelsHost) {
    dom.tabPanelsHost.addEventListener("click", handleCardClick);
  }
}
