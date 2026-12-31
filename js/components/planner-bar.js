/**
 * Composant Onglet Choix & Quotas (fusionnés) :
 * - Stepper [-] N plats [+] et [-] N pers. [+]
 * - Bouton Suggestion équilibrée
 * - Interrupteur Mode auto / perso
 * - 4 cartes Quotas A/B/C/D avec jauge de progression et steppers en mode perso
 * - Bandeau d'alerte quota global
 */

import {
  CATEGORIES_META,
  SEASONS_META,
  getCurrentSeason,
  getEffectiveQuotas
} from "../constants.js";

const QUOTA_DESCRIPTIONS = {
  A: () => "À volonté",
  B: (max) =>
    Number.isFinite(max)
      ? `Max ${max} plat${max > 1 ? "s" : ""} équilibré${max > 1 ? "s" : ""}`
      : "Illimité",
  C: (max) =>
    max === 0
      ? "Pour 1 repas, privilégiez A/B"
      : Number.isFinite(max)
      ? `${max} plat${max > 1 ? "s" : ""} modéré${max > 1 ? "s" : ""} max`
      : "Illimité",
  D: (max) =>
    max === 0
      ? "Aucun plat riche pour 1 repas"
      : Number.isFinite(max)
      ? `${max} plat${max > 1 ? "s" : ""} gourmand${max > 1 ? "s" : ""} max`
      : "Illimité"
};

export function renderPlannerBar(dom, state, getSelectedCountsByCategory) {
  if (dom.customDaysValue) {
    dom.customDaysValue.textContent = `${state.targetMeals} plat${state.targetMeals > 1 ? "s" : ""}`;
  }

  if (dom.seasonSelect) {
    const autoOpt = dom.seasonSelect.querySelector('option[value="auto"]');
    if (autoOpt) {
      const current = SEASONS_META[getCurrentSeason()]?.label || "";
      autoOpt.textContent = `De saison (${current})`;
    }
    dom.seasonSelect.value = state.seasonFilter || "auto";
  }

  if (dom.strictModeCheckbox) {
    dom.strictModeCheckbox.checked = state.strictQuotas;
  }

  if (dom.quotasDetailsMeals) {
    dom.quotasDetailsMeals.textContent = `${state.targetMeals} plat${state.targetMeals > 1 ? "s" : ""}`;
  }

  if (dom.quotasDetailsGrid) {
    const quotas = getEffectiveQuotas(state);
    const counts =
      typeof getSelectedCountsByCategory === "function"
        ? getSelectedCountsByCategory()
        : { A: 0, B: 0, C: 0, D: 0 };
    const isCustom = !state.strictQuotas;

    dom.quotasDetailsGrid.innerHTML = ["A", "B", "C", "D"]
      .map((code) => {
        const meta = CATEGORIES_META[code];
        const maxVal = quotas[code].max;
        const current = counts[code] || 0;
        const isUnlimited = !Number.isFinite(maxVal);
        const label = isUnlimited ? `${current} / ∞` : `${current} / ${maxVal}`;
        const shortVal = isUnlimited ? "∞" : String(maxVal);
        const desc = QUOTA_DESCRIPTIONS[code](maxVal);
        const pct = isUnlimited
          ? Math.min(100, current * 20)
          : maxVal === 0
          ? current > 0
            ? 100
            : 0
          : Math.min(100, Math.round((current / maxVal) * 100));
        const isOver = !isUnlimited && current > maxVal;

        return `
          <div class="quota-detail-chip quota-card-${code.toLowerCase()} ${isCustom ? "is-editable" : ""} ${isOver ? "is-over" : ""}">
            <div class="quota-detail-top">
              <span class="quota-cat-tag ${meta.quotaTagClass}">Cat. ${code}</span>
              <strong class="quota-ratio-label">${label}</strong>
            </div>

            <div class="quota-progress-track" aria-hidden="true">
              <div class="quota-progress-fill grade-${code.toLowerCase()}" style="width: ${pct}%"></div>
            </div>

            ${
              isCustom
                ? `
                  <div class="quota-custom-stepper" role="group" aria-label="Ajuster le maximum pour la catégorie ${code}">
                    <button type="button" class="quota-step-btn" data-quota-cat="${code}" data-quota-delta="-1" aria-label="Diminuer Catégorie ${code}">−</button>
                    <span class="quota-step-val">${shortVal}</span>
                    <button type="button" class="quota-step-btn" data-quota-cat="${code}" data-quota-delta="1" aria-label="Augmenter Catégorie ${code}">+</button>
                  </div>
                `
                : `<span class="quota-detail-desc">${desc}</span>`
            }
          </div>
        `;
      })
      .join("");
  }

  const hasAlert = Boolean(state.quotaAlertMessage);
  if (dom.globalQuotaAlertWrap) {
    dom.globalQuotaAlertWrap.hidden = !hasAlert;
  }
  if (dom.quotaAlertBanner) {
    dom.quotaAlertBanner.textContent = state.quotaAlertMessage || "";
  }
}

export function initPlannerBarEvents(dom, state, { onStateChange, onAutoSuggest }) {
  if (dom.btnDaysMinus) {
    dom.btnDaysMinus.addEventListener("click", () => {
      if (state.targetMeals > 1) {
        state.targetMeals--;
        state.quotaAlertMessage = "";
        onStateChange();
      }
    });
  }

  if (dom.btnDaysPlus) {
    dom.btnDaysPlus.addEventListener("click", () => {
      const maxMeals = Math.max(21, state.dishes.length);
      if (state.targetMeals < maxMeals) {
        state.targetMeals++;
        state.quotaAlertMessage = "";
        onStateChange();
      }
    });
  }

  if (dom.seasonSelect) {
    dom.seasonSelect.addEventListener("change", (e) => {
      state.seasonFilter = e.target.value || "auto";
      onStateChange();
    });
  }

  if (dom.strictModeCheckbox) {
    dom.strictModeCheckbox.addEventListener("change", (e) => {
      state.strictQuotas = e.target.checked;
      state.quotaAlertMessage = "";
      onStateChange();
    });
  }

  if (dom.quotasDetailsGrid) {
    dom.quotasDetailsGrid.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-quota-cat]");
      if (!btn || state.strictQuotas) return;

      const cat = btn.dataset.quotaCat;
      const delta = Number(btn.dataset.quotaDelta);
      const current = state.customQuotas[cat];

      if (delta < 0) {
        if (current === null) {
          state.customQuotas[cat] = Math.max(1, state.targetMeals);
        } else if (current > 0) {
          state.customQuotas[cat] = current - 1;
        }
      } else if (delta > 0) {
        if (current === null) return;
        if (current >= 10) {
          state.customQuotas[cat] = null; // Illimité (∞)
        } else {
          state.customQuotas[cat] = current + 1;
        }
      }

      onStateChange();
    });
  }

  if (dom.btnAutoSuggest) {
    dom.btnAutoSuggest.addEventListener("click", () => {
      state.quotaAlertMessage = "";
      onAutoSuggest();
    });
  }
}
