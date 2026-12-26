/**
 * Composant Onglets accessibles (A / B / C / D / Recherche / Choix & Quotas).
 * - Gère aria-selected, roving tabindex et navigation clavier (Flèches, Home, End).
 * - Supporte hidden="until-found" avec l'événement beforematch pour la recherche navigateur.
 */

export const TAB_IDS = ["settings", "A", "B", "C", "D", "search"];

export function setActiveTab(dom, state, tabId, { focusTab = false, onTabChange } = {}) {
  const nextTab = TAB_IDS.includes(tabId) ? tabId : "settings";
  state.activeTab = nextTab;

  dom.tabButtons.forEach((btn) => {
    const isSelected = btn.dataset.tab === nextTab;
    btn.setAttribute("aria-selected", String(isSelected));
    btn.setAttribute("tabindex", isSelected ? "0" : "-1");
    if (isSelected) {
      btn.scrollIntoView?.({ block: "nearest", inline: "nearest" });
      if (focusTab) btn.focus();
    }
  });

  dom.tabPanels.forEach((panel) => {
    const isMatch = panel.dataset.tabPanel === nextTab;
    if (isMatch) {
      panel.hidden = false;
      panel.setAttribute("tabindex", "0");
    } else {
      panel.hidden = "until-found";
      panel.removeAttribute("tabindex");
    }
  });

  if (typeof onTabChange === "function") {
    onTabChange(nextTab);
  }
}

export function initTabsEvents(dom, state, { onTabChange } = {}) {
  const tablist = dom.mainTablist;
  if (!tablist || !dom.tabButtons.length) return;

  // Sélection au clic
  tablist.addEventListener("click", (e) => {
    const btn = e.target.closest("[role='tab']");
    if (!btn) return;
    setActiveTab(dom, state, btn.dataset.tab, { onTabChange });
  });

  // Navigation clavier WAI-ARIA (selection follows focus)
  tablist.addEventListener("keydown", (e) => {
    const tabs = Array.from(dom.tabButtons);
    const currentIndex = tabs.findIndex((btn) => btn.dataset.tab === state.activeTab);
    if (currentIndex === -1) return;

    let nextIndex = null;
    if (e.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (e.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      setActiveTab(dom, state, tabs[nextIndex].dataset.tab, {
        focusTab: true,
        onTabChange
      });
    }
  });

  // Synchronise la sélection si la recherche navigateur ("Ctrl+F") révèle un panneau masqué
  dom.tabPanels.forEach((panel) => {
    panel.addEventListener("beforematch", () => {
      setActiveTab(dom, state, panel.dataset.tabPanel, { onTabChange });
    });
  });

  // État initial garanti sur l'onglet Choix
  setActiveTab(dom, state, state.activeTab || "settings");
}
