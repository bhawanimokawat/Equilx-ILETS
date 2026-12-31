import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  UserRound,
  ShieldCheck,
  LockKeyhole,
  Save,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Mail,
  Phone,
  CalendarDays,
  Monitor,
  LogOut,
  Eye,
  EyeOff,
  AlertCircle,
  LoaderCircle,
  Building2,
  BadgeCheck,
} from "lucide-react";

import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import { useAuth } from "../../context/useAuth";
import settingsService from "../../services/Trainer/settingService";

const cardClass =
  "rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm dark:border-[#3B3441] dark:bg-[#211E27]";

const inputClass =
  "w-full rounded-xl border border-[#DCE1EA] bg-white px-4 py-3 text-sm text-[#172033] outline-none transition placeholder:text-gray-400 focus:border-[#2454A6] focus:ring-2 focus:ring-[#2454A6]/10 dark:border-[#3B3441] dark:bg-[#19171E] dark:text-white dark:focus:border-[#FF2454]";

const labelClass =
  "mb-2 block text-sm font-medium text-[#344054] dark:text-gray-300";

const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#10265F] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#19377F] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#FF2454] dark:hover:bg-[#E51E49]";

const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE1EA] px-4 py-3 text-sm font-semibold text-[#344054] transition hover:bg-gray-50 disabled:opacity-60 dark:border-[#3B3441] dark:text-gray-200 dark:hover:bg-[#302B36]";

const rowClass =
  "flex items-center justify-between gap-4 border-b border-[#E5E7EB] py-4 last:border-0 dark:border-[#3B3441]";

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.error?.message ||
  error?.response?.data?.message ||
  error?.message ||
  fallback;

const formatDate = (date) => {
  if (!date) return "Not available";

  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return "Not available";

  return parsedDate.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

const formatStatus = (status) =>
  status ? status.toLowerCase().replaceAll("_", " ") : "—";

/* ---------- Small reusable pieces ---------- */

function Skeleton({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-md bg-slate-200 motion-safe:animate-pulse dark:bg-[#3B3441] ${className}`}
    />
  );
}

function SettingsSkeleton() {
  return (
    <div role="status" aria-label="Loading settings" className="space-y-6">
      <div className={cardClass}>
        <Skeleton className="mb-2 h-5 w-48" />
        <Skeleton className="mb-6 h-4 w-72" />
        <div className="space-y-5">
          {[0, 1, 2].map((item) => (
            <div key={item} className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
          ))}
        </div>
      </div>
      <div className={cardClass}>
        <Skeleton className="mb-4 h-5 w-44" />
        {[0, 1, 2].map((item) => (
          <div key={item} className="flex justify-between gap-4 py-4">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}

function InfoRow({ icon: Icon, label, children }) {
  return (
    <div className={rowClass}>
      <div className="flex items-center gap-3">
        <Icon size={18} className="text-gray-400" />
        <span className="text-sm text-gray-600 dark:text-gray-400">{label}</span>
      </div>
      <span className="text-right text-sm font-semibold capitalize text-[#172033] dark:text-white">
        {children}
      </span>
    </div>
  );
}

function StatusItem({ label, value, positive }) {
  return (
    <div className={rowClass}>
      <span className="text-sm text-gray-600 dark:text-gray-400">{label}</span>

      <span
        className={`inline-flex items-center gap-2 text-sm font-semibold ${
          positive ? "text-green-600 dark:text-green-400" : "text-red-500"
        }`}
      >
        {positive ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
        {value}
      </span>
    </div>
  );
}

function PasswordField({ label, value, onChange, placeholder, autoComplete, minLength }) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label className={labelClass}>{label}</label>
      <div className="relative">
        <LockKeyhole
          size={18}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
        />
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className={`${inputClass} pl-11 pr-12`}
          autoComplete={autoComplete}
          minLength={minLength}
          required
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400"
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  );
}

/* ---------- Page ---------- */

const TrainerSettings = () => {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [activeTab, setActiveTab] = useState("profile");

  const [profile, setProfile] = useState({
    id: "",
    name: "",
    email: "",
    phone: "",
    emailVerified: false,
    createdAt: null,
  });

  // The trainer's active membership (institute, role, joined date).
  const [membership, setMembership] = useState(null);
  const [security, setSecurity] = useState(null);

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [profileResponse, securityResponse] = await Promise.all([
        settingsService.getProfile(),
        settingsService.getSecurity(),
      ]);

      const user = profileResponse?.data?.user;

      if (!user) {
        throw new Error("Unable to load your account profile.");
      }

      setProfile({
        id: user.id || "",
        name: user.profile?.name || "",
        email: user.email || "",
        phone: user.profile?.phone || "",
        emailVerified: Boolean(user.emailVerified ?? user.emailVerifiedAt),
        createdAt: user.createdAt || null,
      });

      const trainerMembership = (user.memberships || []).find(
        (item) => item.role === "TRAINER" && item.status === "ACTIVE"
      );
      setMembership(trainerMembership || null);

      setSecurity(securityResponse?.data?.security || null);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load settings."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleProfileChange = (event) => {
    const { name, value } = event.target;
    setProfile((previous) => ({ ...previous, [name]: value }));
  };

  const handleSaveProfile = async (event) => {
    event.preventDefault();

    setMessage("");
    setError("");

    if (!profile.name.trim()) {
      setError("Please enter your full name.");
      return;
    }

    setSavingProfile(true);

    try {
      const response = await settingsService.updateProfile({
        name: profile.name.trim(),
        phone: profile.phone.trim(),
      });

      const updatedUser = response?.data?.user;

      if (updatedUser) {
        setProfile((previous) => ({
          ...previous,
          name: updatedUser.profile?.name || "",
          phone: updatedUser.profile?.phone || "",
          email: updatedUser.email || previous.email,
        }));
      }

      setMessage(response?.message || "Profile updated successfully.");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to update your profile."));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (event) => {
    event.preventDefault();

    setMessage("");
    setError("");

    if (!passwords.currentPassword || !passwords.newPassword) {
      setError("Please fill in all password fields.");
      return;
    }

    if (passwords.newPassword.length < 8) {
      setError("New password must contain at least 8 characters.");
      return;
    }

    if (passwords.newPassword !== passwords.confirmPassword) {
      setError("New password and confirm password do not match.");
      return;
    }

    if (passwords.currentPassword === passwords.newPassword) {
      setError("New password must be different from current password.");
      return;
    }

    setChangingPassword(true);

    try {
      const response = await settingsService.changePassword(
        passwords.currentPassword,
        passwords.newPassword
      );

      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });

      setMessage(
        response?.message ||
          "Password changed successfully. Please log in again if required."
      );
    } catch (err) {
      setError(getErrorMessage(err, "Unable to change password."));
    } finally {
      setChangingPassword(false);
    }
  };

  const handleLogout = async () => {
    setMessage("");
    setError("");
    setLoggingOut(true);

    try {
      // Clears the session in the auth context as well as on the server.
      await logout();
      navigate("/login", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to log out."));
      setLoggingOut(false);
    }
  };

  const tabs = [
    {
      id: "profile",
      label: "Profile",
      description: "Manage your personal account information",
      icon: UserRound,
    },
    {
      id: "security",
      label: "Security",
      description: "Manage password and account security",
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F5F7FF] dark:bg-[#17151B]">
      <Sidebar />

      <div className="min-h-screen lg:ml-[260px]">
        <Navbar />

        <main className="p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            <div className="mb-7">
              <h1 className="text-2xl font-bold text-[#172033] dark:text-white sm:text-3xl">
                Settings
              </h1>

              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                Manage your trainer profile and account security.
              </p>
            </div>

            {message && (
              <div
                role="status"
                className="mb-5 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700 dark:border-green-900/50 dark:bg-green-900/10 dark:text-green-400"
              >
                <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
                <span>{message}</span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-900/10 dark:text-red-400"
              >
                <AlertCircle size={19} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[250px_1fr]">
              <aside className="h-fit rounded-2xl border border-[#E5E7EB] bg-white p-3 shadow-sm dark:border-[#3B3441] dark:bg-[#211E27]">
                <div className="px-3 py-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                    Account Settings
                  </p>
                </div>

                <div className="space-y-1">
                  {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const selected = activeTab === tab.id;

                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(tab.id);
                          setMessage("");
                          setError("");
                        }}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition ${
                          selected
                            ? "bg-[#10265F]/10 text-[#10265F] dark:bg-[#FF2454]/10 dark:text-[#FF2454]"
                            : "text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-[#302B36]"
                        }`}
                      >
                        <Icon size={19} />

                        <div>
                          <p className="text-sm font-semibold">{tab.label}</p>
                          <p className="mt-0.5 text-xs opacity-70">
                            {tab.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </aside>

              <section className="min-w-0">
                {loading ? (
                  <SettingsSkeleton />
                ) : (
                  <>
                    {activeTab === "profile" && (
                      <div className="space-y-6">
                        <div className={cardClass}>
                          <div className="mb-6">
                            <h2 className="text-lg font-bold text-[#172033] dark:text-white">
                              Profile Information
                            </h2>
                            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                              Update your account&apos;s personal information.
                            </p>
                          </div>

                          <form onSubmit={handleSaveProfile}>
                            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                              <div className="sm:col-span-2">
                                <label htmlFor="trainer-name" className={labelClass}>
                                  Full Name
                                </label>
                                <div className="relative">
                                  <UserRound
                                    size={18}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                                  />
                                  <input
                                    id="trainer-name"
                                    type="text"
                                    name="name"
                                    value={profile.name}
                                    onChange={handleProfileChange}
                                    placeholder="Enter your full name"
                                    className={`${inputClass} pl-11`}
                                    maxLength={100}
                                    required
                                  />
                                </div>
                              </div>

                              <div className="sm:col-span-2">
                                <label htmlFor="trainer-email" className={labelClass}>
                                  Email Address
                                </label>
                                <div className="relative">
                                  <Mail
                                    size={18}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                                  />
                                  <input
                                    id="trainer-email"
                                    type="email"
                                    value={profile.email}
                                    readOnly
                                    className={`${inputClass} cursor-not-allowed pl-11 opacity-70`}
                                  />
                                </div>
                                <p className="mt-2 text-xs text-gray-400">
                                  Email address cannot be changed here.
                                </p>
                              </div>

                              <div className="sm:col-span-2">
                                <label htmlFor="trainer-phone" className={labelClass}>
                                  Phone Number
                                </label>
                                <div className="relative">
                                  <Phone
                                    size={18}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                                  />
                                  <input
                                    id="trainer-phone"
                                    type="tel"
                                    name="phone"
                                    value={profile.phone}
                                    onChange={handleProfileChange}
                                    placeholder="Enter your phone number"
                                    className={`${inputClass} pl-11`}
                                    maxLength={20}
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-5 dark:border-[#3B3441]">
                              <button
                                type="button"
                                onClick={loadSettings}
                                className={secondaryButtonClass}
                                disabled={loading || savingProfile}
                              >
                                <RefreshCw size={16} />
                                Reset
                              </button>

                              <button
                                type="submit"
                                className={buttonClass}
                                disabled={savingProfile}
                              >
                                {savingProfile ? (
                                  <LoaderCircle size={17} className="animate-spin" />
                                ) : (
                                  <Save size={17} />
                                )}
                                {savingProfile ? "Saving..." : "Save Changes"}
                              </button>
                            </div>
                          </form>
                        </div>

                        <div className={cardClass}>
                          <h2 className="text-lg font-bold text-[#172033] dark:text-white">
                            Institute &amp; Role
                          </h2>

                          <div className="mt-4">
                            <InfoRow icon={ShieldCheck} label="Account Role">
                              Trainer
                            </InfoRow>

                            <InfoRow icon={Building2} label="Institute">
                              {membership?.institute?.name || "Not available"}
                            </InfoRow>

                            <InfoRow icon={BadgeCheck} label="Membership Status">
                              {formatStatus(membership?.status)}
                            </InfoRow>

                            <InfoRow icon={CalendarDays} label="Joined Institute">
                              {formatDate(membership?.joinedAt)}
                            </InfoRow>
                          </div>
                        </div>

                        <div className={cardClass}>
                          <h2 className="text-lg font-bold text-[#172033] dark:text-white">
                            Account Information
                          </h2>

                          <div className="mt-4">
                            <InfoRow icon={CalendarDays} label="Member Since">
                              {formatDate(profile.createdAt)}
                            </InfoRow>

                            <StatusItem
                              label="Email Verification"
                              value={profile.emailVerified ? "Verified" : "Not Verified"}
                              positive={profile.emailVerified}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {activeTab === "security" && (
                      <div className="space-y-6">
                        <div className={cardClass}>
                          <div className="mb-6">
                            <h2 className="text-lg font-bold text-[#172033] dark:text-white">
                              Change Password
                            </h2>
                            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                              Use a strong password to protect your account.
                            </p>
                          </div>

                          <form onSubmit={handlePasswordChange} className="space-y-5">
                            <PasswordField
                              label="Current Password"
                              value={passwords.currentPassword}
                              onChange={(event) =>
                                setPasswords((previous) => ({
                                  ...previous,
                                  currentPassword: event.target.value,
                                }))
                              }
                              placeholder="Enter current password"
                              autoComplete="current-password"
                            />

                            <PasswordField
                              label="New Password"
                              value={passwords.newPassword}
                              onChange={(event) =>
                                setPasswords((previous) => ({
                                  ...previous,
                                  newPassword: event.target.value,
                                }))
                              }
                              placeholder="Enter new password"
                              autoComplete="new-password"
                              minLength={8}
                            />

                            <PasswordField
                              label="Confirm New Password"
                              value={passwords.confirmPassword}
                              onChange={(event) =>
                                setPasswords((previous) => ({
                                  ...previous,
                                  confirmPassword: event.target.value,
                                }))
                              }
                              placeholder="Confirm new password"
                              autoComplete="new-password"
                            />

                            <div className="flex justify-end border-t border-[#E5E7EB] pt-5 dark:border-[#3B3441]">
                              <button
                                type="submit"
                                className={buttonClass}
                                disabled={changingPassword}
                              >
                                {changingPassword ? (
                                  <LoaderCircle size={17} className="animate-spin" />
                                ) : (
                                  <LockKeyhole size={17} />
                                )}
                                {changingPassword ? "Updating..." : "Update Password"}
                              </button>
                            </div>
                          </form>
                        </div>

                        <div className={cardClass}>
                          <div className="mb-5">
                            <h2 className="text-lg font-bold text-[#172033] dark:text-white">
                              Account Security
                            </h2>
                            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                              Current security information from your account.
                            </p>
                          </div>

                          <div>
                            <StatusItem
                              label="Account Status"
                              value={security?.accountActive ? "Active" : "Inactive"}
                              positive={Boolean(security?.accountActive)}
                            />

                            <StatusItem
                              label="Email Verification"
                              value={security?.emailVerified ? "Verified" : "Not Verified"}
                              positive={Boolean(security?.emailVerified)}
                            />

                            <InfoRow icon={Monitor} label="Active Sessions">
                              {security?.activeRefreshSessions ?? "—"}
                            </InfoRow>

                            <InfoRow icon={CalendarDays} label="Account Created">
                              {formatDate(security?.createdAt)}
                            </InfoRow>
                          </div>

                          <button
                            type="button"
                            onClick={loadSettings}
                            className={`${secondaryButtonClass} mt-4`}
                          >
                            <RefreshCw size={16} />
                            Refresh Security Information
                          </button>
                        </div>

                        <div className={`${cardClass} border-red-200 dark:border-red-900/40`}>
                          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                            <div>
                              <h2 className="text-lg font-bold text-[#172033] dark:text-white">
                                Sign Out
                              </h2>
                              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                                Sign out of your trainer account.
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={handleLogout}
                              disabled={loggingOut}
                              className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 px-5 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-900/10"
                            >
                              {loggingOut ? (
                                <LoaderCircle size={17} className="animate-spin" />
                              ) : (
                                <LogOut size={17} />
                              )}
                              {loggingOut ? "Signing Out..." : "Logout"}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </section>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default TrainerSettings;