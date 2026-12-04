
import { useCallback, useEffect, useState } from "react";
import {
  getServices,
  registerService,
  deleteService,
} from "./api";
import "./Services.css";

function Services() {
  const [services, setServices] = useState([]);
  const [serviceName, setServiceName] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadServices = useCallback(async () => {
    try {
      const data = await getServices();
      setServices(Array.isArray(data) ? data : []);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load services.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadServices();

    const interval = setInterval(loadServices, 15000);

    return () => clearInterval(interval);
  }, [loadServices]);

  const handleAddService = async (event) => {
    event.preventDefault();

    const trimmedName = serviceName.trim();

    if (!trimmedName) {
      setError("Please enter a service name.");
      return;
    }

    setActionLoading(true);
    setError("");
    setMessage("");

    try {
      await registerService(trimmedName);
      setServiceName("");
      setMessage(`"${trimmedName}" was added successfully.`);
      await loadServices();
    } catch (err) {
      setError(err.message || "Unable to add service.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteService = async (name) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${name}"?`
    );

    if (!confirmed) return;

    setActionLoading(true);
    setError("");
    setMessage("");

    try {
      await deleteService(name);
      setMessage(`"${name}" was deleted successfully.`);
      await loadServices();
    } catch (err) {
      setError(err.message || "Unable to delete service.");
    } finally {
      setActionLoading(false);
    }
  };

  const totalCustomers = services.reduce(
    (total, service) => total + (service.total_tokens || 0),
    0
  );

  const totalWaiting = services.reduce(
    (total, service) => total + (service.waiting || 0),
    0
  );

  const totalServing = services.reduce(
    (total, service) => total + (service.serving || 0),
    0
  );

  const totalCompleted = services.reduce(
    (total, service) => total + (service.completed || 0),
    0
  );

  return (
    <div className="services-page">

      {/* Page heading */}
      <div className="services-heading">
        <div>
          <span className="services-eyebrow">
            SERVICE OPERATIONS
          </span>

          <h2>Service Management</h2>

          <p>
            Register services and monitor their queue performance.
          </p>
        </div>

        <button
          className="services-refresh"
          onClick={loadServices}
          disabled={loading}
        >
          Refresh Services
        </button>
      </div>

      {/* Alerts */}
      {error && (
        <div className="services-alert services-error">
          {error}
        </div>
      )}

      {message && (
        <div className="services-alert services-success">
          {message}
        </div>
      )}

      {/* Add service */}
      <section className="services-form-card">
        <div className="services-section-heading">
          <h3>Register a New Service</h3>
          <p>Add a service to your QueueFlow workspace.</p>
        </div>

        <form
          className="services-add-form"
          onSubmit={handleAddService}
        >
          <div className="services-input-group">
            <label htmlFor="service-name">
              Service Name
            </label>

            <input
              id="service-name"
              type="text"
              placeholder="Example: Eye Consultation"
              value={serviceName}
              onChange={(event) => setServiceName(event.target.value)}
              maxLength={100}
              required
            />
          </div>

          <button
            type="submit"
            className="services-add-button"
            disabled={actionLoading}
          >
            {actionLoading ? "Please wait..." : "Add Service"}
          </button>
        </form>
      </section>

      {/* Statistics */}
      <div className="services-stats">

        <div className="services-stat-card">
          <span>Registered Services</span>
          <strong>{services.length}</strong>
        </div>

        <div className="services-stat-card">
          <span>Total Customers</span>
          <strong>{totalCustomers}</strong>
        </div>

        <div className="services-stat-card">
          <span>Waiting</span>
          <strong>{totalWaiting}</strong>
        </div>

        <div className="services-stat-card">
          <span>Currently Serving</span>
          <strong>{totalServing}</strong>
        </div>

      </div>

      {/* Service records */}
      <section className="services-list-card">

        <div className="services-list-heading">
          <div>
            <h3>Registered Services</h3>
            <p>Overview of your service operations.</p>
          </div>

          <span className="services-count">
            {services.length} Services
          </span>
        </div>

        <div className="services-table-wrapper">
          <table className="services-table">

            <thead>
              <tr>
                <th>Service Name</th>
                <th>Total Customers</th>
                <th>Waiting</th>
                <th>Serving</th>
                <th>Completed</th>
                <th>Completion Rate</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="services-empty">
                    Loading services...
                  </td>
                </tr>
              ) : services.length === 0 ? (
                <tr>
                  <td colSpan="7" className="services-empty">
                    No services registered yet.
                  </td>
                </tr>
              ) : (
                services.map((service) => (
                  <tr key={service.service_name}>

                    <td className="services-name">
                      {service.service_name}
                    </td>

                    <td>{service.total_tokens}</td>
                    <td>{service.waiting}</td>
                    <td>{service.serving}</td>
                    <td>{service.completed}</td>

                    <td>
                      <div className="services-rate">
                        <span>
                          {(service.completion_rate || 0).toFixed(1)}%
                        </span>

                        <div className="services-rate-track">
                          <div
                            className="services-rate-fill"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.max(0, service.completion_rate || 0)
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    </td>

                    <td>
                      <button
                        className="services-delete-button"
                        onClick={() =>
                          handleDeleteService(service.service_name)
                        }
                        disabled={
                          actionLoading ||
                          service.total_tokens > 0
                        }
                        title={
                          service.total_tokens > 0
                            ? "Services with token history cannot be deleted."
                            : "Delete service"
                        }
                      >
                        Delete
                      </button>
                    </td>

                  </tr>
                ))
              )}
            </tbody>

          </table>
        </div>

        <p className="services-footer-note">
          Service information refreshes automatically every 15 seconds.
        </p>

      </section>

    </div>
  );
}

export default Services;
