import { useState } from "react";
import { getFinanceStorageKey } from "../utils/financeStorage";
import { ProductModeContext } from "./productModeContextStore.js";
const MODES_KEY = getFinanceStorageKey("product_modes");
const ACTIVE_MODE_KEY = getFinanceStorageKey("active_product_mode");
const SETUP_KEY = getFinanceStorageKey("product_mode_setup");

function readModes() {
  try {
    const saved = JSON.parse(localStorage.getItem(MODES_KEY) || '["personal"]');
    const modes = Array.isArray(saved)
      ? saved.filter((mode) => mode === "personal" || mode === "business")
      : [];
    return [...new Set(modes)];
  } catch (error) {
    console.error("Unable to load product modes:", error);
    return ["personal"];
  }
}

function readSetupComplete() {
  try {
    return localStorage.getItem(SETUP_KEY) === "true";
  } catch (error) {
    console.error("Unable to load product setup state:", error);
    return false;
  }
}

export function ProductModeProvider({ children }) {
  const [modes, setModes] = useState(readModes);
  const [setupComplete, setSetupComplete] = useState(readSetupComplete);
  const [activeMode, setActiveMode] = useState(() => {
    try {
      return localStorage.getItem(ACTIVE_MODE_KEY) || "personal";
    } catch (error) {
      console.error("Unable to load active product mode:", error);
      return "personal";
    }
  });

  const saveModes = (nextModes) => {
    const normalized = [...new Set(nextModes)].filter(
      (mode) => mode === "personal" || mode === "business"
    );
    if (!normalized.length) {
      throw new Error("Choose Personal, Business, or Both to continue.");
    }
    const nextActiveMode = normalized.includes(activeMode)
      ? activeMode
      : normalized[0];
    try {
      localStorage.setItem(MODES_KEY, JSON.stringify(normalized));
      localStorage.setItem(ACTIVE_MODE_KEY, nextActiveMode);
      localStorage.setItem(SETUP_KEY, "true");
      setModes(normalized);
      setActiveMode(nextActiveMode);
      setSetupComplete(true);
      window.dispatchEvent(new Event("finora:mode-updated"));
    } catch (error) {
      console.error("Unable to save product modes:", error);
      throw new Error("Unable to save your product mode in this browser.", {
        cause: error
      });
    }
  };

  const changeActiveMode = (mode) => {
    if (!modes.includes(mode)) {
      throw new Error("That product mode is not enabled for this account.");
    }
    try {
      localStorage.setItem(ACTIVE_MODE_KEY, mode);
      setActiveMode(mode);
      window.dispatchEvent(new Event("finora:mode-updated"));
    } catch (error) {
      console.error("Unable to switch product mode:", error);
      throw new Error("Unable to switch product mode in this browser.", {
        cause: error
      });
    }
  };

  const value = {
    modes,
    activeMode,
    setupComplete,
    saveModes,
    changeActiveMode
  };

  return (
    <ProductModeContext.Provider value={value}>
      {children}
    </ProductModeContext.Provider>
  );
}
