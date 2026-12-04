
import { useCallback, useEffect, useMemo, useState } from "react";
import { getTokens } from "./api";
import "./Customers.css";

function formatDate(dateString) {
  if (!dateString) return "—";

  const normalizedDate = dateString.includes("T")
    ? dateString
    : `${dateString.replace(" ", "T")}Z`;

  const date = new Date(normalizedDate);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatWait(minutes) {
  if (minutes == null) return "—";
  if (minutes === 0) return "Now";
  return `${minutes} min`;
}

function Customers() {
  const [customers, setCustomers] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lookupTokenNumber, setLookupTokenNumber] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);

  const loadCustomers = useCallback(async () => {
    try {
      const data = await getTokens();
      setCustomers(Array.isArray(data) ? data : []);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load customer records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCustomers();

    const interval = setInterval(loadCustomers, 15000);

    return () => clearInterval(interval);
  }, [loadCustomers]);

  const totalCustomers = customers.length;

  const waitingCount = customers.filter(
    (customer) => customer.status === "Waiting"
  ).length;

  const servingCount = customers.filter(
    (customer) => customer.status === "Serving"
  ).length;

  const completedCount = customers.filter(
    (customer) => customer.status === "Completed"
  ).length;

  const cancelledCount = customers.filter(
    (customer) => customer.status === "Cancelled"
  ).length;

  const filteredCustomers = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return customers
      .filter((customer) => {
        const matchesSearch =
          !search ||
          customer.customer_name?.toLowerCase().includes(search) ||
          customer.token_number?.toLowerCase().includes(search) ||
          customer.service_name?.toLowerCase().includes(search);

        const matchesStatus =
          statusFilter === "All" ||
          customer.status === statusFilter;

        return matchesSearch && matchesStatus;
      })
      .sort((a, b) => {
        return (
          new Date(b.created_at).getTime() -
          new Date(a.created_at).getTime()
        );
      });
  }, [customers, searchTerm, statusFilter]);

  return (
    <div className="customers-page">

      {/* Page heading */}
      <div className="customers-heading">
        <div>
          <span className="customers-eyebrow">
            CUSTOMER OPERATIONS
          </span>

          <h2>Customers</h2>

          <p>
            View customer records and track their service status.
          </p>
        </div>

        <button
          className="customers-refresh"
          onClick={loadCustomers}
          disabled={loading}
        >
          Refresh Records
        </button>
      </div>

      {/* Error message */}
      {error && (
        <div className="customers-alert">
          {error}
        </div>
      )}

      {/* Statistics */}
      <div className="customers-stats">

        <div className="customers-stat-card">
          <span>Total Customers</span>
          <strong>{totalCustomers}</strong>
          <small>All recorded tokens</small>
        </div>

        <div className="customers-stat-card">
          <span>Waiting</span>
          <strong>{waitingCount}</strong>
          <small>Customers in queue</small>
        </div>

        <div className="customers-stat-card">
          <span>Currently Serving</span>
          <strong>{servingCount}</strong>
          <small>Active services</small>
        </div>

        <div className="customers-stat-card">
          <span>Completed</span>
          <strong>{completedCount}</strong>
          <small>Successfully served</small>
        </div>

      </div>

      {/* Customer records */}
      <div className="customers-records">

        <div className="customers-records-heading">
          <div>
            <h3>Customer Records</h3>
            <p>
              Search and filter all registered customers.
            </p>
          </div>

          <span className="customers-record-count">
            {filteredCustomers.length} Records
          </span>
        </div>

        {/* Search and filter */}
        <div className="customers-controls">

          <div className="customers-search">
            <input
              type="search"
              placeholder="Search by name, token or service..."
              value={searchTerm}
              onChange={(event) =>
                setSearchTerm(event.target.value)
              }
              aria-label="Search customer records"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value)
            }
            aria-label="Filter customers by status"
          >
            <option value="All">All Statuses</option>
            <option value="Waiting">Waiting</option>
            <option value="Serving">Serving</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>

        </div>

        {/* Customer table */}
        <div className="customers-table-wrapper">
          <table className="customers-table">

            <thead>
              <tr>
                <th>Token</th>
                <th>Customer Name</th>
                <th>Service</th>
                <th>Status</th>
                <th>Queue Position</th>
                <th>Estimated Wait</th>
                <th>Registered At</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="customers-empty">
                    Loading customer records...
                  </td>
                </tr>
              ) : filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="customers-empty">
                    No customer records found.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((customer) => (
                  <tr key={customer.token_number}>

                    <td className="customers-token">
                      {customer.token_number}
                    </td>

                    <td className="customers-name">
                      {customer.customer_name}
                    </td>

                    <td>{customer.service_name}</td>

                    <td>
                      <span
                        className={`customers-status ${customer.status.toLowerCase()}`}
                      >
                        {customer.status}
                      </span>
                    </td>

                    <td>
                      {customer.queue_position ?? "—"}
                    </td>

                    <td>
                      {formatWait(customer.estimated_wait_minutes)}
                    </td>

                    <td className="customers-date">
                      {formatDate(customer.created_at)}
                    </td>

                  </tr>
                ))
              )}
            </tbody>

          </table>
        </div>

        <p className="customers-footer-note">
          Customer records refresh automatically every 15 seconds.
        </p>

      </div>

    </div>
  );
}

export default Customers;
