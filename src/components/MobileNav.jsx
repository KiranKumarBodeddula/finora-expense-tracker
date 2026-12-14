import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Target,
  Users,
  Wallet,
  ShoppingCart,
  Package,
  Truck,
  ChartNoAxesCombined
} from "lucide-react";
import "./MobileNav.css";
import { useProductMode } from "../contexts/useProductMode";

const personalItems = [
  { path: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { path: "/budgets", label: "Budgets", icon: Wallet },
  { path: "/goals", label: "Goals", icon: Target },
  { path: "/groups", label: "Groups", icon: Users },
  { path: "/activity", label: "Activity", icon: ChartNoAxesCombined }
];
const businessItems = [
  { path: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { path: "/business/sales", label: "Sales", icon: ShoppingCart },
  { path: "/business/products", label: "Stock", icon: Package },
  { path: "/business/purchases", label: "Purchases", icon: Truck },
  { path: "/business/reports", label: "Reports", icon: ChartNoAxesCombined }
];

function MobileNav() {
  const { activeMode } = useProductMode();
  const items = activeMode === "business" ? businessItems : personalItems;
  return (
    <nav className="mobile-bottom-nav" aria-label="Main navigation">
      {items.map(({ path, label, icon: Icon, end }) => (
        <NavLink
          key={path}
          to={path}
          end={end}
          className={({ isActive }) =>
            isActive ? "mobile-bottom-link active" : "mobile-bottom-link"
          }
        >
          <Icon size={19} aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export default MobileNav;
