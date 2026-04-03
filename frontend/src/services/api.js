import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
  timeout: 30000, // 30s for blockchain txns
});

// Request interceptor — attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("accessToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor — handle 401 token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;

    if (
      error.response?.status === 401 &&
      error.response?.data?.code === "TOKEN_EXPIRED" &&
      !original._retry
    ) {
      original._retry = true;
      try {
        const { data } = await axios.post("/api/auth/refresh", {}, { withCredentials: true });
        localStorage.setItem("accessToken", data.accessToken);
        original.headers.Authorization = `Bearer ${data.accessToken}`;
        return api(original);
      } catch {
        localStorage.removeItem("accessToken");
        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  }
);

// ─── Auth ──────────────────────────────────────────────────────────────────
export const authAPI = {
  register: (data) => api.post("/auth/register", data),
  login: (data) => api.post("/auth/login", data),
  logout: () => api.post("/auth/logout"),
  me: () => api.get("/auth/me"),
};

// ─── Verification (public) ─────────────────────────────────────────────────
export const verifyAPI = {
  verify: (serial) => api.get(`/verify/${serial}`),
  verifyQR: (qrCode) => api.get(`/verify/qr/${qrCode}`),
};

// ─── Manufacturer ──────────────────────────────────────────────────────────
export const manufacturerAPI = {
  registerBattery: (data) => api.post("/manufacturer/battery", data),
  getBatteries: () => api.get("/manufacturer/batteries"),
  transfer: (serial, data) => api.post(`/manufacturer/transfer/${serial}`, data),
  getDistributors: () => api.get("/manufacturer/distributors"),
};

// ─── Distributor ───────────────────────────────────────────────────────────
export const distributorAPI = {
  getInbox: () => api.get("/distributor/inbox"),
  confirm: (serial) => api.post(`/distributor/confirm/${serial}`),
  getInventory: () => api.get("/distributor/inventory"),
  transfer: (serial, data) => api.post(`/distributor/transfer/${serial}`, data),
  getDealers: () => api.get("/distributor/dealers"),
};

// ─── Dealer ────────────────────────────────────────────────────────────────
export const dealerAPI = {
  getInbox: () => api.get("/dealer/inbox"),
  confirm: (serial) => api.post(`/dealer/confirm/${serial}`),
  getInventory: () => api.get("/dealer/inventory"),
  sell: (serial, data) => api.post(`/dealer/sell/${serial}`, data),
  getSold: () => api.get("/dealer/sold"),
};

// ─── Admin ─────────────────────────────────────────────────────────────────
export const adminAPI = {
  getUsers: (params) => api.get("/admin/users", { params }),
  approve: (userId) => api.post(`/admin/approve/${userId}`),
  reject: (userId, data) => api.post(`/admin/reject/${userId}`, data),
  getStats: () => api.get("/admin/stats"),
  getSuspicious: () => api.get("/admin/suspicious"),
  getPendingCount: () => api.get("/admin/pending-count"),
};

export default api;
