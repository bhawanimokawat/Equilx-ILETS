import { useCallback, useEffect, useRef, useState } from "react";
import instituteProfileService from "../../../services/insitute/instituteProfileService.js";
import { initialInstituteSettings, initialAdminSettings } from "./constants.js";
import { extractInstitute, extractAdmin, getErrorMessage } from "./utils.js";

export function useInstituteSettings() {
  const [settings, setSettings] = useState(initialInstituteSettings);
  const [adminSettings, setAdminSettings] = useState(initialAdminSettings);

  const [loading, setLoading] = useState(true);
  const [savingInstitute, setSavingInstitute] = useState(false);
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [deletingLogo, setDeletingLogo] = useState(false);

  const [logoPreview, setLogoPreview] = useState("");
  const [logoExists, setLogoExists] = useState(false);

  const [savedMessage, setSavedMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [logoError, setLogoError] = useState("");

  const logoInputRef = useRef(null);
  const logoObjectUrlRef = useRef(null);

  const isBusy =
    savingInstitute ||
    savingAdmin ||
    uploadingLogo ||
    deletingLogo;

  // --------------------------------------------------
  // LOGO PREVIEW MANAGEMENT
  // --------------------------------------------------

  const clearLogoPreview = useCallback(() => {
    if (logoObjectUrlRef.current) {
      URL.revokeObjectURL(logoObjectUrlRef.current);
      logoObjectUrlRef.current = null;
    }

    setLogoPreview("");
  }, []);

  const setBlobPreview = useCallback(
    (blob) => {
      clearLogoPreview();

      const objectUrl = URL.createObjectURL(blob);

      logoObjectUrlRef.current = objectUrl;
      setLogoPreview(objectUrl);
    },
    [clearLogoPreview]
  );

  // --------------------------------------------------
  // FETCH INSTITUTE + ADMIN PROFILE
  // --------------------------------------------------

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");
    setLogoError("");
    setSavedMessage("");

    try {
      const [instituteResponse, adminResponse] = await Promise.all([
        instituteProfileService.getInstituteProfile(),
        instituteProfileService.getAdminProfile(),
      ]);

      const institute = extractInstitute(instituteResponse);
      const admin = extractAdmin(adminResponse);
      const adminProfile = admin?.profile || {};

      if (!institute?.id) {
        throw new Error("Unable to load institute profile.");
      }

      if (!admin?.id) {
        throw new Error("Unable to load your admin profile.");
      }

      setSettings({
        name: institute.name || "",
        code: institute.code || "",
        website: institute.website || "",
        address: institute.address || "",
        description: institute.description || "",
      });

      setAdminSettings({
        name: adminProfile.name || "",
        email: admin.email || "",
        phone: adminProfile.phone || "",
        id: admin.id || "",
        platformRole: admin.platformRole || "",
        emailVerified: Boolean(
          admin.emailVerified ?? admin.emailVerifiedAt
        ),
        createdAt: admin.createdAt || "",
      });

      // Load protected institute logo.
      const hasLogo = Boolean(institute.logoUrl);

      setLogoExists(hasLogo);

      if (hasLogo) {
        try {
          const logoBlob =
            await instituteProfileService.getInstituteLogo();

          setBlobPreview(logoBlob);
        } catch (logoFetchError) {
          clearLogoPreview();

          setLogoError(
            getErrorMessage(
              logoFetchError,
              "Unable to load institute logo."
            )
          );
        }
      } else {
        clearLogoPreview();
      }
    } catch (error) {
      setErrorMessage(
        getErrorMessage(
          error,
          "Unable to load settings. Please try again."
        )
      );
    } finally {
      setLoading(false);
    }
  }, [setBlobPreview, clearLogoPreview]);

  useEffect(() => {
    loadProfile();

    return () => {
      if (logoObjectUrlRef.current) {
        URL.revokeObjectURL(logoObjectUrlRef.current);
        logoObjectUrlRef.current = null;
      }
    };
  }, [loadProfile]);

  // --------------------------------------------------
  // UPDATE FORM FIELDS
  // --------------------------------------------------

  const updateInstituteField = (key, value) => {
    setSettings((previous) => ({
      ...previous,
      [key]: value,
    }));

    setSavedMessage("");
    setErrorMessage("");
  };

  const updateAdminField = (key, value) => {
    setAdminSettings((previous) => ({
      ...previous,
      [key]: value,
    }));

    setSavedMessage("");
    setErrorMessage("");
  };

  // --------------------------------------------------
  // SAVE INSTITUTE PROFILE
  // --------------------------------------------------

  const saveInstituteSettings = async (event) => {
    event?.preventDefault();

    if (savingInstitute || loading || isBusy) return;

    if (settings.name.trim().length < 2) {
      setErrorMessage("Institute name must contain at least 2 characters.");
      return;
    }

    if (settings.code.trim().length < 2) {
      setErrorMessage("Institute code must contain at least 2 characters.");
      return;
    }

    setSavingInstitute(true);
    setSavedMessage("");
    setErrorMessage("");

    try {
      const payload = {
        name: settings.name.trim(),
        code: settings.code.trim().toUpperCase(),
        website: settings.website.trim() || null,
        address: settings.address.trim() || null,
        description: settings.description.trim() || null,
      };

      const response =
        await instituteProfileService.updateInstituteProfile(payload);

      const updatedInstitute = extractInstitute(response);

      if (updatedInstitute?.id) {
        setSettings({
          name: updatedInstitute.name || "",
          code: updatedInstitute.code || "",
          website: updatedInstitute.website || "",
          address: updatedInstitute.address || "",
          description: updatedInstitute.description || "",
        });
      }

      setSavedMessage("Institute details updated successfully.");
    } catch (error) {
      setErrorMessage(
        getErrorMessage(
          error,
          "Unable to save institute details. Please try again."
        )
      );
    } finally {
      setSavingInstitute(false);
    }
  };

  // --------------------------------------------------
  // SAVE ADMIN PERSONAL PROFILE
  // --------------------------------------------------

  const saveAdminSettings = async (event) => {
    event?.preventDefault();

    if (savingAdmin || loading || isBusy) return;

    if (adminSettings.name.trim().length < 2) {
      setErrorMessage("Admin name must contain at least 2 characters.");
      return;
    }

    setSavingAdmin(true);
    setSavedMessage("");
    setErrorMessage("");

    try {
      const payload = {
        name: adminSettings.name.trim(),
        phone: adminSettings.phone.trim() || null,
      };

      const response =
        await instituteProfileService.updateAdminProfile(payload);

      const updatedAdmin = extractAdmin(response);
      const updatedProfile = updatedAdmin?.profile || {};

      if (updatedAdmin?.id) {
        setAdminSettings((previous) => ({
          ...previous,
          name: updatedProfile.name || "",
          phone: updatedProfile.phone || "",
          email: updatedAdmin.email || previous.email,
          id: updatedAdmin.id || previous.id,
          platformRole:
            updatedAdmin.platformRole || previous.platformRole,
          emailVerified: Boolean(
            updatedAdmin.emailVerified ?? updatedAdmin.emailVerifiedAt
          ),
          createdAt: updatedAdmin.createdAt || previous.createdAt,
        }));
      }

      setSavedMessage("Admin personal information updated successfully.");
    } catch (error) {
      setErrorMessage(
        getErrorMessage(
          error,
          "Unable to save admin information. Please try again."
        )
      );
    } finally {
      setSavingAdmin(false);
    }
  };

  // --------------------------------------------------
  // UPLOAD / REPLACE INSTITUTE LOGO
  // --------------------------------------------------

  const handleLogoChange = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setLogoError("");
    setSavedMessage("");
    setErrorMessage("");

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setLogoError("Only JPG, PNG and WEBP images are supported.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setLogoError("Logo cannot exceed 5 MB.");
      event.target.value = "";
      return;
    }

    setUploadingLogo(true);

    try {
      await instituteProfileService.uploadInstituteLogo(file);

      const logoBlob =
        await instituteProfileService.getInstituteLogo();

      setBlobPreview(logoBlob);
      setLogoExists(true);

      setLogoError("");
      setSavedMessage("Institute logo uploaded successfully.");
    } catch (error) {
      setLogoError(
        getErrorMessage(
          error,
          "Unable to upload institute logo. Please try again."
        )
      );

      try {
        const logoBlob =
          await instituteProfileService.getInstituteLogo();

        setBlobPreview(logoBlob);
        setLogoExists(true);
      } catch {
        // No previous logo available.
      }
    } finally {
      setUploadingLogo(false);

      if (logoInputRef.current) {
        logoInputRef.current.value = "";
      }
    }
  };

  // --------------------------------------------------
  // DELETE INSTITUTE LOGO
  // --------------------------------------------------

  const removeLogo = async () => {
    if (!logoExists || deletingLogo || isBusy) return;

    const confirmed = window.confirm(
      "Are you sure you want to remove the institute logo?"
    );

    if (!confirmed) return;

    setDeletingLogo(true);
    setLogoError("");
    setSavedMessage("");

    try {
      await instituteProfileService.deleteInstituteLogo();

      clearLogoPreview();
      setLogoExists(false);

      setSavedMessage("Institute logo removed successfully.");
    } catch (error) {
      setLogoError(
        getErrorMessage(
          error,
          "Unable to remove institute logo. Please try again."
        )
      );
    } finally {
      setDeletingLogo(false);
    }
  };

  // --------------------------------------------------
  // RESET FORM FROM BACKEND
  // --------------------------------------------------

  const resetSettings = () => {
    if (logoInputRef.current) {
      logoInputRef.current.value = "";
    }

    loadProfile();
  };

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return {
    settings,
    adminSettings,
    loading,
    savingInstitute,
    savingAdmin,
    uploadingLogo,
    deletingLogo,
    logoPreview,
    logoExists,
    savedMessage,
    setSavedMessage,
    errorMessage,
    setErrorMessage,
    logoError,
    logoInputRef,
    isBusy,
    updateInstituteField,
    updateAdminField,
    saveInstituteSettings,
    saveAdminSettings,
    handleLogoChange,
    removeLogo,
    resetSettings
  };
}
