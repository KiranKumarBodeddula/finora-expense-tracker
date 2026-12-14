import { useContext } from "react";
import { ProductModeContext } from "./productModeContextStore.js";

export function useProductMode() {
  const context = useContext(ProductModeContext);
  if (!context) {
    throw new Error("useProductMode must be used inside ProductModeProvider.");
  }
  return context;
}
