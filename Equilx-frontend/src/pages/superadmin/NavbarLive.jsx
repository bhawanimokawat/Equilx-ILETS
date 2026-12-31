

import {
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";

import {
  X,
  Search,
  Bell,
  ArrowRight,
  Loader2
} from "lucide-react";

import navbarService, {
  createNotificationSocket
} from "../../services/super-admin/navbar.service";

const initial = {
  owner: null,
  items: [],
  unreadCount: 0,
  pagination: null,
  loading: true,
  error: ""
};

const emptyDetail = {
  id: null,
  item: null,
  loading: false,
  error: ""
};

const errorText = e =>
  e?.message || "Request could not be completed.";

const toItem = n => ({
  ...n,
  unread: !n.isRead,
  message: n.body || "",
  time: n.createdAt
    ? new Date(n.createdAt).toLocaleString()
    : ""
});

const modules = {
  USERS: [
    "Users",
    "/superadmin/users-institutes"
  ],
  INSTITUTES: [
    "Institutes",
    "/superadmin/users-institutes"
  ],
  BOOKS: [
    "Books",
    "/superadmin/cambridge-content"
  ],
  TESTS: [
    "Tests",
    "/superadmin/cambridge-content"
  ],
  PAYMENTS: [
    "Payments",
    "/superadmin/plans-payments"
  ],
  SUBSCRIPTIONS: [
    "Subscriptions",
    "/superadmin/plans-payments"
  ],
  COUPONS: [
    "Coupons",
    "/superadmin/retention-coupons"
  ],
  PLANS: [
    "Plans",
    "/superadmin/plans-payments"
  ]
};

// ================================================
// NOTIFICATION HOOK
// ================================================

export function useLiveNotifications(userId) {

  const [state, setState] =
    useState(initial);

  const [detail, setDetail] =
    useState(emptyDetail);

  const [mutating, setMutating] =
    useState(false);

  const page = useRef(1);
  const seq = useRef(0);
  const detailSeq = useRef(0);

  const alive = useRef(false);
  const request = useRef(null);
  const lock = useRef(false);

  const ownerRef = useRef(userId);
  ownerRef.current = userId;

  const refresh = useCallback(
    async (
      nextPage = page.current,
      showLoading = false
    ) => {

      if (!userId || !alive.current) return;

      const current = ++seq.current;

      page.current = nextPage;

      request.current?.abort();

      const controller = new AbortController();

      request.current = controller;

      if (showLoading) {
        setState(s => ({
          ...s,
          loading: true,
          error: ""
        }));
      }

      const [list, count] =
        await Promise.allSettled([
          navbarService.listNotifications(
            nextPage,
            controller.signal
          ),

          navbarService.unreadCount(
            controller.signal
          )
        ]);

      if (
        !alive.current ||
        controller.signal.aborted ||
        current !== seq.current ||
        ownerRef.current !== userId
      ) {
        return;
      }

      if (list.status === "fulfilled") {

        const d = list.value;

        const totalPages =
          d.pagination?.totalPages || 0;

        if (
          nextPage > 1 &&
          nextPage > totalPages
        ) {
          page.current = Math.max(1, totalPages);

          void refresh(page.current, true);

          return;
        }

        page.current = nextPage;

        setState({
          owner: userId,
          items: d.items.map(toItem),
          unreadCount: d.unreadCount,
          pagination: d.pagination,
          loading: false,
          error: ""
        });

      } else {

        setState(s => ({
          ...s,
          owner: userId,

          unreadCount:
            count.status === "fulfilled"
              ? count.value.unreadCount
              : s.unreadCount,

          loading: false,

          error: errorText(list.reason)
        }));
      }

    },
    [userId]
  );

  // ================================================
  // REAL-TIME SOCKET CONNECTION
  // ================================================

  useEffect(() => {

    alive.current = true;

    page.current = 1;

    setState({
      ...initial,
      owner: userId
    });

    setDetail(emptyDetail);
    setMutating(false);

    lock.current = false;

    if (!userId) {
      return () => {
        alive.current = false;
      };
    }

    let timer;

    const socket =
      createNotificationSocket();

    const schedule = () => {
      clearTimeout(timer);

      timer = setTimeout(
        () => void refresh(),
        180
      );
    };

    socket.on(
      "notification:ready",
      schedule
    );

    socket.on(
      "notification:changed",
      schedule
    );

    socket.connect();

    void refresh(1, true);

    // Periodic sync also protects against an
    // interrupted or missed socket event.

    const poll = setInterval(() => {

      void refresh().then(() => {

        if (
          alive.current &&
          ownerRef.current === userId &&
          !socket.connected &&
          !socket.active
        ) {
          socket.connect();
        }
      });

    }, 60000);

    return () => {

      alive.current = false;

      seq.current++;
      detailSeq.current++;

      request.current?.abort();

      clearTimeout(timer);
      clearInterval(poll);

      socket.off(
        "notification:ready",
        schedule
      );

      socket.off(
        "notification:changed",
        schedule
      );

      socket.disconnect();
    };

  }, [userId, refresh]);

  // ================================================
  // MARK ALL AS READ
  // ================================================

  const markAllRead = async () => {

    if (lock.current || !userId) return;

    lock.current = true;

    setMutating(true);

    try {

      await navbarService.markAllRead();

      if (
        ownerRef.current === userId &&
        alive.current
      ) {
        await refresh();
      }

    } catch (error) {

      if (
        ownerRef.current === userId &&
        alive.current
      ) {
        setState(s => ({
          ...s,
          error: errorText(error)
        }));
      }

    } finally {

      if (
        ownerRef.current === userId &&
        alive.current
      ) {
        lock.current = false;
        setMutating(false);
      }
    }
  };

  // ================================================
  // NOTIFICATION DETAILS & MARK READ
  // ================================================

  const openDetail = async id => {

    const current = ++detailSeq.current;

    setDetail({
      id,
      item: null,
      loading: true,
      error: ""
    });

    try {

      let item =
        await navbarService.notificationDetails(id);

      if (
        !alive.current ||
        ownerRef.current !== userId ||
        current !== detailSeq.current
      ) {
        return;
      }

      if (!item.isRead) {

        const result =
          await navbarService.markRead(id);

        item = result.notification;

        if (
          alive.current &&
          ownerRef.current === userId
        ) {
          void refresh();
        }
      }

      if (
        alive.current &&
        ownerRef.current === userId &&
        current === detailSeq.current
      ) {

        setDetail({
          id,
          item,
          loading: false,
          error: ""
        });
      }

    } catch (error) {

      if (
        alive.current &&
        ownerRef.current === userId &&
        current === detailSeq.current
      ) {

        setDetail({
          id,
          item: null,
          loading: false,
          error: errorText(error)
        });
      }
    }
  };

  const closeDetail = () => {
    detailSeq.current++;
    setDetail(emptyDetail);
  };

  return {
    ...(state.owner === userId
      ? state
      : initial),

    mutating,
    detail,
    refresh,
    markAllRead,
    openDetail,
    closeDetail
  };
}

// ================================================
// RESPONSIVE DIALOG
// ================================================

function Dialog({
  title,
  onClose,
  children
}) {

  const ref = useRef(null);

  useEffect(() => {

    const d = ref.current;

    if (d && !d.open) {
      d.showModal();
    }

    return () => {
      if (d?.open) d.close();
    };

  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
      onClick={e => {
        if (
          e.target === e.currentTarget
        ) {
          onClose();
        }
      }}
      className="
        fixed inset-0 m-auto
        w-[min(94vw,680px)]
        max-h-[85dvh]
        overflow-y-auto
        rounded-2xl border
        border-[#E9EEFA]
        bg-white p-0
        text-[#10265F]
        shadow-xl
        backdrop:bg-black/35
        dark:border-[#3B3441]
        dark:bg-[#211E27]
        dark:text-white
      "
    >

      <div
        className="
          sticky top-0 z-10
          flex items-center
          justify-between gap-4
          border-b border-slate-100
          bg-white p-4
          dark:border-[#3B3441]
          dark:bg-[#211E27]
        "
      >
        <h2 className="text-base font-bold">
          {title}
        </h2>

        <button
          type="button"
          aria-label="Close dialog"
          onClick={onClose}
          className="
            rounded-lg p-2
            hover:bg-rose-50
            hover:text-[#FF2454]
            dark:hover:bg-[#302A36]
          "
        >
          <X size={19} />
        </button>
      </div>

      <div className="p-4">
        {children}
      </div>

    </dialog>
  );
}

// ================================================
// NOTIFICATION DETAILS
// ================================================

export function NotificationDetail({
  detail,
  onClose,
  onRetry
}) {

  if (!detail.id) return null;

  return (
    <Dialog
      title="Notification details"
      onClose={onClose}
    >

      {detail.loading ? (

        <p
          role="status"
          className="flex items-center gap-2 text-sm"
        >
          <Loader2
            className="animate-spin"
            size={17}
          />

          Loading notification...
        </p>

      ) : detail.error ? (

        <div
          role="alert"
          className="text-sm text-rose-500"
        >
          {detail.error}

          <button
            type="button"
            onClick={() => onRetry(detail.id)}
            className="ml-3 underline"
          >
            Retry
          </button>
        </div>

      ) : detail.item && (

        <div className="space-y-3">

          <Bell
            size={24}
            className="text-[#FF2454]"
          />

          <h3 className="break-words text-lg font-semibold">
            {detail.item.title}
          </h3>

          <p
            className="
              whitespace-pre-wrap
              break-words text-sm leading-6
              text-slate-600
              dark:text-[#B0A5BD]
            "
          >
            {detail.item.body ||
              "No additional details."}
          </p>

          <p className="text-xs text-slate-500 dark:text-[#B0A5BD]">
            {new Date(
              detail.item.createdAt
            ).toLocaleString()}
          </p>

        </div>

      )}

    </Dialog>
  );
}

// ================================================
// GLOBAL SEARCH DIALOG
// ================================================

export function GlobalSearchDialog({
  initialQuery,
  onClose,
  navigate
}) {

  const [input, setInput] =
    useState(initialQuery);

  const [query, setQuery] =
    useState(initialQuery);

  const [type, setType] =
    useState("ALL");

  const [limit, setLimit] =
    useState(5);

  const [revision, retry] =
    useState(0);

  const [state, setState] =
    useState({
      loading: true,
      error: "",
      data: null
    });

  useEffect(() => {

    const controller =
      new AbortController();

    setState({
      loading: true,
      error: "",
      data: null
    });

    navbarService.search(
      query,
      type,
      limit,
      controller.signal
    )
    .then(data => {

      if (!controller.signal.aborted) {
        setState({
          loading: false,
          error: "",
          data
        });
      }
    })
    .catch(error => {

      if (!controller.signal.aborted) {
        setState({
          loading: false,
          error: errorText(error),
          data: null
        });
      }
    });

    return () => controller.abort();

  }, [query, type, limit, revision]);

  function submit(event) {

    event.preventDefault();

    const q = input.trim();

    if (
      q.length < 2 ||
      q.length > 100
    ) {
      return;
    }

    setQuery(q);

    setLimit(
      type === "ALL" ? 5 : 20
    );

    retry(v => v + 1);
  }

  return (
    <Dialog
      title="Global search"
      onClose={onClose}
    >

      <form
        onSubmit={submit}
        className="flex flex-col gap-2 sm:flex-row"
      >

        <div className="relative flex-1">

          <Search
            size={18}
            className="absolute left-3 top-3.5 text-slate-400"
          />

          <input
            aria-label="Search query"
            value={input}
            maxLength={100}
            onChange={e => setInput(e.target.value)}
            placeholder="Search platform"
            className="
              h-11 w-full rounded-xl
              border border-[#E7ECF8]
              bg-transparent
              pl-10 pr-3 text-sm
              dark:border-[#3B3441]
            "
          />

        </div>

        <select
          aria-label="Search category"
          value={type}
          onChange={e => {
            setType(e.target.value);

            setLimit(
              e.target.value === "ALL"
                ? 5
                : 20
            );
          }}
          className="
            rounded-xl border
            border-[#E7ECF8]
            bg-white px-3 text-sm
            dark:border-[#3B3441]
            dark:bg-[#292530]
          "
        >

          <option value="ALL">
            All categories
          </option>

          {Object.entries(modules).map(([k, v]) => (

            <option
              key={k}
              value={k}
            >
              {v[0]}
            </option>

          ))}

        </select>

        <button
          type="submit"
          disabled={input.trim().length < 2}
          className="
            rounded-xl bg-[#FF2454]
            px-4 py-2 text-sm
            font-semibold text-white
            disabled:opacity-50
          "
        >
          Search
        </button>

      </form>

      <div className="mt-4 space-y-4">

        {state.loading ? (

          <p
            role="status"
            className="flex items-center gap-2 text-sm"
          >
            <Loader2
              size={17}
              className="animate-spin"
            />

            Searching...
          </p>

        ) : state.error ? (

          <div
            role="alert"
            className="text-sm text-rose-500"
          >
            {state.error}

            <button
              type="button"
              onClick={() => retry(v => v + 1)}
              className="ml-2 underline"
            >
              Retry
            </button>

          </div>

        ) : state.data?.totalReturned === 0 ? (

          <p className="py-6 text-center text-sm text-slate-500">
            No results for "{query}".
          </p>

        ) : (

          <>

            <p className="text-xs text-slate-500 dark:text-[#B0A5BD]">

              {state.data?.totalReturned || 0} results returned

              {state.data?.hasMore
                ? " ? more matches available"
                : ""}

            </p>

            {state.data?.groups
              ?.filter(g => g.items.length)
              .map(g => (

              <section
                key={g.type}
                className="
                  rounded-xl border
                  border-[#E9EEFA]
                  p-3 dark:border-[#3B3441]
                "
              >

                <div className="mb-2 flex items-center justify-between gap-2">

                  <h3 className="text-sm font-bold">
                    {modules[g.type]?.[0] || g.type}
                  </h3>

                  {g.hasMore && limit < 20 && (

                    <button
                      type="button"
                      onClick={() => {
                        setType(g.type);
                        setLimit(20);
                      }}
                      className="text-xs font-semibold text-[#FF2454]"
                    >
                      More results
                    </button>

                  )}

                </div>

                {g.items.map(item => (

                  <div
                    key={item.id}
                    className="
                      flex flex-wrap
                      items-center justify-between
                      gap-2 border-t
                      border-slate-100 py-3
                      dark:border-[#3B3441]
                    "
                  >

                    <div className="min-w-0 flex-1">

                      <p className="break-words text-sm font-semibold">
                        {item.title}
                      </p>

                      <p
                        className="
                          break-words text-xs
                          text-slate-500
                          dark:text-[#B0A5BD]
                        "
                      >
                        {item.subtitle}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {item.status}
                      </p>

                    </div>

                    {modules[g.type] && (

                      <button
                        type="button"
                        onClick={() => {

                          onClose();

                          navigate(
                            modules[g.type][1]
                          );
                        }}
                        className="
                          flex items-center gap-1
                          rounded-lg px-2 py-2
                          text-xs font-semibold
                          text-[#FF2454]
                          hover:bg-rose-50
                          dark:hover:bg-[#302A36]
                        "
                      >
                        Open module

                        <ArrowRight size={13} />

                      </button>

                    )}

                  </div>

                ))}

                {g.hasMore && limit === 20 && (

                  <p className="text-xs text-slate-500">
                    Refine the search to see more matches.
                  </p>

                )}

              </section>

            ))}

          </>

        )}

      </div>

    </Dialog>
  );
}

