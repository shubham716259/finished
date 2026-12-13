import { useState, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { NavLink, Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import { usePlanner } from "../context/PlannerContext";
import { selectFavoritesCount } from "../store/favoritesSlice";
import { dropdownVariants } from "../utils/motionVariants";

import "../styles/navbar.css";

import { GiKnifeFork } from "react-icons/gi";

import {
  FaHome,
  FaHeart,
  FaInfoCircle,
  FaUser,
  FaUserCheck,
  FaSignOutAlt,
  FaCalendarAlt,
  FaShoppingCart,
  FaDice,
  FaChevronDown,
} from "react-icons/fa";

import { MdRestaurantMenu } from "react-icons/md";

const NAV_ITEMS = [
  { to: "/", label: "Home", icon: FaHome, end: true },
  { to: "/recipes", label: "Recipes", icon: MdRestaurantMenu },
  { to: "/planner", label: "Planner", icon: FaCalendarAlt, badgeType: "planner" },
  { to: "/favorites", label: "Favorites", icon: FaHeart, badgeType: "favorites" },
  { to: "/shopping", label: "Shopping", icon: FaShoppingCart },
  { to: "/surprise", label: "Surprise Me", icon: FaDice },
  { to: "/about", label: "About", icon: FaInfoCircle },
];

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  const { isLoggedIn, user, logout } = useAuth();
  const favoritesCount = useSelector(selectFavoritesCount);
  const { totalPlannedCount } = usePlanner();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close dropdown on click outside or Escape
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleLogout = () => {
    logout();
    setDropdownOpen(false);
    navigate("/");
  };

  return (
    <nav className={`navbar ${scrolled ? "scrolled" : ""}`} aria-label="Main navigation">
      {/* Brand Logo on the left */}
      <Link to="/" className="logo" aria-label="CookFusion Home">
        <GiKnifeFork aria-hidden="true" />
        <span>CookFusion</span>
      </Link>

      {/* Unified Single Glass Navigation Panel */}
      <ul className="nav-links">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end, badgeType }) => {
          const badgeCount =
            badgeType === "planner"
              ? totalPlannedCount
              : badgeType === "favorites"
              ? favoritesCount
              : 0;

          return (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                title={label}
                aria-label={label}
                className={({ isActive }) => (isActive ? "active" : "")}
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="navbar-active-pill"
                        className="nav-active-pill"
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                        aria-hidden="true"
                      />
                    )}
                    <Icon aria-hidden="true" />
                    <span className="nav-link-label">{label}</span>
                    {badgeCount > 0 && (
                      <span
                        className={`nav-badge ${
                          badgeType === "favorites" ? "fav-badge" : "planner-badge"
                        }`}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            </li>
          );
        })}
      </ul>

      {/* Auth State Button */}
      {isLoggedIn ? (
        <div className="user-menu-container" ref={dropdownRef}>
          <button
            type="button"
            className="already-logged-btn"
            onClick={() => setDropdownOpen((prev) => !prev)}
            aria-expanded={dropdownOpen}
            aria-haspopup="menu"
            aria-label="User Account Menu"
          >
            <div className="status-indicator" aria-hidden="true" />
            <FaUserCheck className="logged-icon" aria-hidden="true" />
            <span className="logged-text">
              {user?.name ? `${user.name.split(" ")[0]} · Logged In` : "Logged In"}
            </span>
            <FaChevronDown
              className={`chevron-icon ${dropdownOpen ? "open" : ""}`}
              aria-hidden="true"
            />
          </button>

          <AnimatePresence>
            {dropdownOpen && (
              <motion.div
                className="user-dropdown-panel"
                role="menu"
                variants={dropdownVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
              >
                <div className="user-dropdown-header">
                  <div className="user-avatar-circle" aria-hidden="true">
                    {user?.name ? user.name.charAt(0).toUpperCase() : "U"}
                  </div>
                  <div className="user-info-text">
                    <span className="user-display-name">
                      {user?.name || "CookFusion Chef"}
                    </span>
                    <span className="user-display-email">
                      {user?.email || "chef@cookfusion.com"}
                    </span>
                    <div className="logged-status-pill">
                      <span className="pulse-dot" aria-hidden="true" />
                      Logged In
                    </div>
                  </div>
                </div>

                <div className="dropdown-divider" />

                <div className="user-dropdown-actions">
                  <Link
                    to="/login"
                    role="menuitem"
                    className="dropdown-action-btn view-account"
                    onClick={() => setDropdownOpen(false)}
                  >
                    <FaUser aria-hidden="true" />
                    <span>Account Status</span>
                  </Link>

                  <button
                    type="button"
                    role="menuitem"
                    className="dropdown-action-btn logout-action"
                    onClick={handleLogout}
                  >
                    <FaSignOutAlt aria-hidden="true" />
                    <span>Log Out</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ) : (
        <Link to="/login" className="login-btn">
          <FaUser aria-hidden="true" />
          <span>Login</span>
        </Link>
      )}
    </nav>
  );
};

export default Navbar;
