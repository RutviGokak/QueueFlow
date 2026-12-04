
const API_BASE_URL = "/api";

// ==========================================
// COMMON API REQUEST FUNCTION
// ==========================================

async function request(path, options = {}) {
  const { headers, ...rest } = options;

  let response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
    });
  } catch {
    throw new Error(
      "Unable to connect to QueueFlow server. Check whether the backend is running."
    );
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      typeof data?.detail === "string"
        ? data.detail
        : "Something went wrong. Please try again.";

    throw new Error(message);
  }

  return data;
}

// ==========================================
// HEALTH CHECK
// ==========================================

export const checkHealth = () =>
  request("/health");

// ==========================================
// SERVICE MANAGEMENT
// ==========================================

export const getServices = () =>
  request("/services");

export const registerService = (serviceName) =>
  request("/services", {
    method: "POST",
    body: JSON.stringify({
      service_name: serviceName,
    }),
  });

export const deleteService = (serviceName) =>
  request(`/services/${encodeURIComponent(serviceName)}`, {
    method: "DELETE",
  });

export const getServiceQueue = (serviceName) =>
  request(`/services/${encodeURIComponent(serviceName)}/queue`);

// ==========================================
// TOKEN MANAGEMENT
// ==========================================

export const getTokens = () =>
  request("/tokens");

export const getToken = (tokenNumber) =>
  request(`/tokens/${encodeURIComponent(tokenNumber)}`);

export const trackToken = (tokenNumber) =>
  request(`/track/${encodeURIComponent(tokenNumber)}`);

export const createToken = (customerName, serviceName) =>
  request("/tokens", {
    method: "POST",
    body: JSON.stringify({
      customer_name: customerName,
      service_name: serviceName,
    }),
  });

// ==========================================
// QUEUE MANAGEMENT
// ==========================================

export const serveNextCustomer = (serviceName) =>
  request(
    `/queue/serve-next/${encodeURIComponent(serviceName)}`,
    {
      method: "POST",
    }
  );

// ==========================================
// TOKEN ACTIONS
// ==========================================

export const completeToken = (tokenNumber) =>
  request(
    `/tokens/${encodeURIComponent(tokenNumber)}/complete`,
    {
      method: "PATCH",
    }
  );

export const cancelToken = (tokenNumber) =>
  request(
    `/tokens/${encodeURIComponent(tokenNumber)}/cancel`,
    {
      method: "PATCH",
    }
  );
