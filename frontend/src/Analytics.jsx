
import { useCallback, useEffect, useMemo, useState } from "react";
import { getServices, getTokens } from "./api";
import "./Analytics.css";

const STATUS_TYPES = [
  { name: "Waiting", key: "Waiting", className: "analytics-waiting" },
  { name: "Serving", key: "Serving", className: "analytics-serving" },
  { name: "Completed", key: "Completed", className: "analytics-completed" },
  { name: "Cancelled", key: "Cancelled", className: "analytics-cancelled" },
];

function parseDate(value) {
  if (!value) return null;

  const normalized =
    typeof value === "string" && !value.includes("T")
      ? value.replace(" ", "T")
      : value;

  const date = new Date(normalized);

  return Number.isNaN(date.getTime()) ? null : date;
}

function getDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function Analytics() {
  const [tokens, setTokens] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadAnalytics = useCallback(async () => {
    try {
      const [tokenData, serviceData] = await Promise.all([
        getTokens(),
        getServices(),
      ]);

      setTokens(Array.isArray(tokenData) ? tokenData : []);
      setServices(Array.isArray(serviceData) ? serviceData : []);
      setLastUpdated(new Date());
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load analytics data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();

    const interval = setInterval(loadAnalytics, 15000);

    return () => clearInterval(interval);
  }, [loadAnalytics]);

  const statistics = useMemo(() => {
    const total = tokens.length;

    const waiting = tokens.filter(
      (token) => token.status === "Waiting"
    ).length;

    const serving = tokens.filter(
      (token) => token.status === "Serving"
    ).length;

    const completed = tokens.filter(
      (token) => token.status === "Completed"
    ).length;

    const cancelled = tokens.filter(
      (token) => token.status === "Cancelled"
    ).length;

    const completionRate =
      total > 0 ? (completed / total) * 100 : 0;

    const activeTokens = waiting + serving;

    return {
      total,
      waiting,
      serving,
      completed,
      cancelled,
      completionRate,
      activeTokens,
    };
  }, [tokens]);

  const statusDistribution = useMemo(() => {
    return STATUS_TYPES.map((status) => {
      const count = tokens.filter(
        (token) => token.status === status.key
      ).length;

      const percentage =
        tokens.length > 0 ? (count / tokens.length) * 100 : 0;

      return {
        ...status,
        count,
        percentage,
      };
    });
  }, [tokens]);

  const dailyActivity = useMemo(() => {
    const today = new Date();
    const days = [];

    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date(today);
      date.setDate(today.getDate() - offset);

      days.push({
        key: getDateKey(date),
        label: date.toLocaleDateString("en-IN", {
          weekday: "short",
        }),
        count: 0,
      });
    }

    const countsByDate = new Map(
      days.map((day) => [day.key, 0])
    );

    tokens.forEach((token) => {
      const date = parseDate(token.created_at);

      if (!date) return;

      const key = getDateKey(date);

      if (countsByDate.has(key)) {
        countsByDate.set(key, countsByDate.get(key) + 1);
      }
    });

    return days.map((day) => ({
      ...day,
      count: countsByDate.get(day.key) || 0,
    }));
  }, [tokens]);

  const servicePerformance = useMemo(() => {
    return [...services]
      .map((service) => {
        const total = Number(service.total_tokens) || 0;
        const completed = Number(service.completed) || 0;

        const completionRate =
          total > 0 ? (completed / total) * 100 : 0;

        return {
          name: service.service_name,
          total,
          waiting: Number(service.waiting) || 0,
          serving: Number(service.serving) || 0,
          completed,
          completionRate,
        };
      })
      .sort((a, b) => b.total - a.total);
  }, [services]);

  const busiestActivity = Math.max(
    1,
    ...dailyActivity.map((day) => day.count)
  );

  const maxServiceTokens = Math.max(
    1,
    ...servicePerformance.map((service) => service.total)
  );

  const updatedLabel = lastUpdated
    ? lastUpdated.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Not updated yet";

  return (
    <div className="analytics-page">

      {/* Heading */}
      <div className="analytics-heading">
        <div>
          <span className="analytics-eyebrow">
            BUSINESS INSIGHTS
          </span>

          <h2>Analytics</h2>

          <p>
            Understand queue activity and service performance.
          </p>
        </div>

        <button
          className="analytics-refresh"
          onClick={loadAnalytics}
          disabled={loading}
        >
          Refresh Analytics
        </button>
      </div>

      {error && (
        <div className="analytics-alert">
          {error}
        </div>
      )}

      {/* KPI cards */}
      <div className="analytics-stats">

        <div className="analytics-stat-card">
          <span>Total Tokens</span>
          <strong>{loading ? "—" : statistics.total}</strong>
          <small>All recorded customer tokens</small>
        </div>

        <div className="analytics-stat-card">
          <span>Completion Rate</span>
          <strong>
            {loading
              ? "—"
              : `${statistics.completionRate.toFixed(1)}%`}
          </strong>
          <small>Completed tokens / all tokens</small>
        </div>

        <div className="analytics-stat-card">
          <span>Active Queue</span>
          <strong>
            {loading ? "—" : statistics.activeTokens}
          </strong>
          <small>Waiting and serving customers</small>
        </div>

        <div className="analytics-stat-card">
          <span>Total Services</span>
          <strong>{loading ? "—" : services.length}</strong>
          <small>Registered service categories</small>
        </div>

      </div>

      {/* Charts section */}
      <div className="analytics-chart-grid">

        {/* Daily activity */}
        <section className="analytics-card">
          <div className="analytics-card-heading">
            <div>
              <h3>Customer Activity</h3>
              <p>New tokens registered over the last 7 days.</p>
            </div>

            <span className="analytics-card-label">
              LAST 7 DAYS
            </span>
          </div>

          {loading ? (
            <div className="analytics-empty">
              Loading activity...
            </div>
          ) : (
            <div className="analytics-bar-chart">
              {dailyActivity.map((day) => (
                <div
                  className="analytics-bar-column"
                  key={day.key}
                >
                  <span className="analytics-bar-value">
                    {day.count}
                  </span>

                  <div className="analytics-bar-track">
                    <div
                      className="analytics-bar"
                      style={{
                        height: `${(day.count / busiestActivity) * 100}%`,
                      }}
                      title={`${day.count} tokens`}
                    />
                  </div>

                  <span className="analytics-bar-label">
                    {day.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Status distribution */}
        <section className="analytics-card">
          <div className="analytics-card-heading">
            <div>
              <h3>Queue Distribution</h3>
              <p>Breakdown of all customer token statuses.</p>
            </div>
          </div>

          {loading ? (
            <div className="analytics-empty">
              Loading distribution...
            </div>
          ) : (
            <div className="analytics-distribution">
              {statusDistribution.map((status) => (
                <div
                  className="analytics-distribution-item"
                  key={status.key}
                >
                  <div className="analytics-distribution-heading">
                    <div className="analytics-status-name">
                      <span
                        className={`analytics-status-dot ${status.className}`}
                      />
                      <span>{status.name}</span>
                    </div>

                    <strong>
                      {status.count}
                      <small>
                        {status.percentage.toFixed(1)}%
                      </small>
                    </strong>
                  </div>

                  <div className="analytics-progress-track">
                    <div
                      className={`analytics-progress-fill ${status.className}`}
                      style={{
                        width: `${status.percentage}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

      </div>

      {/* Service performance */}
      <section className="analytics-card analytics-service-card">
        <div className="analytics-card-heading">
          <div>
            <h3>Service Performance</h3>
            <p>
              Customer volume and completion rate by service.
            </p>
          </div>

          <span className="analytics-card-label">
            ALL SERVICES
          </span>
        </div>

        {loading ? (
          <div className="analytics-empty">
            Loading service performance...
          </div>
        ) : servicePerformance.length === 0 ? (
          <div className="analytics-empty">
            No service records available yet.
          </div>
        ) : (
          <div className="analytics-service-list">
            {servicePerformance.map((service) => (
              <div
                className="analytics-service-row"
                key={service.name}
              >
                <div className="analytics-service-info">
                  <strong>{service.name}</strong>
                  <span>{service.total} customers</span>
                </div>

                <div className="analytics-service-metric">
                  <div className="analytics-service-volume">
                    <div
                      className="analytics-service-volume-fill"
                      style={{
                        width: `${(service.total / maxServiceTokens) * 100}%`,
                      }}
                    />
                  </div>

                  <span>
                    {service.completionRate.toFixed(1)}% completed
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Status summary */}
      <section className="analytics-summary">
        <div>
          <h3>Queue Summary</h3>
          <p>Current status of all registered tokens.</p>
        </div>

        <div className="analytics-summary-items">
          <div>
            <span>Waiting</span>
            <strong>{loading ? "—" : statistics.waiting}</strong>
          </div>

          <div>
            <span>Serving</span>
            <strong>{loading ? "—" : statistics.serving}</strong>
          </div>

          <div>
            <span>Completed</span>
            <strong>{loading ? "—" : statistics.completed}</strong>
          </div>

          <div>
            <span>Cancelled</span>
            <strong>{loading ? "—" : statistics.cancelled}</strong>
          </div>
        </div>
      </section>

      <p className="analytics-footer">
        Last updated: {updatedLabel}. Data refreshes automatically every 15 seconds.
      </p>

    </div>
  );
}

export default Analytics;
