
import { useState } from "react";
import Overview from "./Overview";
import QueueManagement from "./QueueManagement";
import Customers from "./Customers";
import Services from "./Services";
import Analytics from "./Analytics";
import CustomerPortal from "./CustomerPortal";
import "./App.css";

const navigation = [
  { id: "overview", label: "Overview", icon: "grid" },
  { id: "queue", label: "Queue Management", icon: "list" },
  { id: "customers", label: "Customers", icon: "users" },
  { id: "services", label: "Services", icon: "layers" },
  { id: "analytics", label: "Analytics", icon: "chart" },
];

function Icon({ name, size = 20 }) {
  const paths = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),

    list: (
      <>
        <path d="M9 6h11M9 12h11M9 18h11" />
        <path d="M4 6h.01M4 12h.01M4 18h.01" />
      </>
    ),

    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="10" cy="7" r="4" />
        <path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),

    layers: (
      <>
        <path d="m12 3 9 5-9 5-9-5 9-5Z" />
        <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
      </>
    ),

    chart: (
      <>
        <path d="M3 3v18h18" />
        <path d="m7 14 4-4 4 3 6-7" />
      </>
    ),

    menu: (
      <>
        <path d="M4 6h16M4 12h16M4 18h16" />
      </>
    ),

    close: (
      <>
        <path d="m18 6-12 12M6 6l12 12" />
      </>
    ),

    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

function App() {
  const [activePage, setActivePage] = useState("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Separate customer portal from the administrator dashboard.
  const currentPath =
    window.location.pathname.replace(/\/+$/, "") || "/";

  if (currentPath === "/customer") {
    return <CustomerPortal />;
  }

  const currentPage = navigation.find(
    (item) => item.id === activePage
  );

  const handleNavigation = (page) => {
    setActivePage(page);
    setMobileMenuOpen(false);
  };

  return (
    <div className="qf-app">

      {/* Mobile navigation overlay */}
      {mobileMenuOpen && (
        <button
          className="qf-mobile-overlay"
          aria-label="Close navigation"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`qf-sidebar ${
          mobileMenuOpen ? "qf-sidebar-open" : ""
        }`}
      >

        {/* Brand */}
        <div className="qf-brand">
          <div className="qf-brand-mark">Q</div>

          <div className="qf-brand-text">
            <span className="qf-brand-name">
              QueueFlow
            </span>

            <span className="qf-brand-caption">
              SMART QUEUE MANAGEMENT
            </span>
          </div>

          <button
            className="qf-mobile-close"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
          >
            <Icon name="close" />
          </button>
        </div>

        {/* Navigation */}
        <div className="qf-sidebar-section">
          <span className="qf-sidebar-label">
            WORKSPACE
          </span>

          <nav className="qf-navigation">
            {navigation.map((item) => (
              <button
                key={item.id}
                className={`qf-nav-item ${
                  activePage === item.id ? "active" : ""
                }`}
                onClick={() => handleNavigation(item.id)}
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Sidebar footer */}
        <div className="qf-sidebar-bottom">
          <div className="qf-admin-profile">
            <div className="qf-profile-avatar">
              A
            </div>

            <div className="qf-profile-details">
              <strong>Administrator</strong>
              <span>QueueFlow Admin</span>
            </div>
          </div>

          <span className="qf-sidebar-version">
            QueueFlow · Version 1.0
          </span>
        </div>
      </aside>

      {/* Main workspace */}
      <main className="qf-main">

        {/* Header */}
        <header className="qf-header">
          <div className="qf-header-left">

            <button
              className="qf-mobile-menu"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Icon name="menu" size={22} />
            </button>

            <div>
              <span className="qf-header-eyebrow">
                ADMINISTRATION
              </span>

              <h1>
                {currentPage?.label || "Overview"}
              </h1>
            </div>
          </div>

          <div className="qf-header-right">
            <div className="qf-system-status">
              <span className="qf-status-dot" />
              System workspace
            </div>

            <button
              className="qf-notification-button"
              aria-label="Notifications"
              title="Notifications"
            >
              <Icon name="bell" />
            </button>
          </div>
        </header>

        {/* Page content */}
        <section className="qf-page-content">

          <div className="qf-page-heading">
            <div>
              <p className="qf-page-subtitle">
                Manage your queues and daily operations.
              </p>
            </div>
          </div>

          {/* Dynamic page rendering */}
          {activePage === "overview" ? (
            <Overview />
          ) : activePage === "queue" ? (
            <QueueManagement />
          ) : activePage === "customers" ? (
            <Customers />
          ) : activePage === "services" ? (
            <Services />
          ) : activePage === "analytics" ? (
            <Analytics />
          ) : (
            <div className="qf-page-placeholder">

              <div className="qf-placeholder-mark">
                <Icon
                  name={currentPage?.icon || "grid"}
                  size={30}
                />
              </div>

              <h2>
                {currentPage?.label || "Dashboard"}
              </h2>

              <p>
                Your {currentPage?.label?.toLowerCase()} workspace
                will appear here.
              </p>

              <span className="qf-placeholder-note">
                Dashboard implementation is in progress.
              </span>

            </div>
          )}

        </section>
      </main>
    </div>
  );
}

export default App;
