
import { useCallback, useEffect, useState } from "react";
import {
  getServices,
  createToken,
  trackToken,
} from "./api";
import useWebSocket from "./useWebSocket";
import "./CustomerPortal.css";

const SAVED_TOKEN_KEY = "queueflow_saved_token";

function getSavedToken() {
  try {
    return window.localStorage.getItem(SAVED_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

function formatWait(minutes) {
  if (minutes == null) return "—";
  if (minutes === 0) return "Now";
  return `${minutes} min`;
}

function formatDate(dateString) {
  if (!dateString) return "—";

  const normalized = dateString.includes("T")
    ? dateString
    : `${dateString.replace(" ", "T")}Z`;

  const date = new Date(normalized);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getStatusMessage(status) {
  switch (status) {
    case "Waiting":
      return "Your token is confirmed. Please wait for your turn.";

    case "Serving":
      return "It is your turn! Please proceed to the service counter.";

    case "Completed":
      return "Your service has been completed. Thank you!";

    case "Cancelled":
      return "This token has been cancelled.";

    default:
      return "Your token status is being updated.";
  }
}

function CustomerPortal() {
  const [services, setServices] = useState([]);
  const [customerName, setCustomerName] = useState("");
  const [selectedService, setSelectedService] = useState("");
  const [activeToken, setActiveToken] = useState(null);

  // Existing token lookup
  const [lookupTokenNumber, setLookupTokenNumber] = useState(
    () => getSavedToken()
  );
  const [lookupLoading, setLookupLoading] = useState(false);

  // Remember token on this device
  const [savedTokenNumber, setSavedTokenNumber] = useState(
    () => getSavedToken()
  );
  const [rememberToken, setRememberToken] = useState(
    () => Boolean(getSavedToken())
  );

  // Restore saved token automatically
  const [restoringSavedToken, setRestoringSavedToken] = useState(
    () => Boolean(getSavedToken())
  );

  const [tokenSource, setTokenSource] = useState("generated");

  const [loadingServices, setLoadingServices] = useState(true);
  const [generatingToken, setGeneratingToken] = useState(false);
  const [trackingLoading, setTrackingLoading] = useState(false);

  const [error, setError] = useState("");
  const [trackingError, setTrackingError] = useState("");

  // Load available services
  const loadServices = useCallback(async () => {
    try {
      const data = await getServices();

      setServices(Array.isArray(data) ? data : []);

      if (data.length > 0) {
        setSelectedService((current) =>
          current || data[0].service_name
        );
      }
    } catch (err) {
      setError(err.message || "Unable to load available services.");
    } finally {
      setLoadingServices(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  // Save or remove token from this device
  const updateSavedToken = (tokenNumber) => {
    if (rememberToken && tokenNumber) {
      try {
        window.localStorage.setItem(
          SAVED_TOKEN_KEY,
          tokenNumber
        );

        setSavedTokenNumber(tokenNumber);
        setLookupTokenNumber(tokenNumber);
      } catch {
        setTrackingError(
          "Your token was retrieved, but this browser could not remember it."
        );
      }
    } else {
      try {
        window.localStorage.removeItem(SAVED_TOKEN_KEY);
      } catch {
        // Tracking can continue even when storage is unavailable.
      }

      setSavedTokenNumber("");
    }
  };

  // Remove the remembered token
  const handleForgetSavedToken = () => {
    try {
      window.localStorage.removeItem(SAVED_TOKEN_KEY);
    } catch {
      setTrackingError(
        "Unable to remove the saved token from this browser."
      );
      return;
    }

    setSavedTokenNumber("");
    setLookupTokenNumber("");
    setRememberToken(false);
    setTrackingError("");
  };

  // Refresh existing token information
  const refreshTracking = useCallback(async (tokenNumber) => {
    if (!tokenNumber) return;

    try {
      const data = await trackToken(tokenNumber);

      setActiveToken(data);
      setTrackingError("");
    } catch (err) {
      setTrackingError(
        err.message || "Unable to refresh your token information."
      );
    } finally {
      setTrackingLoading(false);
    }
  }, []);

  // Handle real-time queue updates from WebSocket
  const handleQueueMessage = useCallback(
    (message) => {
      if (!message || !Array.isArray(message.tokens)) {
        return;
      }

      const updatedToken = message.tokens.find(
        (token) =>
          token.token_number === activeToken?.token_number
      );

      if (updatedToken) {
        setActiveToken(updatedToken);
        setTrackingError("");
      }
    },
    [activeToken?.token_number]
  );

  // Connect to the WebSocket for the selected customer's service
  const { connectionStatus, isConnected } = useWebSocket(
    activeToken?.service_name || "",
    handleQueueMessage
  );

  // Automatically restore the saved token when the portal opens
  useEffect(() => {
    const savedToken = getSavedToken();

    if (!savedToken) {
      setRestoringSavedToken(false);
      return;
    }

    let isMounted = true;

    const restoreToken = async () => {
      try {
        const data = await trackToken(savedToken);

        if (isMounted) {
          setActiveToken(data);
          setTokenSource("lookup");
          setTrackingError("");
        }
      } catch (err) {
        if (isMounted) {
          setTrackingError(
            err.message ||
              "Unable to restore your saved token. Please check it manually."
          );
        }
      } finally {
        if (isMounted) {
          setRestoringSavedToken(false);
        }
      }
    };

    restoreToken();

    return () => {
      isMounted = false;
    };
  }, []);

  // Use API polling as a fallback when WebSocket is disconnected
  useEffect(() => {
    if (!activeToken?.token_number || isConnected) {
      return;
    }

    const interval = setInterval(() => {
      refreshTracking(activeToken.token_number);
    }, 15000);

    return () => clearInterval(interval);
  }, [
    activeToken?.token_number,
    isConnected,
    refreshTracking,
  ]);

  // Generate a new customer token
  const handleGenerateToken = async (event) => {
    event.preventDefault();

    const trimmedName = customerName.trim();

    if (!trimmedName) {
      setError("Please enter your name.");
      return;
    }

    if (!selectedService) {
      setError("Please select a service.");
      return;
    }

    setGeneratingToken(true);
    setError("");
    setTrackingError("");

    try {
      const token = await createToken(
        trimmedName,
        selectedService
      );

      setTokenSource("generated");
      setActiveToken(token);

      updateSavedToken(token.token_number);

      setCustomerName("");
    } catch (err) {
      setError(err.message || "Unable to generate your token.");
    } finally {
      setGeneratingToken(false);
    }
  };

  // Look up an existing token
  const handleLookupToken = async (event) => {
    event.preventDefault();

    const tokenNumber = lookupTokenNumber.trim().toUpperCase();

    if (!tokenNumber) {
      setTrackingError("Please enter your token number.");
      return;
    }

    setLookupLoading(true);
    setTrackingError("");

    try {
      const data = await trackToken(tokenNumber);

      setTokenSource("lookup");
      setActiveToken(data);

      updateSavedToken(data.token_number);

      setLookupTokenNumber("");
    } catch (err) {
      setTrackingError(
        err.message || "Token not found. Please check your token number."
      );
    } finally {
      setLookupLoading(false);
    }
  };

  // Manually refresh customer tracking
  const handleManualRefresh = async () => {
    if (!activeToken?.token_number) return;

    setTrackingLoading(true);

    await refreshTracking(activeToken.token_number);
  };

  // Return to registration and lookup
  const handleStartAgain = () => {
    setActiveToken(null);
    setTrackingError("");
    setError("");
    setCustomerName("");
    setLookupTokenNumber(savedTokenNumber);
    setTokenSource("generated");
  };

  const currentStatus = activeToken?.status?.toLowerCase() || "";

  return (
    <div className="customer-portal">

      {/* Customer portal header */}
      <header className="cp-header">
        <div className="cp-brand">
          <div className="cp-brand-mark">Q</div>

          <div>
            <h1>QueueFlow</h1>
            <span>SMART QUEUE MANAGEMENT</span>
          </div>
        </div>

        <div className="cp-header-label">
          CUSTOMER PORTAL
        </div>
      </header>

      <main className="cp-main">

        {restoringSavedToken && !activeToken ? (
          /* Automatic token restoration */
          <section className="cp-restoring-card">
            <div className="cp-confirmation-mark">Q</div>

            <h2>Restoring your token</h2>

            <p>
              Please wait while QueueFlow retrieves your saved token details.
            </p>
          </section>
        ) : !activeToken ? (
          <>
            {/* Welcome section */}
            <section className="cp-welcome">
              <span className="cp-eyebrow">
                SIMPLE. SMART. CONVENIENT.
              </span>

              <h2>
                Your time matters.
                <br />
                <span>Skip the waiting line.</span>
              </h2>

              <p>
                Generate your digital token and track your
                queue position without standing in line.
              </p>
            </section>

            {/* Token registration */}
            <section className="cp-form-card">
              <div className="cp-form-heading">
                <h3>Get Your Token</h3>

                <p>
                  Enter your details to join the service queue.
                </p>
              </div>

              {error && (
                <div className="cp-error">
                  {error}
                </div>
              )}

              <form onSubmit={handleGenerateToken}>

                <div className="cp-field">
                  <label htmlFor="customer-name">
                    Your Name
                  </label>

                  <input
                    id="customer-name"
                    type="text"
                    placeholder="Enter your full name"
                    value={customerName}
                    onChange={(event) =>
                      setCustomerName(event.target.value)
                    }
                    maxLength={100}
                    required
                  />
                </div>

                <div className="cp-field">
                  <label htmlFor="customer-service">
                    Select Service
                  </label>

                  <select
                    id="customer-service"
                    value={selectedService}
                    onChange={(event) =>
                      setSelectedService(event.target.value)
                    }
                    disabled={
                      loadingServices || services.length === 0
                    }
                    required
                  >
                    {loadingServices && (
                      <option value="">
                        Loading services...
                      </option>
                    )}

                    {!loadingServices && services.length === 0 && (
                      <option value="">
                        No services available
                      </option>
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

                <label className="cp-remember-option">
                  <input
                    type="checkbox"
                    checked={rememberToken}
                    onChange={(event) =>
                      setRememberToken(event.target.checked)
                    }
                  />

                  <span>
                    Remember my token on this device
                  </span>
                </label>

                <button
                  type="submit"
                  className="cp-generate-button"
                  disabled={
                    generatingToken ||
                    loadingServices ||
                    !selectedService ||
                    services.length === 0
                  }
                >
                  {generatingToken
                    ? "Generating Token..."
                    : "Generate My Token"}
                </button>

              </form>

              <p className="cp-privacy-note">
                Your token will be generated using the selected service.
              </p>
            </section>

            {/* Existing token lookup */}
            <section className="cp-lookup-card">
              <h3>Already Have a Token?</h3>

              <p>
                Enter your existing token number to check your queue status.
              </p>

              <form onSubmit={handleLookupToken}>
                <input
                  type="text"
                  placeholder="Enter token number (e.g. Q010)"
                  value={lookupTokenNumber}
                  onChange={(event) =>
                    setLookupTokenNumber(
                      event.target.value.toUpperCase()
                    )
                  }
                  aria-label="Existing token number"
                  maxLength={20}
                  required
                />

                <button
                  type="submit"
                  disabled={lookupLoading}
                >
                  {lookupLoading
                    ? "Searching..."
                    : "Track My Token"}
                </button>
              </form>

              <label className="cp-remember-option">
                <input
                  type="checkbox"
                  checked={rememberToken}
                  onChange={(event) =>
                    setRememberToken(event.target.checked)
                  }
                />

                <span>
                  Remember my token on this device
                </span>
              </label>

              {savedTokenNumber && (
                <div className="cp-saved-token">
                  <span>
                    Saved token on this device:{" "}
                    <strong>{savedTokenNumber}</strong>
                  </span>

                  <button
                    type="button"
                    onClick={handleForgetSavedToken}
                  >
                    Forget token
                  </button>
                </div>
              )}

              {trackingError && (
                <div className="cp-error">
                  {trackingError}
                </div>
              )}
            </section>

            {/* How it works */}
            <section className="cp-how-it-works">
              <h3>How QueueFlow Works</h3>

              <div className="cp-steps">

                <div className="cp-step">
                  <span>01</span>
                  <strong>Select Service</strong>
                  <p>Choose the service you need.</p>
                </div>

                <div className="cp-step">
                  <span>02</span>
                  <strong>Get Your Token</strong>
                  <p>Receive your digital queue number.</p>
                </div>

                <div className="cp-step">
                  <span>03</span>
                  <strong>Track Your Turn</strong>
                  <p>Follow your queue status online.</p>
                </div>

              </div>
            </section>
          </>
        ) : (
          /* Token confirmation and tracking */
          <section className="cp-tracking">

            <div className="cp-confirmation-heading">
              <div className="cp-confirmation-mark">
                ✓
              </div>

              <span className="cp-eyebrow">
                {tokenSource === "lookup"
                  ? "EXISTING TOKEN FOUND"
                  : "TOKEN GENERATED SUCCESSFULLY"}
              </span>

              <h2>
                Your place in the queue is secured.
              </h2>

              <p>
                Keep your token number and track your service status here.
              </p>
            </div>

            {/* Token card */}
            <div className="cp-token-card">
              <span className="cp-token-label">
                YOUR TOKEN NUMBER
              </span>

              <strong className="cp-token-number">
                {activeToken.token_number}
              </strong>

              <div className="cp-token-divider" />

              <div className="cp-token-details">

                <div>
                  <span>Customer</span>
                  <strong>{activeToken.customer_name}</strong>
                </div>

                <div>
                  <span>Selected Service</span>
                  <strong>{activeToken.service_name}</strong>
                </div>

                <div>
                  <span>Registered At</span>
                  <strong>{formatDate(activeToken.created_at)}</strong>
                </div>

              </div>
            </div>

            {/* Live status */}
            <div className="cp-live-card">

              <div className="cp-live-heading">
                <div>
                  <span className="cp-eyebrow">
                    LIVE QUEUE STATUS
                  </span>

                  <h3>Track Your Turn</h3>
                </div>

                <button
                  className="cp-refresh-button"
                  onClick={handleManualRefresh}
                  disabled={trackingLoading}
                >
                  {trackingLoading ? "Updating..." : "Refresh"}
                </button>
              </div>

              {/* WebSocket connection status */}
              <div
                className={`cp-connection-status ${
                  isConnected ? "connected" : "reconnecting"
                }`}
              >
                <span className="cp-connection-dot" />

                {isConnected
                  ? "Live updates connected"
                  : connectionStatus === "connecting" ||
                    connectionStatus === "reconnecting"
                  ? "Connecting to live updates..."
                  : "Live updates unavailable — automatic refresh active"}
              </div>

              <div className="cp-status-row">
                <span
                  className={`cp-status-badge ${currentStatus}`}
                >
                  {activeToken.status}
                </span>

                <span className="cp-status-description">
                  {getStatusMessage(activeToken.status)}
                </span>
              </div>

              <div className="cp-tracking-stats">

                <div className="cp-tracking-stat">
                  <span>Queue Position</span>

                  <strong>
                    {activeToken.queue_position ?? "—"}
                  </strong>
                </div>

                <div className="cp-tracking-stat">
                  <span>Estimated Wait</span>

                  <strong>
                    {formatWait(activeToken.estimated_wait_minutes)}
                  </strong>
                </div>

              </div>

              {trackingError && (
                <div className="cp-error">
                  {trackingError}
                </div>
              )}

              <p className="cp-auto-refresh">
                {isConnected
                  ? "Queue updates arrive automatically through the live connection."
                  : "Checking for queue updates every 15 seconds while reconnecting."}
              </p>

            </div>

            <button
              className="cp-new-token-button"
              onClick={handleStartAgain}
            >
              Return to Token Registration
            </button>

          </section>
        )}

      </main>

      {/* Footer */}
      <footer className="cp-footer">
        <strong>QueueFlow</strong>
        <span>Smarter queues. Better experiences.</span>
      </footer>

    </div>
  );
}

export default CustomerPortal;
