import React, {
  useEffect,
  useState,
} from "react";

import {
  Bell,
  Mail,
  MessageSquare,
  Save,
  RefreshCw,
  LoaderCircle,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import navbarService from "../../services/super-admin/navbar.service";

const fields = [
  {
    key: "inAppEnabled",
    title: "In-App Notifications",
    description: "Receive notifications inside the Equilx platform.",
    icon: Bell,
  },
  {
    key: "emailEnabled",
    title: "Email Notifications",
    description: "Allow eligible account notifications by email.",
    icon: Mail,
  },
  {
    key: "messageEmailEnabled",
    title: "Message Email Notifications",
    description: "Allow eligible message notifications by email.",
    icon: MessageSquare,
  },
];

const cardClass =
  "rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6 shadow-sm transition-all duration-300 hover:shadow-[0_8px_30px_rgba(255,36,84,0.08)] dark:border-[#3B3441] dark:bg-[#211E27]";

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#10265F] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#19377F] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#FF2454] dark:hover:bg-[#E51E49]";

const secondaryClass =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE1EA] px-4 py-3 text-sm font-semibold text-[#344054] transition hover:bg-gray-50 disabled:opacity-50 dark:border-[#3B3441] dark:text-gray-200 dark:hover:bg-[#302B36]";

function getError(error) {
  return (
    error?.response?.data?.error?.message ||
    error?.response?.data?.message ||
    error?.message ||
    "Unable to process notification preferences."
  );
}

function normalize(data) {
  const result = {};

  for (const field of fields) {
    if (typeof data?.[field.key] !== "boolean") {
      throw new Error("Invalid notification preference response.");
    }

    result[field.key] = data[field.key];
  }

  return result;
}

export default function NotificationPreferences() {
  const [saved, setSaved] = useState(null);
  const [values, setValues] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");
      setMessage("");

      try {
        const response =
          await navbarService.getPreferences();

        const preferences = normalize(response);

        if (active) {
          setSaved(preferences);
          setValues(preferences);
        }
      } catch (err) {
        if (active) {
          setError(getError(err));
          setSaved(null);
          setValues(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [reload]);

  const dirty =
    saved && values &&
    fields.some(
      (field) =>
        saved[field.key] !== values[field.key]
    );

  function toggle(key) {
    setValues((previous) => ({
      ...previous,
      [key]: !previous[key],
    }));

    setMessage("");
    setError("");
  }

  async function handleSave(event) {
    event.preventDefault();

    if (!dirty || saving) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const changes = {};

      for (const field of fields) {
        if (
          values[field.key] !== saved[field.key]
        ) {
          changes[field.key] = values[field.key];
        }
      }

      const response =
        await navbarService.updatePreferences(changes);

      const updated = normalize(response);

      setSaved(updated);
      setValues(updated);

      setMessage(
        "Notification preferences saved successfully."
      );
    } catch (err) {
      setError(getError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">

      <div className={cardClass}>
        <div className="flex items-start gap-4">

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#10265F]/10 text-[#10265F] dark:bg-[#FF2454]/10 dark:text-[#FF2454]">
            <Bell size={23} />
          </div>

          <div>
            <h2 className="text-lg font-bold text-[#172033] dark:text-white">
              Notification Preferences
            </h2>

            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Manage how you receive notifications from Equilx.
            </p>
          </div>

        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/10 dark:text-red-400">
          <AlertCircle size={19} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {message && (
        <div role="status" className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700 dark:border-green-900/40 dark:bg-green-900/10 dark:text-green-400">
          <CheckCircle2 size={19} className="shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {loading ? (

        <div className={cardClass + " flex min-h-64 flex-col items-center justify-center gap-3"}>
          <LoaderCircle
            size={30}
            className="animate-spin text-[#10265F] dark:text-[#FF2454]"
          />

          <p className="text-sm text-gray-500 dark:text-gray-400">
            Loading notification preferences...
          </p>
        </div>

      ) : !values ? (

        <div className={cardClass}>
          <button
            type="button"
            className={secondaryClass}
            onClick={() => setReload((previous) => previous + 1)}
          >
            <RefreshCw size={16} />
            Retry
          </button>
        </div>

      ) : (

        <form
          onSubmit={handleSave}
          className="space-y-4"
        >

          {fields.map((field) => {
            const Icon = field.icon;
            const enabled = values[field.key];

            return (
              <div
                key={field.key}
                className={cardClass}
              >
                <div className="flex items-center justify-between gap-4">

                  <div className="flex min-w-0 items-start gap-3 sm:gap-4">

                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-[#10265F] dark:bg-[#302B36] dark:text-[#FF2454]">
                      <Icon size={21} />
                    </div>

                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[#172033] dark:text-white sm:text-base">
                        {field.title}
                      </h3>

                      <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-gray-400 sm:text-sm">
                        {field.description}
                      </p>

                      <p className={
                        "mt-2 text-xs font-medium " +
                        (enabled
                          ? "text-green-600 dark:text-green-400"
                          : "text-gray-500 dark:text-gray-400")
                      }>
                        {enabled ? "Enabled" : "Disabled"}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-label={field.title}
                    aria-checked={enabled}
                    disabled={saving}
                    onClick={() => toggle(field.key)}
                    className={
                      "relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2454] disabled:opacity-50 " +
                      (enabled
                        ? "bg-[#10265F] dark:bg-[#FF2454]"
                        : "bg-gray-300 dark:bg-gray-600")
                    }
                  >
                    <span className={
                      "absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-transform " +
                      (enabled ? "translate-x-5" : "translate-x-0")
                    } />
                  </button>

                </div>
              </div>
            );
          })}

          <div className={cardClass}>

            <p className="mb-5 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
              Email delivery also depends on verified email
              status and platform delivery configuration.
              Changes apply to notification delivery according
              to the platform's notification policies.
            </p>

            <div className="flex flex-col justify-end gap-3 sm:flex-row">

              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setValues(saved);
                  setError("");
                  setMessage("");
                }}
                className={secondaryClass}
              >
                Reset Changes
              </button>

              <button
                type="submit"
                disabled={!dirty || saving}
                className={buttonClass}
              >
                {saving ? (
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />
                ) : (
                  <Save size={17} />
                )}

                {saving ? "Saving..." : "Save Preferences"}
              </button>

            </div>
          </div>
        </form>
      )}

    </div>
  );
}
