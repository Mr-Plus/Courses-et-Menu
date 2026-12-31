/**
 * Point d'entrée de Courses & Menu (v25) :
 * Orchestre l'état global, le chargement de `data/recipes.json`, la persistance locale,
 * la navigation par onglets (A / B / C / D / Recherche / Choix & Quotas) et les composants.
 */

import {
  APP_VERSION,
  STORAGE_KEY,
  VALID_SEASONS,
  getEffectiveQuotas,
  getEffectiveSeason,
  isDishInSeason,
  normalizeRecipe
} from "./constants.js";
import { initTabsEvents } from "./components/tabs.js";
import { initPlannerBarEvents, renderPlannerBar } from "./components/planner-bar.js";
import { initCatalogEvents, renderCatalog } from "./components/catalog.js";
import { initBottomBarEvents, renderBottomBar } from "./components/bottom-bar.js";
import {
  initShoppingDialogEvents,
  openShoppingListPopup,
  renderShoppingPopupContent
} from "./components/shopping-dialog.js";
import { initPwaInstall } from "./components/pwa-install.js";

const state = {
  activeTab: "settings",
  targetMeals: 4,
  seasonFilter: "auto",
  strictQuotas: true,
  customQuotas: { A: null, B: 3, C: 1, D: 1 },
  activeFilter: "ALL",
  searchQuery: "",
  quotaAlertMessage: "",
  dishes: [],
  selectedDishIds: new Set([
    "soupe-butternut",
    "petit-sale",
    "salade-chevre-chaud",
    "raclette"
  ]),
  preparedDishIds: new Set(),
  checkedIngredients: new Set()
};

const dom = {
  mainTablist: document.getElementById("main-tablist"),
  tabButtons: document.querySelectorAll("#main-tablist [role='tab']"),
  tabPanels: document.querySelectorAll(".tab-panels-host > [role='tabpanel']"),
  tabPanelsHost: document.querySelector(".tab-panels-host"),
  categoryPanels: {
    A: document.getElementById("category-panel-A"),
    B: document.getElementById("category-panel-B"),
    C: document.getElementById("category-panel-C"),
    D: document.getElementById("category-panel-D")
  },
  searchResultsContainer: document.getElementById("search-results-container"),
  searchResultsCount: document.getElementById("search-results-count"),
  searchFilterChips: document.getElementById("search-filter-chips"),
  settingsSelectedList: document.getElementById("settings-selected-list"),
  settingsSelectedCount: document.getElementById("settings-selected-count"),
  globalQuotaAlertWrap: document.getElementById("global-quota-alert-wrap"),
  quotaAlertBanner: document.getElementById("quota-alert-banner"),
  bottomBarCount: document.getElementById("bottom-bar-count"),
  bottomBarQuotas: document.getElementById("bottom-bar-quotas"),
  customDaysValue: document.getElementById("custom-days-value"),
  btnDaysMinus: document.getElementById("btn-days-minus"),
  btnDaysPlus: document.getElementById("btn-days-plus"),
  seasonSelect: document.getElementById("season-select"),
  strictModeCheckbox: document.getElementById("strict-mode-checkbox"),
  quotasDetailsMeals: document.getElementById("quotas-details-meals"),
  quotasDetailsGrid: document.getElementById("quotas-details-grid"),
  totalDishesCount: document.getElementById("total-dishes-count"),
  dishSearchInput: document.getElementById("dish-search"),
  selectedMealsCount: document.getElementById("selected-meals-count"),
  selectedMealsList: document.getElementById("selected-meals-list"),
  shoppingStatusSubtitle: document.getElementById("shopping-status-subtitle"),
  btnClearSelection: document.getElementById("btn-clear-selection"),
  ingredientsTotalCount: document.getElementById("ingredients-total-count"),
  ingredientsListContainer: document.getElementById("ingredients-list-container"),
  tooltipsPortal: document.getElementById("tooltips-portal"),
  btnAutoSuggest: document.getElementById("btn-auto-suggest"),
  btnPrintShopping: document.getElementById("btn-print-shopping"),
  btnPrintMenu: document.getElementById("btn-print-menu"),
  printDocumentTitle: document.getElementById("print-document-title"),
  printDateSummary: document.getElementById("print-date-summary"),
  shoppingListDialog: document.getElementById("shopping-list-dialog"),
  pwaInstallDialog: document.getElementById("pwa-install-dialog"),
  btnInstallApp: document.getElementById("btn-install-app"),
  aiScriptData: document.getElementById("ai-shopping-list-data"),
  btnCopyAiPrompt: document.getElementById("btn-copy-ai-prompt"),
  copyPromptLabel: document.getElementById("copy-prompt-label")
};

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (Number.isFinite(Number(saved.targetMeals)) && saved.targetMeals >= 1) {
      state.targetMeals = Number(saved.targetMeals);
    }
    if (
      saved.seasonFilter === "auto" ||
      saved.seasonFilter === "all" ||
      VALID_SEASONS.includes(saved.seasonFilter)
    ) {
      state.seasonFilter = saved.seasonFilter;
    }
    if (typeof saved.strictQuotas === "boolean") {
      state.strictQuotas = saved.strictQuotas;
    }
    if (saved.customQuotas && typeof saved.customQuotas === "object") {
      state.customQuotas = {
        A: saved.customQuotas.A === undefined ? null : saved.customQuotas.A,
        B: saved.customQuotas.B === undefined ? 3 : saved.customQuotas.B,
        C: saved.customQuotas.C === undefined ? 1 : saved.customQuotas.C,
        D: saved.customQuotas.D === undefined ? 1 : saved.customQuotas.D
      };
    }
    if (Array.isArray(saved.selectedDishIds)) {
      state.selectedDishIds = new Set(saved.selectedDishIds);
    }
    if (Array.isArray(saved.preparedDishIds)) {
      state.preparedDishIds = new Set(saved.preparedDishIds);
    }
    if (Array.isArray(saved.checkedIngredients)) {
      state.checkedIngredients = new Set(saved.checkedIngredients);
    }
  } catch {
    // Ignore erreurs de lecture localStorage
  }
}

function savePersistedState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        targetMeals: state.targetMeals,
        seasonFilter: state.seasonFilter,
        strictQuotas: state.strictQuotas,
        customQuotas: state.customQuotas,
        selectedDishIds: Array.from(state.selectedDishIds),
        preparedDishIds: Array.from(state.preparedDishIds),
        checkedIngredients: Array.from(state.checkedIngredients)
      })
    );
  } catch {
    // Ignore erreurs d'écriture localStorage
  }
}

function getSelectedCountsByCategory() {
  const counts = { A: 0, B: 0, C: 0, D: 0 };
  for (const id of state.selectedDishIds) {
    const dish = state.dishes.find((d) => d.id === id);
    if (dish) counts[dish.category]++;
  }
  return counts;
}

function renderAll() {
  savePersistedState();
  renderPlannerBar(dom, state, getSelectedCountsByCategory);
  renderBottomBar(dom, state, getSelectedCountsByCategory);
  renderCatalog(dom, state, getSelectedCountsByCategory);
  renderShoppingPopupContent(dom, state, savePersistedState);
}

function autoSuggestBalancedMenu() {
  const target = state.targetMeals;
  const quotas = getEffectiveQuotas(state);
  const activeSeason = getEffectiveSeason(state.seasonFilter);
  const pickRandom = (arr, count) => {
    if (count <= 0) return [];
    const inSeason = activeSeason ? arr.filter((d) => isDishInSeason(d, activeSeason)) : arr;
    const pool = [...inSeason].sort(() => Math.random() - 0.5);
    if (pool.length >= count) return pool.slice(0, count);
    const extra = arr
      .filter((d) => !inSeason.includes(d))
      .sort(() => Math.random() - 0.5);
    return [...pool, ...extra].slice(0, count);
  };

  const dishesA = state.dishes.filter((d) => d.category === "A");
  const dishesB = state.dishes.filter((d) => d.category === "B");
  const dishesC = state.dishes.filter((d) => d.category === "C");
  const dishesD = state.dishes.filter((d) => d.category === "D");

  const chosen = [];

  if (target === 1) {
    chosen.push(...pickRandom(dishesA, 1));
  } else if (target === 2) {
    chosen.push(...pickRandom(dishesB, 1));
    chosen.push(...pickRandom(dishesA, 1));
  } else {
    const countD = Math.min(1, quotas.D.max);
    const countC = Math.min(target >= 4 ? 1 : 0, quotas.C.max);
    const remaining = target - countD - countC;
    const countB = Math.floor(remaining / 2);
    const countA = Math.max(0, remaining - countB);

    chosen.push(...pickRandom(dishesD, countD));
    chosen.push(...pickRandom(dishesC, countC));
    chosen.push(...pickRandom(dishesB, countB));
    chosen.push(...pickRandom(dishesA, countA));
  }

  state.selectedDishIds = new Set(chosen.map((d) => d.id));
  state.checkedIngredients.clear();
  renderAll();
  openShoppingListPopup(dom);
}

async function loadRecipesDatabase() {
  try {
    const response = await fetch("./data/recipes.json", { cache: "no-cache" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const list = Array.isArray(data) ? data : Array.isArray(data.recipes) ? data.recipes : [];
    state.dishes = list.map(normalizeRecipe).sort((a, b) => b.score - a.score);
  } catch (err) {
    console.error("Erreur lors du chargement de data/recipes.json :", err);
  }
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  const doRegister = () => {
    navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(() => {});
  };
  if (document.readyState === "complete") {
    doRegister();
  } else {
    window.addEventListener("load", doRegister, { once: true });
  }
}

async function bootstrap() {
  const versionEl = document.getElementById("app-version");
  if (versionEl) versionEl.textContent = APP_VERSION;

  loadPersistedState();

  initTabsEvents(dom, state, {
    onTabChange: (tabId) => {
      if (tabId === "search" && dom.dishSearchInput) {
        setTimeout(() => dom.dishSearchInput.focus({ preventScroll: true }), 40);
      }
      if (state.quotaAlertMessage && tabId !== state.activeTab) {
        state.quotaAlertMessage = "";
      }
    }
  });

  initPlannerBarEvents(dom, state, {
    onStateChange: renderAll,
    onAutoSuggest: autoSuggestBalancedMenu
  });

  initCatalogEvents(dom, state, {
    getSelectedCountsByCategory,
    onDishToggled: (reachedTarget) => {
      renderAll();
      if (reachedTarget) openShoppingListPopup(dom);
    },
    onFilterChange: (isQuotaAlert = false) => {
      if (isQuotaAlert) {
        renderPlannerBar(dom, state, getSelectedCountsByCategory);
      } else {
        renderCatalog(dom, state, getSelectedCountsByCategory);
      }
    }
  });

  initBottomBarEvents(dom, state, { onClear: renderAll });

  initShoppingDialogEvents(dom, state, {
    onStateChange: renderAll,
    onPopupContentChange: () => renderShoppingPopupContent(dom, state, savePersistedState)
  });

  initPwaInstall(dom);
  registerServiceWorker();

  // Synchronise la hauteur de la barre d'onglets sticky pour le bandeau de catégorie
  const tabsNav = document.querySelector(".app-tabs-nav");
  if (tabsNav) {
    const syncTabsHeight = () => {
      document.documentElement.style.setProperty(
        "--app-tabs-height",
        `${tabsNav.offsetHeight}px`
      );
    };
    syncTabsHeight();
    if (typeof ResizeObserver === "function") {
      new ResizeObserver(syncTabsHeight).observe(tabsNav);
    }
  }

  await loadRecipesDatabase();
  renderAll();
}

bootstrap();
