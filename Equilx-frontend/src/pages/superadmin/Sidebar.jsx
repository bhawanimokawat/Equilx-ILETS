import {
  useEffect,
  useRef,
  useState,
} from "react";

import { NavLink } from "react-router-dom";

import {
  LayoutDashboard,
  GraduationCap,
  BookOpen,
  LibraryBig,
  Users,
  CreditCard,
  BrainCircuit,
  Activity,
  ScrollText,
  Settings,
  ChevronDown,
  ShieldCheck,
  Crown,
  ArrowRight,
  Ticket,
  X,
} from "lucide-react";

import { useAuth } from "../../context/useAuth.js";

// ==================================================
// SUPER ADMIN NAVIGATION
// ==================================================

const menuItems = [
  {
    name: "Dashboard",
    path: "/superadmin/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "Cambridge Content",
    path: "/superadmin/cambridge-content",
    icon: BookOpen,
  },
  {
    name: "Study Materials",
    path: "/superadmin/study-materials",
    icon: LibraryBig,
  },
  {
    name: "Users & Institutes",
    path: "/superadmin/users-institutes",
    icon: Users,
  },
  {
    name: "Student Reports",
    path: "/superadmin/student-reports",
    icon: GraduationCap,
  },
  {
    name: "Plans & Payments",
    path: "/superadmin/plans-payments",
    icon: CreditCard,
  },
  {
    name: "Retention & Coupons",
    path: "/superadmin/retention-coupons",
    icon: Ticket,
  },
  {
    name: "AI Settings",
    path: "/superadmin/ai-settings",
    icon: BrainCircuit,
  },
  {
    name: "System Health",
    path: "/superadmin/system-health",
    icon: Activity,
  },
  {
    name: "Audit Logs",
    path: "/superadmin/audit-logs",
    icon: ScrollText,
  },
  {
    name: "Settings",
    path: "/superadmin/settings",
    icon: Settings,
  },
];

// ==================================================
// SHARED HOVER STYLES
// ==================================================

const hoverClass = `
  transition-all duration-300 ease-out
  hover:-translate-y-0.5
  hover:border-[#FF2454]/25
  hover:shadow-[0_5px_18px_rgba(255,36,84,0.10)]
  dark:hover:border-[#FF2454]/30
  dark:hover:shadow-[0_5px_18px_rgba(255,36,84,0.15)]
  motion-reduce:transform-none
  motion-reduce:transition-none
`;

// ==================================================
// AUTHENTICATED PROFILE HELPERS
// ==================================================

function getDisplayName(user) {
  const candidates = [
    user?.name,
    user?.profile?.name,
    user?.fullName,
    user?.profile?.fullName,
    [user?.firstName, user?.lastName]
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

function formatRole(role) {
  if (role === "SUPER_ADMIN") {
    return "Super Admin";
  }

  if (!role) {
    return "Administrator";
  }

  return String(role)
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) =>
      character.toUpperCase()
    );
}

// ==================================================
// SHARED SIDEBAR CONTENT
// ==================================================

function SidebarContent({
  mobile = false,
  onClose,
  closeRef,
  adminName,
  adminEmail,
  adminRole,
}) {
  return (
    <>
      {/* ==========================================
          BRAND LOGO
      ========================================== */}

      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-[#3B3441]">
        <NavLink
          to="/superadmin/dashboard"
          onClick={onClose}
          className="group flex min-w-0 items-center gap-3"
        >
          {/* EQUILX LOGO */}

          <div
            className="
              flex h-11 w-11 shrink-0
              items-center justify-center
              rounded-xl
              bg-gradient-to-br
              from-[#FF2454] to-[#F72585]
              text-xl font-extrabold text-white
              shadow-[0_4px_12px_rgba(255,36,84,0.18)]
              transition-all duration-300
              group-hover:scale-110
              group-hover:-rotate-3
              group-hover:brightness-110
              group-active:scale-95
            "
          >
            e
          </div>

          {/* BRAND NAME */}

          <div className="min-w-0">
            <h2
              className="
                whitespace-nowrap
                text-lg font-extrabold
                tracking-tight text-[#10265F]
                transition-colors duration-300
                group-hover:text-[#FF2454]
                dark:text-white
              "
            >
              Equilx{" "}
              <span className="text-[#FF2454]">
                IELTS
              </span>
            </h2>

            <p className="mt-0.5 whitespace-nowrap text-[8px] font-bold tracking-[1.5px] text-[#6B7FA8] dark:text-[#B0A5BD]">
              PREPARE WITH PURPOSE
            </p>
          </div>
        </NavLink>

        {/* MOBILE CLOSE BUTTON */}

        {mobile && (
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="
              flex h-8 w-8 shrink-0
              items-center justify-center
              rounded-lg text-[#7183A7]
              transition-all duration-300
              hover:rotate-90
              hover:bg-rose-50
              hover:text-[#FF2454]
              dark:text-[#B0A5BD]
              dark:hover:bg-[#302A36]
            "
          >
            <X size={21} />
          </button>
        )}
      </div>

      {/* ==========================================
          REAL AUTHENTICATED ADMIN PROFILE
      ========================================== */}

      <div className="shrink-0 px-4 pb-3 pt-4">
        <NavLink
          to="/superadmin/settings"
          onClick={onClose}
          title={adminEmail || adminName}
          className={`
            group flex w-full
            items-center justify-between
            gap-2 rounded-xl
            border border-[#E9EEFA]
            p-3 text-left
            hover:bg-[#F8FAFF]
            dark:border-[#3B3441]
            dark:hover:bg-[#302A36]
            ${hoverClass}
          `}
        >
          <div className="flex min-w-0 items-center gap-3">
            {/* EXISTING PROFILE ICON */}

            <div
              className="
                flex h-10 w-10 shrink-0
                items-center justify-center
                rounded-xl bg-purple-50
                text-purple-600
                transition-transform duration-300
                group-hover:scale-110
                group-hover:-rotate-3
                dark:bg-purple-500/15
                dark:text-purple-300
              "
            >
              <ShieldCheck size={21} />
            </div>

            {/* ACTUAL ADMIN INFORMATION */}

            <div className="min-w-0 flex-1">
              <p
                title={adminName}
                className="truncate text-sm font-bold text-[#10265F] dark:text-white"
              >
                {adminName}
              </p>

              <p
                title={adminEmail || adminRole}
                className="mt-1 truncate text-[10px] text-[#7183A7] dark:text-[#B0A5BD]"
              >
                {adminEmail || adminRole}
              </p>
            </div>
          </div>

          <ChevronDown
            size={15}
            className="
              shrink-0 text-[#10265F]
              transition-transform duration-300
              group-hover:-rotate-90
              dark:text-[#B0A5BD]
            "
          />
        </NavLink>
      </div>

      {/* ==========================================
          NAVIGATION HEADING
      ========================================== */}

      <div className="shrink-0 px-6 pb-2 pt-1">
        <p className="text-[10px] font-semibold uppercase tracking-[1.5px] text-[#94A3B8] dark:text-[#91899B]">
          Management
        </p>
      </div>

      {/* ==========================================
          SCROLLABLE NAVIGATION
      ========================================== */}

      <nav
        aria-label="Super Admin navigation"
        className="
          equilx-sidebar-scroll
          min-h-0 flex-1 space-y-1
          overflow-y-auto overflow-x-hidden
          overscroll-contain
          px-3 pb-4 pt-1
        "
      >
        {menuItems.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end
              onClick={onClose}
              className={({ isActive }) =>
                `
                  group relative flex
                  min-h-[44px] w-full
                  items-center gap-3
                  rounded-xl border
                  border-transparent
                  px-3 py-2.5 text-[13px]
                  transition-all duration-300
                  ease-out
                  hover:translate-x-0.5
                  hover:border-[#FF2454]/10
                  hover:shadow-[0_4px_12px_rgba(255,36,84,0.08)]
                  focus-visible:outline-none
                  focus-visible:ring-2
                  focus-visible:ring-[#FF2454]/40
                  motion-reduce:transform-none
                  ${
                    isActive
                      ? `
                        bg-gradient-to-r
                        from-rose-50 to-pink-50
                        font-semibold text-[#FF2454]
                        dark:from-[#3A2530]
                        dark:to-[#302331]
                      `
                      : `
                        text-[#506995]
                        hover:bg-rose-50/60
                        hover:text-[#FF2454]
                        dark:text-[#B0A5BD]
                        dark:hover:bg-[#302A36]
                        dark:hover:text-[#FF2454]
                      `
                  }
                `
              }
            >
              {({ isActive }) => (
                <>
                  {/* ACTIVE INDICATOR */}

                  <span
                    className={`
                      absolute bottom-2 left-0 top-2
                      w-1 rounded-r-full
                      bg-[#FF2454]
                      transition-opacity duration-300
                      ${
                        isActive
                          ? "opacity-100"
                          : "opacity-0"
                      }
                    `}
                  />

                  {/* MENU ICON */}

                  <Icon
                    size={19}
                    strokeWidth={
                      isActive ? 2.4 : 2
                    }
                    className="
                      shrink-0
                      transition-all duration-300
                      group-hover:scale-110
                      group-hover:-rotate-3
                    "
                  />

                  {/* MENU LABEL */}

                  <span className="min-w-0 flex-1 leading-5">
                    {item.name}
                  </span>

                  {isActive && (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF2454]" />
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* ==========================================
          PLATFORM ADMIN CARD
      ========================================== */}

      <div
        className="
          shrink-0 border-t border-slate-100
          bg-white p-3
          transition-colors duration-300
          dark:border-[#3B3441]
          dark:bg-[#211E27]
          sm:p-4
        "
      >
        <div
          className={`
            group rounded-2xl
            border border-pink-100
            bg-gradient-to-br
            from-rose-50
            via-pink-50
            to-purple-50
            p-3 sm:p-4
            dark:border-[#514052]
            dark:from-[#352630]
            dark:via-[#302633]
            dark:to-[#29243A]
            ${hoverClass}
          `}
        >
          <div className="flex items-center gap-3">
            <div
              className="
                flex h-10 w-10 shrink-0
                items-center justify-center
                rounded-xl bg-orange-100
                text-orange-500
                transition-all duration-300
                group-hover:scale-110
                group-hover:-rotate-3
                dark:bg-orange-500/15
                dark:text-orange-300
              "
            >
              <Crown size={22} />
            </div>

            <div className="min-w-0">
              <p className="text-sm font-bold text-[#10265F] dark:text-white">
                Platform Admin
              </p>

              <p className="mt-1 text-[10px] text-slate-500 dark:text-[#B0A5BD]">
                All systems overview
              </p>
            </div>
          </div>

          {/* MANAGE PLANS */}

          <NavLink
            to="/superadmin/plans-payments"
            onClick={onClose}
            className="
              group/button mt-3 flex
              w-full items-center
              justify-center gap-2
              rounded-xl bg-[#FF2454]
              px-3 py-2.5
              text-xs font-semibold text-white
              shadow-[0_4px_12px_rgba(255,36,84,0.18)]
              transition-all duration-300
              hover:-translate-y-0.5
              hover:bg-[#E91D49]
              hover:shadow-[0_6px_18px_rgba(255,36,84,0.25)]
              active:scale-[0.98]
            "
          >
            Manage Plans

            <ArrowRight
              size={15}
              className="
                transition-transform duration-300
                group-hover/button:translate-x-1
              "
            />
          </NavLink>
        </div>
      </div>
    </>
  );
}

// ==================================================
// RESPONSIVE SUPER ADMIN SIDEBAR
// ==================================================

export default function Sidebar() {
  // ================================================
  // REAL AUTHENTICATION CONTEXT
  // ================================================

  const { user, role } = useAuth();

  const adminName = getDisplayName(user);

  const adminEmail = user?.email || "";

  const adminRole = formatRole(role);

  const profileProps = {
    adminName,
    adminEmail,
    adminRole,
  };

  // ================================================
  // RESPONSIVE SIDEBAR STATE
  // ================================================

  const [mobileOpen, setMobileOpen] =
    useState(false);

  const drawerRef = useRef(null);

  const closeRef = useRef(null);

  // ================================================
  // LISTEN TO NAVBAR HAMBURGER BUTTON
  // ================================================

  useEffect(() => {
    function openSidebar() {
      if (
        !window.matchMedia(
          "(min-width: 1024px)"
        ).matches
      ) {
        setMobileOpen(true);
      }
    }

    window.addEventListener(
      "equilx:superadmin-sidebar-open",
      openSidebar
    );

    return () => {
      window.removeEventListener(
        "equilx:superadmin-sidebar-open",
        openSidebar
      );
    };
  }, []);

  // ================================================
  // CLOSE DRAWER ON DESKTOP RESIZE
  // ================================================

  useEffect(() => {
    const mediaQuery =
      window.matchMedia(
        "(min-width: 1024px)"
      );

    function handleResize(event) {
      if (event.matches) {
        setMobileOpen(false);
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
  // BODY SCROLL LOCK AND KEYBOARD ACCESSIBILITY
  // ================================================

  useEffect(() => {
    if (!mobileOpen) return undefined;

    const previousOverflow =
      document.body.style.overflow;

    const previousFocus =
      document.activeElement;

    document.body.style.overflow =
      "hidden";

    closeRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setMobileOpen(false);

        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const focusable = [
        ...(
          drawerRef.current?.querySelectorAll(
            'a[href], button:not([disabled]), [tabindex="0"]'
          ) || []
        ),
      ].filter(
        (element) =>
          element.getClientRects().length > 0
      );

      if (!focusable.length) return;

      const first = focusable[0];

      const last =
        focusable[focusable.length - 1];

      if (
        !drawerRef.current?.contains(
          document.activeElement
        )
      ) {
        event.preventDefault();

        first.focus();

        return;
      }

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
      document.body.style.overflow =
        previousOverflow;

      document.removeEventListener(
        "keydown",
        handleKeyDown
      );

      previousFocus?.focus?.();
    };
  }, [mobileOpen]);

  function closeSidebar() {
    setMobileOpen(false);
  }

  return (
    <>
      {/* ==========================================
          CUSTOM SCROLLBAR
      ========================================== */}

      <style>{`
        .equilx-sidebar-scroll {
          scrollbar-width: thin;
          scrollbar-color: #E5EAF5 transparent;
        }

        .equilx-sidebar-scroll::-webkit-scrollbar {
          width: 4px;
        }

        .equilx-sidebar-scroll::-webkit-scrollbar-track {
          background: transparent;
        }

        .equilx-sidebar-scroll::-webkit-scrollbar-thumb {
          background: #E5EAF5;
          border-radius: 20px;
        }

        .equilx-sidebar-scroll::-webkit-scrollbar-thumb:hover {
          background: #FF2454;
        }

        html.dark .equilx-sidebar-scroll {
          scrollbar-color: #514759 transparent;
        }

        html.dark .equilx-sidebar-scroll::-webkit-scrollbar-thumb {
          background: #514759;
        }

        html.dark .equilx-sidebar-scroll::-webkit-scrollbar-thumb:hover {
          background: #FF2454;
        }
      `}</style>

      {/* ==========================================
          DESKTOP SIDEBAR
          1024px AND ABOVE
      ========================================== */}

      <aside
        className="
          fixed inset-y-0 left-0 z-50
          hidden h-dvh w-[260px]
          flex-col border-r
          border-[#E9EEFA] bg-white
          transition-colors duration-300
          dark:border-[#3B3441]
          dark:bg-[#211E27]
          lg:flex
        "
      >
        <SidebarContent
          {...profileProps}
        />
      </aside>

      {/* ==========================================
          MOBILE BACKDROP
      ========================================== */}

      <div
        aria-hidden="true"
        onClick={closeSidebar}
        className={`
          fixed inset-0 z-[70]
          bg-slate-950/45
          backdrop-blur-[2px]
          transition-opacity duration-300
          lg:hidden
          ${
            mobileOpen
              ? "visible opacity-100"
              : "invisible pointer-events-none opacity-0"
          }
        `}
      />

      {/* ==========================================
          MOBILE & TABLET SIDEBAR DRAWER
      ========================================== */}

      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal={
          mobileOpen ? true : undefined
        }
        aria-label="Super Admin menu"
        aria-hidden={!mobileOpen}
        inert={!mobileOpen}
        className={`
          fixed inset-y-0 left-0
          z-[80] flex h-dvh
          w-[290px] max-w-[88vw]
          flex-col border-r
          border-[#E9EEFA] bg-white
          shadow-2xl
          transition-transform duration-300
          ease-in-out
          dark:border-[#3B3441]
          dark:bg-[#211E27]
          motion-reduce:transition-none
          lg:hidden
          ${
            mobileOpen
              ? "translate-x-0"
              : "-translate-x-full"
          }
        `}
      >
        <SidebarContent
          mobile
          onClose={closeSidebar}
          closeRef={closeRef}
          {...profileProps}
        />
      </aside>
    </>
  );
}