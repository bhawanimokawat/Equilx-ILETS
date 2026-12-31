import { useCallback, useEffect, useState } from "react";
import { UserRound, ShieldCheck, Eye, EyeOff, Mail, Phone, Save, LogOut, AlertTriangle, LoaderCircle, LockKeyhole, Activity, BadgeCheck, Clock3 } from "lucide-react";
import settingsService from "../../../services/student/settingsService";
import { inputClass, labelClass, mutedText } from "./styles.js";
import { SectionHeading, InfoCard, StatusBadge } from "./SharedUI.jsx";

export function useStudentSettings() {
  const [activeSection, setActiveSection] = useState("profile");

  const [profile, setProfile] = useState({
    fullName: "",
    email: "",
    phone: "",
  });

  const [security, setSecurity] = useState(null);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [notice, setNotice] = useState("");
  const [noticeType, setNoticeType] = useState("success");
  const [passwordError, setPasswordError] = useState("");

  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // ====================================================
  // NOTIFICATIONS
  // ====================================================

  const showNotice = (message, type = "success") => {
    setNotice(message);
    setNoticeType(type);
  };

  const dismissNotice = () => {
    setNotice("");
  };

  // ====================================================
  // LOAD ACCOUNT SETTINGS
  // ====================================================

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setNotice("");

    try {
      const [profileResult, securityResult] = await Promise.allSettled([
        settingsService.getProfile(),
        settingsService.getSecurity(),
      ]);

      if (profileResult.status === "fulfilled") {
        const user = profileResult.value?.data?.user;
        const profileData = user?.profile || {};

        if (user) {
          setProfile({
            fullName: profileData.name || "",
            email: user.email || "",
            phone: profileData.phone || "",
          });
        }
      } else {
        throw profileResult.reason;
      }

      if (securityResult.status === "fulfilled") {
        setSecurity(
          securityResult.value?.data?.security || null
        );
      } else {
        setSecurity(null);
      }
    } catch (error) {
      showNotice(
        error?.message || "Unable to load your account settings.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  // ====================================================
  // PROFILE
  // ====================================================

  const updateProfile = (field, value) => {
    setProfile((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const saveProfile = async () => {
    setNotice("");

    const name = profile.fullName.trim();
    const phone = profile.phone.trim();

    if (!name) {
      showNotice("Please enter your full name.", "error");
      return;
    }

    if (name.length < 2) {
      showNotice(
        "Name must contain at least 2 characters.",
        "error"
      );
      return;
    }

    if (phone && !/^[+\d\s().-]{7,20}$/.test(phone)) {
      showNotice("Please enter a valid phone number.", "error");
      return;
    }

    setSavingProfile(true);

    try {
      const response = await settingsService.updateProfile({
        name,
        phone: phone || null,
      });

      const updatedUser = response?.data?.user;

      if (updatedUser) {
        setProfile({
          fullName:
            updatedUser.profile?.name || name,
          email: updatedUser.email || profile.email,
          phone: updatedUser.profile?.phone || "",
        });
      }

      showNotice("Your profile has been updated successfully.");
    } catch (error) {
      showNotice(
        error?.message || "Unable to update your profile.",
        "error"
      );
    } finally {
      setSavingProfile(false);
    }
  };

  // ====================================================
  // PASSWORD
  // ====================================================

  const updatePasswordField = (field, value) => {
    setPasswordForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setPasswordError("");
  };

  const togglePasswordVisibility = (key) => {
    setShowPasswords((previous) => ({
      ...previous,
      [key]: !previous[key],
    }));
  };

  const renderPasswordField = (label, field, visibilityKey) => {
    const visible = showPasswords[visibilityKey];

    const autoComplete =
      field === "currentPassword"
        ? "current-password"
        : "new-password";

    return (
      <div className="min-w-0">
        <label htmlFor={field} className={labelClass}>
          {label}
        </label>

        <div className="relative">
          <input
            id={field}
            type={visible ? "text" : "password"}
            autoComplete={autoComplete}
            value={passwordForm[field]}
            onChange={(event) =>
              updatePasswordField(field, event.target.value)
            }
            placeholder={`Enter ${label.toLowerCase()}`}
            className={`${inputClass} pr-12`}
          />

          <button
            type="button"
            onClick={() =>
              togglePasswordVisibility(visibilityKey)
            }
            aria-label={
              visible ? `Hide ${label}` : `Show ${label}`
            }
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#9AA8C2] transition hover:bg-[#FFF0F3] hover:text-[#FF2454] dark:hover:bg-[#402630]"
          >
            {visible ? (
              <EyeOff size={17} />
            ) : (
              <Eye size={17} />
            )}
          </button>
        </div>
      </div>
    );
  };

  const savePassword = async () => {
    setPasswordError("");
    setNotice("");

    const {
      currentPassword,
      newPassword,
      confirmPassword,
    } = passwordForm;

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("Please fill in all password fields.");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError(
        "New password must contain at least 8 characters."
      );
      return;
    }

    if (newPassword.length > 128) {
      setPasswordError(
        "New password must not exceed 128 characters."
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError(
        "New password and confirmation do not match."
      );
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordError(
        "New password must be different from your current password."
      );
      return;
    }

    setSavingPassword(true);

    try {
      await settingsService.changePassword(
        currentPassword,
        newPassword
      );

      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });

      window.location.assign("/login");
    } catch (error) {
      setPasswordError(
        error?.message || "Unable to change your password."
      );

      setSavingPassword(false);
    }
  };

  // ====================================================
  // LOGOUT
  // ====================================================

  const handleLogout = async () => {
    setLoggingOut(true);

    try {
      await settingsService.logout();
      window.location.assign("/login");
    } catch (error) {
      setLoggingOut(false);
      setShowLogoutModal(false);

      showNotice(
        error?.message || "Unable to sign out. Please try again.",
        "error"
      );
    }
  };

  // ====================================================
  // SECTION NAVIGATION
  // ====================================================

  const sections = [
    {
      id: "profile",
      label: "Profile information",
      shortLabel: "Profile",
      description: "Personal account details",
      icon: UserRound,
    },
    {
      id: "security",
      label: "Security & access",
      shortLabel: "Security",
      description: "Password and account security",
      icon: ShieldCheck,
    },
  ];

  const changeSection = (section) => {
    setActiveSection(section);
    setNotice("");
    setPasswordError("");
  };

  // ====================================================
  // PROFILE SECTION
  // ====================================================

  const renderProfile = () => (
    <section>
      <SectionHeading
        icon={UserRound}
        title="Profile information"
        description="Manage the personal information associated with your Equilx account."
      />

      <div className="mb-7 flex flex-col gap-4 rounded-2xl border border-[#E7ECF6] bg-[#FAFBFE] p-4 dark:border-[#49333D] dark:bg-[#30232B] sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FFF0F3] text-[#FF2454] dark:bg-[#402630]">
            <UserRound size={22} />
          </div>

          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-[#10265F] dark:text-[#FFF8FA]">
              {profile.fullName || "Your account"}
            </p>

            <p className="mt-1 truncate text-xs text-[#8290AA] dark:text-[#C1B5C0]">
              {profile.email || "Account profile"}
            </p>
          </div>
        </div>

        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#EAF8F1] px-3 py-1.5 text-[10px] font-bold text-[#16845D] dark:bg-[#1F302B] dark:text-[#78D6B3]">
          <BadgeCheck size={13} />
          Account profile
        </span>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor="fullName" className={labelClass}>
            Full name
          </label>

          <div className="relative">
            <UserRound
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9AA8C2]"
            />

            <input
              id="fullName"
              type="text"
              value={profile.fullName}
              onChange={(event) =>
                updateProfile("fullName", event.target.value)
              }
              placeholder="Enter your full name"
              maxLength={100}
              className={`${inputClass} pl-10`}
            />
          </div>
        </div>

        <div className="min-w-0">
          <label htmlFor="email" className={labelClass}>
            Email address
          </label>

          <div className="relative">
            <Mail
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9AA8C2]"
            />

            <input
              id="email"
              type="email"
              value={profile.email}
              readOnly
              className={`${inputClass} cursor-not-allowed bg-[#F8FAFF] pl-10 dark:bg-[#30232B]`}
            />
          </div>

          <p className="mt-2 text-[10px] text-[#9AA8C2]">
            Email is managed through your account authentication.
          </p>
        </div>

        <div className="min-w-0">
          <label htmlFor="phone" className={labelClass}>
            Phone number
          </label>

          <div className="relative">
            <Phone
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9AA8C2]"
            />

            <input
              id="phone"
              type="tel"
              value={profile.phone}
              onChange={(event) =>
                updateProfile("phone", event.target.value)
              }
              placeholder="Enter phone number"
              maxLength={20}
              className={`${inputClass} pl-10`}
            />
          </div>
        </div>
      </div>

      <div className="mt-7 rounded-xl border border-[#E7ECF6] bg-[#F8FAFF] p-4 dark:border-[#49333D] dark:bg-[#30232B]">
        <div className="flex items-start gap-3">
          <ShieldCheck
            size={18}
            className="mt-0.5 shrink-0 text-[#4561B5] dark:text-[#A9B9FF]"
          />

          <div>
            <p className="text-xs font-bold text-[#10265F] dark:text-[#FFF8FA]">
              Your information is protected
            </p>

            <p className={`mt-1 ${mutedText}`}>
              Your name and phone number are saved to your Equilx
              account. Your email address is managed through
              account authentication.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-7 flex flex-col-reverse gap-3 border-t border-[#EEF1F8] pt-5 dark:border-[#49333D] sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[10px] leading-5 text-[#9AA8C2]">
          Changes will be saved to your account.
        </p>

        <button
          type="button"
          onClick={saveProfile}
          disabled={savingProfile || loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF2454] px-5 py-3 text-xs font-extrabold text-white transition hover:bg-[#E81745] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {savingProfile ? (
            <LoaderCircle size={16} className="animate-spin" />
          ) : (
            <Save size={16} />
          )}
          Save profile
        </button>
      </div>
    </section>
  );

  // ====================================================
  // SECURITY SECTION
  // ====================================================

  const renderSecurity = () => (
    <section>
      <SectionHeading
        icon={ShieldCheck}
        title="Security & account access"
        description="Manage your password and review your account security information."
      />

      {/* SECURITY NOTICE */}

      <div className="mb-7 flex items-start gap-3 rounded-xl border border-[#DCEEE7] bg-[#F3FBF7] p-4 dark:border-[#315C4D] dark:bg-[#1F302B]">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#00A879] dark:bg-[#263C34]">
          <ShieldCheck size={19} />
        </div>

        <div>
          <p className="text-xs font-extrabold text-[#176B51] dark:text-[#78D6B3]">
            Keep your account secure
          </p>

          <p className="mt-1 text-[11px] leading-5 text-[#548B79] dark:text-[#A3C9BA]">
            Use a strong, unique password and never share your
            account login details with anyone.
          </p>
        </div>
      </div>

      {/* CHANGE PASSWORD */}

      <div>
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF0F3] text-[#FF2454] dark:bg-[#402630]">
            <LockKeyhole size={19} />
          </div>

          <div>
            <h3 className="text-sm font-extrabold text-[#10265F] dark:text-[#FFF8FA]">
              Change password
            </h3>

            <p className={`mt-1 ${mutedText}`}>
              Choose a strong password with at least 8 characters.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {renderPasswordField(
            "Current password",
            "currentPassword",
            "current"
          )}

          {renderPasswordField(
            "New password",
            "newPassword",
            "new"
          )}

          {renderPasswordField(
            "Confirm new password",
            "confirmPassword",
            "confirm"
          )}
        </div>

        <p className="mt-3 text-[10px] text-[#9AA8C2]">
          Your new password must be different from your current password.
        </p>

        {passwordError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-[#F4D5DD] bg-[#FFF5F7] p-3 text-[#C51F48] dark:border-[#69404C] dark:bg-[#402630]"
          >
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <p className="text-xs leading-5">{passwordError}</p>
          </div>
        )}

        <button
          type="button"
          onClick={savePassword}
          disabled={savingPassword}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF2454] px-5 py-3 text-xs font-extrabold text-white transition hover:bg-[#E81745] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {savingPassword ? (
            <LoaderCircle size={16} className="animate-spin" />
          ) : (
            <LockKeyhole size={16} />
          )}
          Update password
        </button>
      </div>

      {/* ACCOUNT SECURITY DETAILS */}

      <div className="mt-8 border-t border-[#EEF1F8] pt-7 dark:border-[#49333D]">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0F3FA] text-[#4561B5] dark:bg-[#30232B] dark:text-[#A9B9FF]">
            <Activity size={19} />
          </div>

          <div>
            <h3 className="text-sm font-extrabold text-[#10265F] dark:text-[#FFF8FA]">
              Account security
            </h3>

            <p className={`mt-1 ${mutedText}`}>
              Security information retrieved from your account.
            </p>
          </div>
        </div>

        {security ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <InfoCard
              icon={Activity}
              label="Account status"
              value={
                <StatusBadge
                  active={Boolean(security.accountActive)}
                  activeText="Active"
                  inactiveText="Inactive"
                />
              }
            />

            <InfoCard
              icon={BadgeCheck}
              label="Email verification"
              value={
                <StatusBadge
                  active={Boolean(security.emailVerified)}
                  activeText="Verified"
                  inactiveText="Not verified"
                />
              }
            />

            <InfoCard
              icon={Clock3}
              label="Active login sessions"
              value={security.activeRefreshSessions ?? 0}
              description="Currently active refresh sessions"
            />
          </div>
        ) : (
          <div className="rounded-xl border border-[#E7ECF6] bg-[#F8FAFF] p-4 dark:border-[#49333D] dark:bg-[#30232B]">
            <p className={mutedText}>
              Security details are currently unavailable.
            </p>
          </div>
        )}
      </div>

      {/* SIGN OUT */}

      <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-[#E7ECF6] bg-[#FAFBFE] p-4 dark:border-[#49333D] dark:bg-[#30232B] sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF0F3] text-[#FF2454] dark:bg-[#402630]">
            <LogOut size={19} />
          </div>

          <div>
            <h3 className="text-xs font-extrabold text-[#10265F] dark:text-[#FFF8FA]">
              Sign out of your account
            </h3>

            <p className={`mt-1 ${mutedText}`}>
              Sign out from your current Equilx session.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowLogoutModal(true)}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#E7ECF6] bg-white px-4 py-3 text-xs font-bold text-[#506995] transition hover:border-[#FF8199] hover:bg-[#FFF5F7] hover:text-[#FF2454] dark:border-[#49333D] dark:bg-[#211e27] dark:text-[#C1B5C0] dark:hover:bg-[#402630]"
        >
          <LogOut size={15} />
          Sign out
        </button>
      </div>
    </section>
  );

  // ====================================================
  // ACTIVE SECTION
  // ====================================================

  const renderActiveSection = () => {
    switch (activeSection) {
      case "profile":
        return renderProfile();

      case "security":
        return renderSecurity();

      default:
        return renderProfile();
    }
  };

  // ====================================================
  // MAIN UI
  // ====================================================

  return {
    activeSection,
    security,
    loading,
    loggingOut,
    notice,
    noticeType,
    showLogoutModal,
    setShowLogoutModal,
    dismissNotice,
    handleLogout,
    sections,
    changeSection,
    renderActiveSection
  };
}
