
import { useCallback, useEffect, useState } from "react";
import { checkHealth, getServices, getTokens } from "./api";
import "./Overview.css";

function formatDate(dateString) {
  if (!dateString) return "—";

  const date = new Date(
    dateString.includes("Z") ? dateString : `${dateString.replace(" ", "T")}Z`
  );

  if (Number.isNaN(date.getTime())) return dateString;

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function StatusBadge({ status }) {
  const className = status?.toLowerCase() || "unknown";

  return (
    <span className={`overview-status ${className}`}>
      {status || "Unknown"}
    </span>
  );
}

function StatCard({ label, value, description, icon, loading }) {
  return (
    <article className="overview-stat-card">
      <div className="overview-stat-top">
        <span className="overview-stat-label">{label}</span>
        <span className="overview-stat-icon">{icon}</span>
      </div>

      <strong className="overview-stat-value">
        {loading ? "—" : value}
      </strong>

      <span className="overview-stat-description">
        {description}
      </span>
    </article>
  );
}

export default function Overview() {
  const [services, setServices] = useState([]);
  const [tokens, setTokens] = useState([]);
  const [backendStatus, setBackendStatus] = useState("checking");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setError("");

    try {
      const [health, serviceData, tokenData] = await Promise.all([
        checkHealth(),
        getServices(),
        getTokens(),
      ]);

      setBackendStatus(
        health?.status === "healthy" ? "connected" : "disconnected"
      );

      setServices(Array.isArray(serviceData) ? serviceData : []);
      setTokens(Array.isArray(tokenData) ? tokenData : []);
    } catch (err) {
      setBackendStatus("disconnected");
      setError(err.message || "Unable to load dashboard information.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();

    // Refresh dashboard data periodically.
    const interval = setInterval(loadDashboard, 15000);

    return () => clearInterval(interval);
  }, [loadDashboard]);

  const totalCustomers = tokens.length;

  const waitingCustomers = tokens.filter(
    (token) => token.status === "Waiting"
  ).length;

  const servingCustomers = tokens.filter(
    (token) => token.status === "Serving"
  ).length;

  const completedCustomers = tokens.filter(
    (token) => token.status === "Completed"
  ).length;

  const recentTokens = [...tokens]
    .sort((a, b) => {
      const dateA = new Date(a.created_at).getTime();
      const dateB = new Date(b.created_at).getTime();

      return dateB - dateA;
    })
    .slice(0, 6);

  const maxServiceTokens = Math.max(
    1,
    ...services.map((service) => service.total_tokens)
  );

  return (
    <div className="overview-page">
      <div className="overview-welcome">
        <div>
          <span className="overview-eyebrow">
            QUEUE OPERATIONS
          </span>

          <h2>Welcome to your workspace</h2>

          <p>
            Monitor customer activity and manage your service queues.
          </p>
        </div>

        <button
          className="overview-refresh-button"
          onClick={loadDashboard}
          disabled={loading}
        >
          <span aria-hidden="true">↻</span>
          Refresh
        </button>
      </div>

      <div className="overview-connection-row">
        <span
          className={`overview-connection-dot ${backendStatus}`}
        />

        {backendStatus === "connected"
          ? "Backend connected"
          : backendStatus === "checking"
            ? "Checking backend connection..."
            : "Backend disconnected"}
        
        <span className="overview-update-note">
          Auto-refresh every 15 seconds
        </span>
      </div>

      {error && (
        <div className="overview-error" role="alert">
          <strong>Unable to load dashboard</strong>
          <p>{error}</p>
          <button onClick={loadDashboard}>Try again</button>
        </div>
      )}

      <section className="overview-stats-grid">
        <StatCard
          label="Total Customers"
          value={totalCustomers}
          description="All recorded tokens"
          icon="01"
          loading={loading}
        />

        <StatCard
          label="Waiting"
          value={waitingCustomers}
          description="Customers in queue"
          icon="02"
          loading={loading}
        />

        <StatCard
          label="Currently Serving"
          value={servingCustomers}
          description="Active service"
          icon="03"
          loading={loading}
        />

        <StatCard
          label="Completed"
          value={completedCustomers}
          description="Successfully served"
          icon="04"
          loading={loading}
        />
      </section>

      <section className="overview-content-grid">
        <article className="overview-panel overview-services-panel">
          <div className="overview-panel-heading">
            <div>
              <h3>Service Overview</h3>
              <p>Queue performance by service</p>
            </div>

            <span className="overview-panel-count">
              {services.length} Services
            </span>
          </div>

          {loading ? (
            <div className="overview-empty">
              Loading services...
            </div>
          ) : services.length === 0 ? (
            <div className="overview-empty">
              <h4>No services registered</h4>
              <p>Create a service to start managing queues.</p>
            </div>
          ) : (
            <div className="overview-service-list">
              {services.map((service) => (
                <div
                  className="overview-service-item"
                  key={service.service_name}
                >
                  <div className="overview-service-details">
                    <div>
                      <strong>{service.service_name}</strong>
                      <span>
                        {service.total_tokens} total customers
                      </span>
                    </div>

                    <strong className="overview-service-percentage">
                      {Number(service.completion_rate).toFixed(1)}%
                    </strong>
                  </div>

                  <div className="overview-progress-track">
                    <div
                      className="overview-progress-fill"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(0, service.completion_rate)
                        )}%`,
                      }}
                    />
                  </div>

                  <div className="overview-service-metrics">
                    <span>Waiting: {service.waiting}</span>
                    <span>Serving: {service.serving}</span>
                    <span>Completed: {service.completed}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="overview-panel overview-distribution-panel">
          <div className="overview-panel-heading">
            <div>
              <h3>Queue Distribution</h3>
              <p>Current customer status</p>
            </div>
          </div>

          <div className="overview-distribution-total">
            <strong>{loading ? "—" : totalCustomers}</strong>
            <span>Total tokens</span>
          </div>

          {[
            {
              label: "Waiting",
              value: waitingCustomers,
              color: "waiting",
            },
            {
              label: "Serving",
              value: servingCustomers,
              color: "serving",
            },
            {
              label: "Completed",
              value: completedCustomers,
              color: "completed",
            },
            {
              label: "Cancelled",
              value: tokens.filter(
                (token) => token.status === "Cancelled"
              ).length,
              color: "cancelled",
            },
          ].map((item) => (
            <div
              className="overview-distribution-item"
              key={item.label}
            >
              <div className="overview-distribution-label">
                <span className={`distribution-dot ${item.color}`} />
                <span>{item.label}</span>
                <strong>{loading ? "—" : item.value}</strong>
              </div>

              <div className="overview-distribution-track">
                <div
                  className={`overview-distribution-fill ${item.color}`}
                  style={{
                    width: `${
                      totalCustomers
                        ? (item.value / totalCustomers) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          ))}

          <div className="overview-distribution-footer">
            <span>Registered services</span>
            <strong>{loading ? "—" : services.length}</strong>
          </div>
        </article>
      </section>

      <section className="overview-panel overview-recent-panel">
        <div className="overview-panel-heading">
          <div>
            <h3>Recent Customer Activity</h3>
            <p>Latest generated tokens</p>
          </div>

          <span className="overview-panel-count">
            Latest 6 records
          </span>
        </div>

        <div className="overview-table-wrapper">
          <table className="overview-table">
            <thead>
              <tr>
                <th>Token</th>
                <th>Customer</th>
                <th>Service</th>
                <th>Status</th>
                <th>Created At</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" className="overview-table-empty">
                    Loading customer activity...
                  </td>
                </tr>
              ) : recentTokens.length === 0 ? (
                <tr>
                  <td colSpan="5" className="overview-table-empty">
                    No customer records available yet.
                  </td>
                </tr>
              ) : (
                recentTokens.map((token) => (
                  <tr key={token.token_number}>
                    <td className="overview-token-number">
                      {token.token_number}
                    </td>
                    <td>{token.customer_name}</td>
                    <td>{token.service_name}</td>
                    <td>
                      <StatusBadge status={token.status} />
                    </td>
                    <td>{formatDate(token.created_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
