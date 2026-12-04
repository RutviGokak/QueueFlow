
import { useCallback, useEffect, useState } from "react";
import {
  getServices,
  getServiceQueue,
  serveNextCustomer,
  completeToken,
  cancelToken,
} from "./api";
import "./QueueManagement.css";

function formatWait(minutes) {
  if (minutes == null) return "—";
  if (minutes === 0) return "Now";
  return `${minutes} min`;
}

function QueueManagement() {
  const [services, setServices] = useState([]);
  const [selectedService, setSelectedService] = useState("");
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadServices = useCallback(async () => {
    try {
      const data = await getServices();
      setServices(data);

      if (data.length > 0) {
        setSelectedService((current) =>
          current || data[0].service_name
        );
      }
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const loadQueue = useCallback(async () => {
    if (!selectedService) {
      setTokens([]);
      setLoading(false);
      return;
    }

    try {
      const data = await getServiceQueue(selectedService);
      setTokens(data);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedService]);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  useEffect(() => {
    setLoading(true);
    loadQueue();

    const interval = setInterval(loadQueue, 10000);
    return () => clearInterval(interval);
  }, [loadQueue]);

  const handleAction = async (action, tokenNumber = "") => {
    setActionLoading(action);
    setError("");
    setMessage("");

    try {
      if (action === "serve") {
        await serveNextCustomer(selectedService);
        setMessage("Next customer called successfully.");
      } else if (action === "complete") {
        await completeToken(tokenNumber);
        setMessage(`Token ${tokenNumber} completed successfully.`);
      } else if (action === "cancel") {
        await cancelToken(tokenNumber);
        setMessage(`Token ${tokenNumber} cancelled successfully.`);
      }

      await loadQueue();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading("");
    }
  };

  const waitingCount = tokens.filter(
    (token) => token.status === "Waiting"
  ).length;

  const servingCount = tokens.filter(
    (token) => token.status === "Serving"
  ).length;

  const completedCount = tokens.filter(
    (token) => token.status === "Completed"
  ).length;

  const activeTokens = tokens.filter(
    (token) =>
      token.status === "Waiting" || token.status === "Serving"
  );

  return (
    <div className="qm-page">
      <div className="qm-heading">
        <div>
          <span className="qm-eyebrow">QUEUE OPERATIONS</span>
          <h2>Queue Management</h2>
          <p>Manage customer flow and service operations.</p>
        </div>

        <button
          className="qm-refresh"
          onClick={loadQueue}
          disabled={loading}
        >
          Refresh Queue
        </button>
      </div>

      <div className="qm-filter">
        <label htmlFor="service-select">Select Service</label>
        <select
          id="service-select"
          value={selectedService}
          onChange={(event) => setSelectedService(event.target.value)}
        >
          {services.length === 0 && (
            <option value="">No services available</option>
          )}

          {services.map((service) => (
            <option
              key={service.service_name}
              value={service.service_name}
            >
              {service.service_name}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="qm-alert qm-error">{error}</div>}
      {message && <div className="qm-alert qm-success">{message}</div>}

      <div className="qm-stats">
        <div className="qm-stat-card">
          <span>Waiting</span>
          <strong>{waitingCount}</strong>
        </div>

        <div className="qm-stat-card">
          <span>Currently Serving</span>
          <strong>{servingCount}</strong>
        </div>

        <div className="qm-stat-card">
          <span>Completed</span>
          <strong>{completedCount}</strong>
        </div>
      </div>

      <div className="qm-actions">
        <div>
          <h3>Active Queue</h3>
          <p>Customers currently waiting or being served.</p>
        </div>

        <button
          className="qm-primary-button"
          onClick={() => handleAction("serve")}
          disabled={
            !selectedService ||
            waitingCount === 0 ||
            servingCount > 0 ||
            actionLoading !== ""
          }
        >
          {actionLoading === "serve"
            ? "Calling..."
            : "Call Next Customer"}
        </button>
      </div>

      <div className="qm-table-wrapper">
        <table className="qm-table">
          <thead>
            <tr>
              <th>Token</th>
              <th>Customer</th>
              <th>Status</th>
              <th>Queue Position</th>
              <th>Estimated Wait</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan="6" className="qm-empty">
                  Loading queue...
                </td>
              </tr>
            ) : activeTokens.length === 0 ? (
              <tr>
                <td colSpan="6" className="qm-empty">
                  No active customers in this queue.
                </td>
              </tr>
            ) : (
              activeTokens.map((token) => (
                <tr key={token.token_number}>
                  <td className="qm-token">
                    {token.token_number}
                  </td>

                  <td>{token.customer_name}</td>

                  <td>
                    <span
                      className={`qm-status qm-${token.status.toLowerCase()}`}
                    >
                      {token.status}
                    </span>
                  </td>

                  <td>{token.queue_position ?? "—"}</td>

                  <td>
                    {formatWait(token.estimated_wait_minutes)}
                  </td>

                  <td>
                    <div className="qm-row-actions">
                      {token.status === "Serving" && (
                        <button
                          className="qm-complete-button"
                          disabled={actionLoading !== ""}
                          onClick={() =>
                            handleAction("complete", token.token_number)
                          }
                        >
                          Complete
                        </button>
                      )}

                      {token.status === "Waiting" && (
                        <button
                          className="qm-cancel-button"
                          disabled={actionLoading !== ""}
                          onClick={() =>
                            handleAction("cancel", token.token_number)
                          }
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p className="qm-footer-note">
        Queue data refreshes automatically every 10 seconds.
      </p>
    </div>
  );
}

export default QueueManagement;
