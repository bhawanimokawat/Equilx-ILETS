import {
  useEffect,
  useRef,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import {
  Search,
  Bell,
  ChevronDown,
  UserRound,
  Settings,
  LogOut,
  X,
  CheckCheck,
  Moon,
  Sun,
  Menu,
  Inbox,
  Loader2,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";

import { useAuth } from "../../context/useAuth.js";
import {useLiveNotifications, GlobalSearchDialog, NotificationDetail} from "./NavbarLive.jsx";

// ==================================================
// SHARED STYLES
// ==================================================

const actionButton = `
  group relative flex
  h-9 w-9 shrink-0
  items-center justify-center
  rounded-xl border border-transparent
  text-[#506995]
  transition-all duration-300 ease-out
  hover:-translate-y-0.5
  hover:border-[#FF2454]/20
  hover:bg-rose-50
  hover:text-[#FF2454]
  hover:shadow-[0_4px_15px_rgba(255,36,84,0.12)]
  active:scale-95
  sm:h-10 sm:w-10
  dark:text-[#B0A5BD]
  dark:hover:border-[#FF2454]/25
  dark:hover:bg-[#302A36]
  dark:hover:text-[#FF2454]
  motion-reduce:transform-none
  motion-reduce:transition-none
`;

const dropdownButton = `
  group flex w-full
  items-center gap-3
  rounded-xl px-3 py-2.5
  text-left text-sm
  text-slate-600
  transition-all duration-300
  hover:translate-x-0.5
  hover:bg-rose-50
  hover:text-[#FF2454]
  dark:text-[#B0A5BD]
  dark:hover:bg-[#302A36]
  dark:hover:text-[#FF2454]
  disabled:cursor-not-allowed
  disabled:opacity-50
`;

const searchInput = `
  h-10 w-full min-w-0
  rounded-xl border border-[#E7ECF8]
  bg-[#FBFCFF]
  pl-10 pr-10 text-sm
  text-[#10265F]
  outline-none
  transition-all duration-300
  placeholder:text-[#8A9ABB]
  hover:border-[#FF2454]/25
  focus:border-[#FF2454]/40
  focus:bg-white
  focus:ring-2 focus:ring-[#FF2454]/10
  dark:border-[#3B3441]
  dark:bg-[#19171E]
  dark:text-white
  dark:placeholder:text-[#91899B]
  dark:focus:border-[#FF2454]/40
  dark:focus:bg-[#19171E]
`;

// ==================================================
// AUTHENTICATED USER HELPERS
// ==================================================

function getDisplayName(user) {
  const candidates = [
    user?.name,
    user?.profile?.name,
    user?.fullName,
    user?.profile?.fullName,
    [
      user?.firstName,
      user?.lastName,
    ]
      .filter(Boolean)
      .join(" "),
  ];

  const name = candidates.find(
    (value) =>
      typeof value === "string" &&
      value.trim().length > 0
  );

  return name?.trim() || "Super Admin";
}

function getInitials(name, email) {
  const value =
    String(name || "").trim() ||
    String(email || "").split("@")[0] ||
    "Admin";

  const words = value
    .split(/[\s._-]+/)
    .filter(Boolean);

  if (words.length >= 2) {
    return (
      words[0][0] +
      words[words.length - 1][0]
    ).toUpperCase();
  }

  return (
    words[0]?.slice(0, 2).toUpperCase() ||
    "SA"
  );
}

// ==================================================
// REUSABLE AVATAR COMPONENT
// ==================================================

function AdminAvatar({
  initials,
  size = "normal",
}) {
  return (
    <span
      aria-hidden="true"
      className={`
        flex shrink-0 items-center
        justify-center rounded-full
        bg-gradient-to-br
        from-purple-500 to-violet-600
        font-bold text-white
        shadow-sm
        transition-all duration-300
        group-hover:scale-105
        group-hover:shadow-[0_4px_15px_rgba(139,92,246,0.25)]
        ${
          size === "large"
            ? "h-12 w-12 text-base"
            : "h-9 w-9 text-xs sm:h-10 sm:w-10 sm:text-sm"
        }
      `}
    >
      {initials}
    </span>
  );
}

// ==================================================
// LOGOUT CONFIRMATION MODAL
// ==================================================

function LogoutModal({
  onClose,
  onConfirm,
  loading,
  name,
}) {
  const cancelRef = useRef(null);

  const modalRef = useRef(null);

  useEffect(() => {
    const oldOverflow =
      document.body.style.overflow;

    const oldFocus =
      document.activeElement;

    document.body.style.overflow =
      "hidden";

    cancelRef.current?.focus();

    return () => {
      document.body.style.overflow =
        oldOverflow;

      oldFocus?.focus?.();
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(event) {
      if (
        event.key === "Escape" &&
        !loading
      ) {
        onClose();
      }

      if (event.key !== "Tab") {
        return;
      }

      const elements = [
        ...(
          modalRef.current?.querySelectorAll(
            "button:not([disabled])"
          ) || []
        ),
      ];

      if (elements.length === 0) {
        event.preventDefault();
        return;
      }

      const first = elements[0];

      const last =
        elements[elements.length - 1];

      if (
        event.shiftKey &&
        document.activeElement === first
      ) {
        event.preventDefault();

        last.focus();
      } else if (
        !event.shiftKey &&
        document.activeElement === last
      ) {
        event.preventDefault();

        first.focus();
      }
    }

    document.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      document.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [loading, onClose]);

  return (
    <div
      className="
        fixed inset-0 z-[120]
        flex items-center justify-center
        bg-slate-950/50 p-4
        backdrop-blur-sm
      "
      onClick={() => {
        if (!loading) {
          onClose();
        }
      }}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label="Confirm sign out"
        onClick={(event) =>
          event.stopPropagation()
        }
        className="
          w-full max-w-sm
          overflow-hidden rounded-2xl
          border border-[#E9EEFA]
          bg-white p-6
          shadow-[0_20px_60px_rgba(16,38,95,0.20)]
          dark:border-[#3B3441]
          dark:bg-[#211E27]
        "
      >
        <div className="flex flex-col items-center text-center">
          <div
            className="
              flex h-16 w-16
              items-center justify-center
              rounded-2xl bg-rose-50
              text-[#FF2454]
              dark:bg-rose-950/30
            "
          >
            <LogOut size={29} />
          </div>

          <h2
            className="
              mt-5 text-xl font-bold
              text-[#10265F]
              dark:text-white
            "
          >
            Sign Out
          </h2>

          <p
            className="
              mt-2 break-words
              text-sm leading-6
              text-slate-500
              dark:text-[#B0A5BD]
            "
          >
            {name}, are you sure you want
            to sign out of Equilx IELTS?
          </p>

          <div
            className="
              mt-4 flex w-full
              items-start gap-2
              rounded-xl bg-[#F5F7FF]
              p-3 text-left
              dark:bg-[#292530]
            "
          >
            <ShieldCheck
              size={18}
              className="
                mt-0.5 shrink-0
                text-[#506995]
                dark:text-[#B0A5BD]
              "
            />

            <p
              className="
                text-xs leading-5
                text-[#506995]
                dark:text-[#B0A5BD]
              "
            >
              Your local authenticated
              session will be cleared.
              You will need to log in again
              to access the admin portal.
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            ref={cancelRef}
            type="button"
            disabled={loading}
            onClick={onClose}
            className="
              rounded-xl border
              border-slate-200
              px-4 py-3 text-sm
              font-semibold text-slate-600
              transition-all duration-300
              hover:border-[#FF2454]/20
              hover:bg-rose-50
              hover:text-[#FF2454]
              disabled:opacity-50
              dark:border-[#3B3441]
              dark:text-[#B0A5BD]
              dark:hover:bg-[#302A36]
            "
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="
              inline-flex items-center
              justify-center gap-2
              rounded-xl bg-[#FF2454]
              px-4 py-3 text-sm
              font-semibold text-white
              transition-all duration-300
              hover:-translate-y-0.5
              hover:bg-[#E91D49]
              hover:shadow-[0_6px_20px_rgba(255,36,84,0.25)]
              disabled:cursor-not-allowed
              disabled:opacity-60
            "
          >
            {loading ? (
              <>
                <Loader2
                  size={16}
                  className="animate-spin"
                />

                Signing out...
              </>
            ) : (
              <>
                <LogOut size={16} />

                Sign Out
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ==================================================
// MAIN NAVBAR COMPONENT
// ==================================================

export default function Navbar() {
  const navigate = useNavigate();

  // ================================================
  // REAL AUTHENTICATION CONTEXT
  // ================================================

  const {
    user,
    role,
    logout,
  } = useAuth();

  const adminName =
    getDisplayName(user);

  const adminEmail =
    user?.email || "";

  const adminInitials =
    getInitials(
      adminName,
      adminEmail
    );

  const adminRole =
    role === "SUPER_ADMIN"
      ? "Super Admin"
      : String(role || "")
          .replaceAll("_", " ")
          .toLowerCase()
          .replace(/\b\w/g, (character) =>
            character.toUpperCase()
          );

  // ================================================
  // NAVBAR STATES
  // ================================================

  const [search, setSearch] =
    useState("");

  const [showNotifications, setShowNotifications] =
    useState(false);

  const [showProfile, setShowProfile] =
    useState(false);

  const [showMobileSearch, setShowMobileSearch] =
    useState(false);

  const [showLogoutModal, setShowLogoutModal] =
    useState(false);

  const [loggingOut, setLoggingOut] =
    useState(false);

  const [logoutError, setLogoutError] =
    useState("");

  // ================================================
  // ELEMENT REFERENCES
  // ================================================

  const notificationRef =
    useRef(null);

  const profileRef =
    useRef(null);

  const mobileSearchRef =
    useRef(null);

  const mobileInputRef =
    useRef(null);

  const mobileSearchButtonRef =
    useRef(null);

  const logoutLock =
    useRef(false);

  // ================================================
  // DARK / LIGHT MODE
  // ================================================

  const [darkMode, setDarkMode] =
    useState(() => {
      if (
        typeof document === "undefined"
      ) {
        return false;
      }

      return (
        document.documentElement.classList.contains(
          "dark"
        ) ||
        document.documentElement.dataset.theme ===
          "dark"
      );
    });

  // ================================================
  // NOTIFICATIONS
  // ================================================

  const live = useLiveNotifications(user?.id);
  const notifications = live.items;
  const unreadCount = live.unreadCount;
  const [searchQuery,setSearchQuery] = useState(null);

  // ================================================
  // SYNC THEME
  // ================================================

  useEffect(() => {
    const root =
      document.documentElement;

    const observer =
      new MutationObserver(() => {
        const isDark =
          root.classList.contains(
            "dark"
          ) ||
          root.dataset.theme ===
            "dark";

        setDarkMode(isDark);
      });

    observer.observe(root, {
      attributes: true,

      attributeFilter: [
        "class",
        "data-theme",
      ],
    });

    return () => {
      observer.disconnect();
    };
  }, []);

  // ================================================
  // TOGGLE THEME
  // ================================================

  function toggleTheme() {
    const nextTheme =
      !darkMode;

    setDarkMode(nextTheme);

    document.documentElement.classList.toggle(
      "dark",

      nextTheme
    );

    document.documentElement.setAttribute(
      "data-theme",

      nextTheme
        ? "dark"
        : "light"
    );
  }

  // ================================================
  // OPEN RESPONSIVE SIDEBAR
  // ================================================

  function openMobileSidebar() {
    setShowNotifications(false);

    setShowProfile(false);

    setShowMobileSearch(false);

    window.dispatchEvent(
      new CustomEvent(
        "equilx:superadmin-sidebar-open"
      )
    );
  }

  // ================================================
  // SEARCH HANDLER
  // ================================================

  function handleSearch(event) {
    event.preventDefault();

    const query =
      search.trim();

    if (!query) return;

    if (query.length < 2 || query.length > 100) return;

    setSearchQuery(query);
    setShowNotifications(false);
    setShowProfile(false);

    setShowMobileSearch(false);
  }

  // ================================================
  // MOBILE SEARCH
  // ================================================

  function toggleMobileSearch() {
    setShowMobileSearch(
      (previous) => !previous
    );

    setShowNotifications(false);

    setShowProfile(false);
  }

  useEffect(() => {
    if (showMobileSearch) {
      mobileInputRef.current?.focus();
    }
  }, [showMobileSearch]);

  // ================================================
  // CLOSE MOBILE SEARCH ON RESIZE
  // ================================================

  useEffect(() => {
    const mediaQuery =
      window.matchMedia(
        "(min-width: 640px)"
      );

    function handleResize(event) {
      if (event.matches) {
        setShowMobileSearch(false);
      }
    }

    mediaQuery.addEventListener(
      "change",
      handleResize
    );

    return () => {
      mediaQuery.removeEventListener(
        "change",
        handleResize
      );
    };
  }, []);

  // ================================================
  // CLOSE DROPDOWNS ON OUTSIDE CLICK
  // ================================================

  useEffect(() => {
    function handleOutsideClick(event) {
      if (
        notificationRef.current &&
        !notificationRef.current.contains(
          event.target
        )
      ) {
        setShowNotifications(false);
      }

      if (
        profileRef.current &&
        !profileRef.current.contains(
          event.target
        )
      ) {
        setShowProfile(false);
      }

      if (
        mobileSearchRef.current &&
        !mobileSearchRef.current.contains(
          event.target
        ) &&
        !mobileSearchButtonRef.current?.contains(
          event.target
        )
      ) {
        setShowMobileSearch(false);
      }
    }

    document.addEventListener(
      "pointerdown",
      handleOutsideClick
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutsideClick
      );
    };
  }, []);

  // ================================================
  // CLOSE DROPDOWNS WITH ESCAPE
  // ================================================

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape") {
        setShowNotifications(false);

        setShowProfile(false);

        setShowMobileSearch(false);
      }
    }

    document.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, []);

  // ================================================
  // MARK NOTIFICATIONS READ
  // ================================================

  function markAllRead() {
    void live.markAllRead();
  }

  function markNotificationRead(id) {
    void live.openDetail(id);
  }

  // ================================================
  // SETTINGS NAVIGATION
  // ================================================

  function openSettings() {
    setShowProfile(false);

    navigate(
      "/superadmin/settings"
    );
  }

  // ================================================
  // OPEN LOGOUT CONFIRMATION
  // ================================================

  function openLogoutModal() {
    setShowProfile(false);

    setShowNotifications(false);

    setShowMobileSearch(false);

    setLogoutError("");

    setShowLogoutModal(true);
  }

  function closeLogoutModal() {
    if (!logoutLock.current) {
      setShowLogoutModal(false);
    }
  }

  // ================================================
  // REAL AUTHENTICATED LOGOUT
  // ================================================

  async function handleLogout() {
    if (logoutLock.current) {
      return;
    }

    logoutLock.current = true;

    setLoggingOut(true);

    setLogoutError("");

    try {
      // Existing AuthContext logout:
      // POST /auth/logout
      // Clears Axios access token.
      // Clears authenticated user state.

      await logout();

      // Remove legacy authentication storage,
      // if it exists.

      try {
        localStorage.removeItem(
          "equilx_token"
        );

        localStorage.removeItem(
          "equilx_institute_id"
        );

        sessionStorage.removeItem(
          "equilx_token"
        );

        sessionStorage.removeItem(
          "equilx_institute_id"
        );
      } catch {
        // Storage may be unavailable.
      }

      setShowLogoutModal(false);

      navigate("/login", {
        replace: true,
      });
    } catch (error) {
      setLogoutError(
        error?.message ||
          "Unable to sign out. Please try again."
      );

      setShowLogoutModal(false);
    } finally {
      logoutLock.current = false;

      setLoggingOut(false);
    }
  }

  // ================================================
  // MAIN RENDER
  // ================================================

  return (
    <>
      <header
        className="
          sticky top-0 z-40
          flex h-[72px] w-full min-w-0
          items-center justify-between
          gap-1.5 border-b
          border-[#E9EEFA]
          bg-white px-2.5
          transition-colors duration-300
          sm:gap-3 sm:px-6
          lg:gap-4 lg:px-8
          dark:border-[#3B3441]
          dark:bg-[#211E27]
        "
      >
        {/* ========================================
            LEFT NAVBAR SECTION
        ======================================== */}

        <div
          className="
            flex min-w-0 flex-1
            items-center gap-2
            sm:gap-3
          "
        >
          {/* MOBILE SIDEBAR BUTTON */}

          <button
            type="button"
            onClick={openMobileSidebar}
            aria-label="Open navigation menu"
            aria-haspopup="dialog"
            title="Open Menu"
            className={`
              ${actionButton}
              border-[#E9EEFA]
              bg-[#F8FAFF]
              lg:hidden
              dark:border-[#3B3441]
              dark:bg-[#292530]
            `}
          >
            <Menu
              size={23}
              className="
                transition-transform
                duration-300
                group-hover:scale-110
              "
            />
          </button>

          {/* MOBILE BRAND NAME */}

          <div className="min-w-0 sm:hidden">
            <h2
              className="
                truncate text-base
                font-extrabold
                tracking-tight
                text-[#10265F]
                dark:text-white
              "
            >
              Equilx{" "}

              <span className="text-[#FF2454]">
                IELTS
              </span>
            </h2>

            <p
              className="
                truncate text-[9px]
                font-medium
                text-[#7183A7]
                dark:text-[#B0A5BD]
              "
            >
              {adminRole}
            </p>
          </div>

          {/* DESKTOP & TABLET SEARCH */}

          <form
            onSubmit={handleSearch}
            className="
              relative hidden
              min-w-0 flex-1
              max-w-[440px]
              sm:block
            "
          >
            <Search
              size={18}
              className="
                pointer-events-none
                absolute left-3.5
                top-1/2
                -translate-y-1/2
                text-[#7183A7]
                dark:text-[#91899B]
              "
            />

            <input
              type="search" minLength={2} maxLength={100}
              value={search}
              onChange={(event) =>
                setSearch(
                  event.target.value
                )
              }
              placeholder="Search users, institutes, content..."
              aria-label="Search platform"
              className={searchInput}
            />

            {search && (
              <button
                type="button"
                onClick={() =>
                  setSearch("")
                }
                aria-label="Clear search"
                className="
                  absolute right-3
                  top-1/2
                  -translate-y-1/2
                  rounded-md p-1
                  text-slate-400
                  transition-colors
                  duration-300
                  hover:bg-rose-50
                  hover:text-[#FF2454]
                  dark:text-[#91899B]
                  dark:hover:bg-[#302A36]
                "
              >
                <X size={16} />
              </button>
            )}
          </form>
        </div>

        {/* ========================================
            RIGHT NAVBAR SECTION
        ======================================== */}

        <div
          className="
            ml-auto flex shrink-0
            items-center gap-0.5
            min-[400px]:gap-1.5
            sm:gap-3 xl:gap-5
          "
        >
          {/* MOBILE SEARCH BUTTON */}

          <button
            ref={mobileSearchButtonRef}
            type="button"
            onClick={toggleMobileSearch}
            aria-label="Toggle mobile search"
            aria-expanded={showMobileSearch}
            title="Search"
            className={`
              ${actionButton}
              sm:hidden
              ${
                showMobileSearch
                  ? "bg-rose-50 text-[#FF2454] dark:bg-[#302A36]"
                  : ""
              }
            `}
          >
            {showMobileSearch ? (
              <X size={20} />
            ) : (
              <Search
                size={20}
                className="
                  transition-transform
                  duration-300
                  group-hover:scale-110
                "
              />
            )}
          </button>

          {/* DARK MODE BUTTON */}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            aria-pressed={darkMode}
            title={
              darkMode
                ? "Switch to Light Mode"
                : "Switch to Dark Mode"
            }
            className={actionButton}
          >
            {darkMode ? (
              <Sun
                size={20}
                className="
                  transition-transform
                  duration-300
                  group-hover:rotate-45
                  group-hover:scale-110
                "
              />
            ) : (
              <Moon
                size={20}
                className="
                  transition-transform
                  duration-300
                  group-hover:-rotate-12
                  group-hover:scale-110
                "
              />
            )}
          </button>

          {/* ======================================
              NOTIFICATIONS
          ====================================== */}

          <div
            ref={notificationRef}
            className="sm:relative"
          >
            <button
              type="button"
              onClick={() => {
                setShowNotifications(
                  (previous) =>
                    !previous
                );

                setShowProfile(false);

                setShowMobileSearch(false);
              }}
              aria-label="Notifications"
              aria-expanded={showNotifications}
              title="Notifications"
              className={`
                ${actionButton}
                ${
                  showNotifications
                    ? "bg-rose-50 text-[#FF2454] dark:bg-[#302A36]"
                    : ""
                }
              `}
            >
              <Bell
                size={21}
                className="
                  transition-transform
                  duration-300
                  group-hover:rotate-12
                  group-hover:scale-110
                "
              />

              {unreadCount > 0 && (
                <span
                  className="
                    absolute right-0.5
                    top-0.5 flex
                    h-[17px] min-w-[17px]
                    items-center
                    justify-center
                    rounded-full
                    border-2 border-white
                    bg-[#FF2454]
                    px-0.5 text-[9px]
                    font-bold text-white
                    dark:border-[#211E27]
                  "
                >
                  {unreadCount > 99
                    ? "99+"
                    : unreadCount}
                </span>
              )}
            </button>

            {/* NOTIFICATION DROPDOWN */}

            {showNotifications && (
              <div
                className="
                  fixed left-3 right-3
                  top-[80px] z-50
                  overflow-hidden
                  rounded-2xl border
                  border-[#E9EEFA]
                  bg-white
                  shadow-[0_12px_35px_rgba(16,38,95,0.12)]
                  dark:border-[#3B3441]
                  dark:bg-[#211E27]
                  sm:absolute
                  sm:left-auto
                  sm:right-0
                  sm:top-12
                  sm:w-[350px]
                  sm:max-w-[calc(100vw-24px)]
                "
              >
                {/* HEADER */}

                <div
                  className="
                    flex items-center
                    justify-between
                    gap-3 border-b
                    border-slate-100
                    p-4
                    dark:border-[#3B3441]
                  "
                >
                  <div className="min-w-0">
                    <h3
                      className="
                        text-sm font-bold
                        text-[#10265F]
                        dark:text-white
                      "
                    >
                      Notifications
                    </h3>

                    <p
                      className="
                        mt-1 text-xs
                        text-slate-400
                        dark:text-[#91899B]
                      "
                    >
                      {live.loading ? "Loading notifications..." : `${unreadCount} unread notifications`}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={unreadCount === 0 || live.mutating || live.loading}
                    onClick={markAllRead}
                    className="
                      flex shrink-0
                      items-center gap-1
                      rounded-lg px-2 py-2
                      text-[11px]
                      font-semibold
                      text-[#FF2454]
                      transition-all
                      duration-300
                      hover:bg-rose-50
                      disabled:opacity-40
                      disabled:cursor-not-allowed
                      dark:hover:bg-[#302A36]
                    "
                  >
                    <CheckCheck size={14} />

                    Mark all read
                  </button>
                </div>

                {/* NOTIFICATION LIST */}

                <div
                  className="
                    max-h-[min(330px,50dvh)]
                    overflow-y-auto
                    overscroll-contain
                  "
                >
                  {live.error && <div role="alert" className="p-3 text-xs text-rose-500">{live.error}<button type="button" className="ml-2 underline" onClick={()=>live.refresh(undefined,true)}>Retry</button></div>}
                  {notifications.length === 0 ? (
                    <div
                      className="
                        flex flex-col
                        items-center
                        justify-center
                        px-5 py-10
                        text-center
                      "
                    >
                      <div
                        className="
                          flex h-14 w-14
                          items-center
                          justify-center
                          rounded-2xl
                          bg-[#F5F7FF]
                          text-[#94A3B8]
                          dark:bg-[#302A36]
                          dark:text-[#B0A5BD]
                        "
                      >
                        <Inbox size={27} />
                      </div>

                      <h4
                        className="
                          mt-4 text-sm
                          font-bold
                          text-[#10265F]
                          dark:text-white
                        "
                      >
                        {live.loading ? "Loading notifications" : live.error ? "Notifications unavailable" : "No notifications"}
                      </h4>

                      <p
                        className="
                          mt-2 max-w-[260px]
                          text-xs leading-5
                          text-[#7183A7]
                          dark:text-[#B0A5BD]
                        "
                      >
                        {live.loading ? "Please wait." : live.error ? "Retry to fetch your notifications." : "You are all caught up."}
                      </p>
                    </div>
                  ) : (
                    notifications.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          markNotificationRead(
                            item.id
                          )
                        }
                        className={`
                          group flex w-full
                          gap-3 border-b
                          border-slate-50
                          p-4 text-left
                          transition-all
                          duration-300
                          hover:bg-rose-50/70
                          dark:border-[#3B3441]
                          dark:hover:bg-[#302A36]
                          ${
                            item.unread
                              ? "bg-blue-50/40 dark:bg-[#283044]"
                              : "bg-white dark:bg-[#211E27]"
                          }
                        `}
                      >
                        <span
                          className="
                            mt-1 flex
                            h-9 w-9
                            shrink-0
                            items-center
                            justify-center
                            rounded-xl
                            bg-purple-50
                            text-purple-600
                            transition-all
                            duration-300
                            group-hover:scale-110
                            group-hover:-rotate-3
                            dark:bg-purple-500/15
                            dark:text-purple-300
                          "
                        >
                          <Bell size={18} />
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span
                              className="
                                break-words
                                text-xs
                                font-bold
                                text-[#10265F]
                                dark:text-white
                              "
                            >
                              {item.title}
                            </span>

                            {item.unread && (
                              <span
                                className="
                                  h-1.5 w-1.5
                                  shrink-0
                                  rounded-full
                                  bg-[#FF2454]
                                "
                              />
                            )}
                          </span>

                          <span
                            className="
                              mt-1 block
                              break-words
                              text-xs
                              leading-5
                              text-slate-500
                              dark:text-[#B0A5BD]
                            "
                          >
                            {item.message}
                          </span>

                          <span
                            className="
                              mt-1.5 block
                              text-[10px]
                              text-slate-400
                              dark:text-[#91899B]
                            "
                          >
                            {item.time}
                          </span>
                        </span>
                      </button>
                    ))
                  )}
                </div>

                {live.pagination?.totalPages > 1 && (
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 p-3 text-xs dark:border-[#3B3441]">

                    <button
                      type="button"
                      disabled={!live.pagination.hasPreviousPage || live.loading}
                      onClick={()=>live.refresh(live.pagination.page-1,true)}
                      className="font-semibold text-[#FF2454] disabled:opacity-40"
                    >
                      Previous
                    </button>

                    <span>
                      Page {live.pagination.page} of {live.pagination.totalPages}
                    </span>

                    <button
                      type="button"
                      disabled={!live.pagination.hasNextPage || live.loading}
                      onClick={()=>live.refresh(live.pagination.page+1,true)}
                      className="font-semibold text-[#FF2454] disabled:opacity-40"
                    >
                      Next
                    </button>

                  </div>
                )}

                {/* FOOTER */}

                <button
                  type="button"
                  onClick={() =>
                    setShowNotifications(
                      false
                    )
                  }
                  className="
                    w-full border-t
                    border-slate-100
                    p-3 text-xs
                    font-semibold
                    text-[#10265F]
                    transition-all
                    duration-300
                    hover:bg-rose-50
                    hover:text-[#FF2454]
                    dark:border-[#3B3441]
                    dark:text-white
                    dark:hover:bg-[#302A36]
                  "
                >
                  Close notifications
                </button>
              </div>
            )}
          </div>

          {/* NAVBAR DIVIDER */}

          <div
            className="
              hidden h-8 w-px
              shrink-0 bg-slate-100
              dark:bg-[#3B3441]
              sm:block
            "
          />

          {/* ======================================
              REAL AUTHENTICATED PROFILE
          ====================================== */}

          <div
            ref={profileRef}
            className="relative shrink-0"
          >
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => {
                setShowProfile(
                  (previous) =>
                    !previous
                );

                setShowNotifications(
                  false
                );

                setShowMobileSearch(
                  false
                );
              }}
              aria-label="Admin profile"
              aria-expanded={showProfile}
              className="
                group flex items-center
                gap-2 rounded-xl
                border border-transparent
                p-1 text-left
                transition-all
                duration-300
                hover:border-[#FF2454]/15
                hover:bg-rose-50/60
                hover:shadow-[0_4px_15px_rgba(255,36,84,0.10)]
                disabled:opacity-50
                sm:p-1.5 xl:gap-3
                dark:hover:bg-[#302A36]
                dark:hover:border-[#FF2454]/20
              "
            >
              {/* DYNAMIC USER INITIALS */}

              <AdminAvatar
                initials={adminInitials}
              />

              {/* ACTUAL NAME & EMAIL */}

              <span
                className="
                  hidden min-w-0
                  max-w-[190px]
                  xl:block
                "
              >
                <span
                  title={adminName}
                  className="
                    block truncate
                    text-sm font-bold
                    text-[#10265F]
                    dark:text-white
                  "
                >
                  {adminName}
                </span>

                <span
                  title={adminEmail}
                  className="
                    mt-0.5 block
                    truncate text-[11px]
                    text-[#7183A7]
                    dark:text-[#B0A5BD]
                  "
                >
                  {adminEmail || "—"}
                </span>
              </span>

              <ChevronDown
                size={16}
                className={`
                  hidden shrink-0
                  text-[#506995]
                  transition-transform
                  duration-300
                  dark:text-[#B0A5BD]
                  md:block
                  ${
                    showProfile
                      ? "rotate-180"
                      : ""
                  }
                `}
              />
            </button>

            {/* ====================================
                PROFILE DROPDOWN
            ==================================== */}

            {showProfile && (
              <div
                className="
                  absolute right-0
                  top-[52px] z-50
                  w-[270px]
                  max-w-[calc(100vw-24px)]
                  overflow-hidden
                  rounded-2xl border
                  border-[#E9EEFA]
                  bg-white p-2
                  shadow-[0_12px_35px_rgba(16,38,95,0.12)]
                  dark:border-[#3B3441]
                  dark:bg-[#211E27]
                  sm:top-14
                "
              >
                {/* REAL ADMIN INFORMATION */}

                <div
                  className="
                    mb-2 flex
                    items-start gap-3
                    rounded-xl border
                    border-[#E9EEFA]
                    bg-[#F8FAFF] p-3
                    dark:border-[#3B3441]
                    dark:bg-[#292530]
                  "
                >
                  <AdminAvatar
                    initials={adminInitials}
                    size="large"
                  />

                  <div className="min-w-0 flex-1">
                    <p
                      className="
                        break-words
                        text-sm font-bold
                        text-[#10265F]
                        dark:text-white
                      "
                    >
                      {adminName}
                    </p>

                    <p
                      className="
                        mt-1 break-all
                        text-[11px]
                        text-[#7183A7]
                        dark:text-[#B0A5BD]
                      "
                    >
                      {adminEmail || "Email unavailable"}
                    </p>

                    <span
                      className="
                        mt-2 inline-flex
                        items-center gap-1
                        rounded-full
                        bg-purple-50
                        px-2 py-1
                        text-[10px]
                        font-semibold
                        text-purple-600
                        dark:bg-purple-500/15
                        dark:text-purple-300
                      "
                    >
                      <ShieldCheck size={12} />

                      {adminRole}
                    </span>
                  </div>
                </div>

                {/* MY PROFILE */}

                <button
                  type="button"
                  onClick={openSettings}
                  className={dropdownButton}
                >
                  <UserRound
                    size={17}
                    className="
                      shrink-0
                      transition-transform
                      duration-300
                      group-hover:scale-110
                    "
                  />

                  My Profile
                </button>

                {/* SETTINGS */}

                <button
                  type="button"
                  onClick={openSettings}
                  className={dropdownButton}
                >
                  <Settings
                    size={17}
                    className="
                      shrink-0
                      transition-transform
                      duration-300
                      group-hover:rotate-45
                    "
                  />

                  Settings
                </button>

                {/* DIVIDER */}

                <div
                  className="
                    my-2 h-px
                    bg-slate-100
                    dark:bg-[#3B3441]
                  "
                />

                {/* REAL LOGOUT BUTTON */}

                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={openLogoutModal}
                  className="
                    group flex w-full
                    items-center gap-3
                    rounded-xl
                    px-3 py-2.5
                    text-left text-sm
                    font-medium
                    text-rose-600
                    transition-all
                    duration-300
                    hover:bg-rose-50
                    hover:shadow-[0_4px_12px_rgba(255,36,84,0.10)]
                    disabled:opacity-50
                    dark:text-rose-400
                    dark:hover:bg-rose-950/20
                  "
                >
                  {loggingOut ? (
                    <Loader2
                      size={17}
                      className="animate-spin"
                    />
                  ) : (
                    <LogOut
                      size={17}
                      className="
                        shrink-0
                        transition-transform
                        duration-300
                        group-hover:translate-x-0.5
                      "
                    />
                  )}

                  {loggingOut
                    ? "Signing out..."
                    : "Sign Out"}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ========================================
            MOBILE SEARCH DROPDOWN
        ======================================== */}

        {showMobileSearch && (
          <div
            ref={mobileSearchRef}
            className="
              absolute left-0 right-0
              top-full z-50
              border-b
              border-[#E9EEFA]
              bg-white p-3
              shadow-[0_8px_25px_rgba(16,38,95,0.10)]
              dark:border-[#3B3441]
              dark:bg-[#211E27]
              sm:hidden
            "
          >
            <form
              onSubmit={handleSearch}
              className="
                flex min-w-0
                items-center gap-2
              "
            >
              <div className="relative min-w-0 flex-1">
                <Search
                  size={18}
                  className="
                    pointer-events-none
                    absolute left-3
                    top-1/2
                    -translate-y-1/2
                    text-[#7183A7]
                    dark:text-[#91899B]
                  "
                />

                <input
                  ref={mobileInputRef}
                  type="search" minLength={2} maxLength={100}
                  value={search}
                  onChange={(event) =>
                    setSearch(
                      event.target.value
                    )
                  }
                  placeholder="Search platform..."
                  aria-label="Mobile platform search"
                  className={searchInput}
                />

                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");

                      mobileInputRef.current?.focus();
                    }}
                    aria-label="Clear mobile search"
                    className="
                      absolute right-3
                      top-1/2
                      -translate-y-1/2
                      text-slate-400
                      transition-colors
                      duration-300
                      hover:text-[#FF2454]
                    "
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={!search.trim()}
                className="
                  flex h-10 shrink-0
                  items-center
                  justify-center
                  rounded-xl
                  bg-[#FF2454]
                  px-4 text-xs
                  font-semibold
                  text-white
                  transition-all
                  duration-300
                  hover:-translate-y-0.5
                  hover:bg-[#E91D49]
                  hover:shadow-[0_4px_15px_rgba(255,36,84,0.20)]
                  disabled:cursor-not-allowed
                  disabled:opacity-50
                "
              >
                Search
              </button>
            </form>
          </div>
        )}
      </header>

      {/* ==========================================
          LOGOUT CONFIRMATION MODAL
      ========================================== */}

      {searchQuery !== null && (
        <GlobalSearchDialog
          key={searchQuery}
          initialQuery={searchQuery}
          onClose={()=>setSearchQuery(null)}
          navigate={navigate}
        />
      )}

      <NotificationDetail
        detail={live.detail}
        onClose={live.closeDetail}
        onRetry={live.openDetail}
      />

      {showLogoutModal && (
        <LogoutModal
          name={adminName}
          loading={loggingOut}
          onClose={closeLogoutModal}
          onConfirm={handleLogout}
        />
      )}

      {/* ==========================================
          LOGOUT ERROR MESSAGE
      ========================================== */}

      {logoutError && (
        <div
          role="alert"
          className="
            fixed bottom-4
            left-3 right-3 z-[130]
            mx-auto flex max-w-md
            items-start gap-3
            rounded-xl
            border border-rose-100
            bg-white p-4
            shadow-[0_8px_30px_rgba(255,36,84,0.15)]
            sm:left-auto sm:right-5
            dark:border-[#3B3441]
            dark:bg-[#211E27]
          "
        >
          <AlertTriangle
            size={20}
            className="
              mt-0.5 shrink-0
              text-[#FF2454]
            "
          />

          <p
            className="
              min-w-0 flex-1
              break-words text-sm
              text-slate-700
              dark:text-white
            "
          >
            {logoutError}
          </p>

          <button
            type="button"
            onClick={() =>
              setLogoutError("")
            }
            aria-label="Dismiss error"
            className="
              rounded-lg p-1
              text-slate-400
              hover:text-[#FF2454]
            "
          >
            <X size={17} />
          </button>
        </div>
      )}
    </>
  );
}