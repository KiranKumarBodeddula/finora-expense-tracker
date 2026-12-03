
import { Search, Bell, Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import "./Navbar.css";

function Navbar() {
  const navigate = useNavigate();

  const handleAddTransaction = () => {
    navigate("/transactions?add=true");
  };

  return (
    <header className="top-navbar">
      <div className="navbar-heading">
        <span>PERSONAL FINANCE</span>
        <h2>My Workspace</h2>
      </div>

      <div className="navbar-actions">
        <div className="navbar-search">
          <Search size={17} />
          <input type="text" placeholder="Search anything..." />
        </div>

        <button
          className="notification-button"
          aria-label="Notifications"
        >
          <Bell size={19} />
          <span />
        </button>

        <button
          className="add-transaction-button"
          onClick={handleAddTransaction}
        >
          <Plus size={18} />
          <span>Add transaction</span>
        </button>
      </div>
    </header>
  );
}

export default Navbar;
