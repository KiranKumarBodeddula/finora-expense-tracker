import { useState } from "react";
import { BriefcaseBusiness, Check, UserRound, UsersRound } from "lucide-react";
import { useProductMode } from "../contexts/useProductMode";
import "./ProductModeSetup.css";

const choices = [
  {
    value: ["personal"],
    title: "Personal",
    description: "Budgets, bills, savings goals, transactions, and group plans.",
    icon: UserRound
  },
  {
    value: ["business"],
    title: "Business",
    description: "Sales, stock, purchases, customers, suppliers, and reports.",
    icon: BriefcaseBusiness
  },
  {
    value: ["personal", "business"],
    title: "Both",
    description: "Keep personal and shop records separate, with a quick mode switch.",
    icon: UsersRound
  }
];

function ProductModeSetup() {
  const { setupComplete, saveModes } = useProductMode();
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");

  if (setupComplete) return null;

  const submit = () => {
    if (!selected) {
      setError("Choose how you plan to use Finora.");
      return;
    }
    try {
      saveModes(selected);
    } catch (saveError) {
      setError(saveError.message);
    }
  };

  return (
    <div className="product-mode-overlay">
      <section className="product-mode-dialog" role="dialog" aria-modal="true" aria-labelledby="product-mode-title">
        <span className="product-eyebrow">WELCOME TO FINORA</span>
        <h1 id="product-mode-title">What would you like to manage?</h1>
        <p>Choose your workspace. Personal and business information stay in separate ledgers.</p>
        <div className="product-mode-choices">
          {choices.map((choice) => {
            const Icon = choice.icon;
            const active = selected === choice.value;
            return (
              <button
                type="button"
                key={choice.title}
                className={`product-mode-choice ${active ? "selected" : ""}`}
                onClick={() => {
                  setSelected(choice.value);
                  setError("");
                }}
                aria-pressed={active}
              >
                <span className="product-mode-choice-icon"><Icon size={20} /></span>
                <span className="product-mode-choice-copy"><strong>{choice.title}</strong><small>{choice.description}</small></span>
                {active && <Check size={18} aria-label="Selected" />}
              </button>
            );
          })}
        </div>
        {error && <p className="product-mode-error" role="alert">{error}</p>}
        <button type="button" className="button-primary product-mode-continue" onClick={submit}>Continue</button>
      </section>
    </div>
  );
}

export default ProductModeSetup;
