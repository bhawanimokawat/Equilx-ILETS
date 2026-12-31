import api from "../../api/axiosInstance";

const unwrap = (response) => response.data;

const settingsService = {
  // Logged-in trainer's account + profile (+ memberships)
  getProfile: () => api.get("/users/me").then(unwrap),

  // payload: { name, phone }
  updateProfile: (payload) => api.patch("/users/me", payload).then(unwrap),

  getSecurity: () => api.get("/users/me/security").then(unwrap),

  changePassword: (currentPassword, newPassword) =>
    api
      .patch("/auth/change-password", { currentPassword, newPassword })
      .then(unwrap),
};

export default settingsService;
