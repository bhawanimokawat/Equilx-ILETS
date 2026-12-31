

import api, {
  getAccessToken
} from "../../api/axiosInstance";

import { io } from "socket.io-client";

const data = async request =>
  (await request).data.data;

export const navbarService = {

  search: (q, type = "ALL", limit = 5, signal) =>
    data(
      api.get("/admin/search", {
        params: { q, type, limit },
        signal
      })
    ),

  listNotifications: (page = 1, signal) =>
    data(
      api.get("/notifications", {
        params: {
          page,
          limit: 20
        },
        signal
      })
    ),

  unreadCount: signal =>
    data(
      api.get("/notifications/unread-count", {
        signal
      })
    ),

  notificationDetails: (id, signal) =>
    data(
      api.get(
        "/notifications/" +
        encodeURIComponent(id),
        { signal }
      )
    ),

  markRead: id =>
    data(
      api.patch(
        "/notifications/" +
        encodeURIComponent(id) +
        "/read"
      )
    ),

  markAllRead: () =>
    data(
      api.patch("/notifications/read-all")
    ),

  getPreferences: () =>
    data(
      api.get("/notifications/preferences")
    ),

  updatePreferences: values =>
    data(
      api.patch(
        "/notifications/preferences",
        values
      )
    )
};

export function createNotificationSocket() {

  const base =
    api.defaults.baseURL ||
    "http://localhost:5000/api/v1";

  const url =
    import.meta.env.VITE_SOCKET_URL ||
    new URL(base, window.location.origin).origin;

  return io(url, {
    autoConnect: false,
    withCredentials: true,

    auth: callback =>
      callback({
        token: getAccessToken()
      }),

    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000
  });
}

export default navbarService;

