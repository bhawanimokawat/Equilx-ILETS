import React, { useEffect, useState } from "react";
import cmsService from "../../../../../../services/super-admin/cmsService";
import { EMPTY_MODULE } from "./constants.js";
import { unwrap, getError, getModules } from "./utils.js";

export function useTestBuilder(selectedVersion, workflowMode, onPublished) {
    const [version, setVersion] = useState(null);
    const [modules, setModules] = useState([]);
    const [openModule, setOpenModule] = useState(null);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [modalError, setModalError] = useState("");
    const [showModal, setShowModal] = useState(false);
    const [showPreview,setShowPreview]=useState(false);
    const closePreview=React.useCallback(()=>setShowPreview(false),[]);
    const [form, setForm] = useState(EMPTY_MODULE);
    const [validating, setValidating] = useState(false);
    const [publishing, setPublishing] = useState(false);
    const [validationResult, setValidationResult] = useState(null);
    const [validationError, setValidationError] = useState("");

    const versionId = selectedVersion?.id || selectedVersion?.versionId;

    const loadVersion = async () => {
        if (!versionId) {
            setVersion(null);
            setModules([]);
            return;
        }

        try {
            setLoading(true);
            setError("");

            const [versionResponse, modulesResponse] = await Promise.all([
                cmsService.getTestVersionById(versionId),
                cmsService.getModulesByVersion(versionId),
            ]);

         const versionData = unwrap(versionResponse);
const moduleData = getModules(modulesResponse);

const resolvedVersion =
    versionData?.version &&
    typeof versionData.version === "object" &&
    !Array.isArray(versionData.version)
        ? versionData.version
        : versionData;

if (
    !resolvedVersion ||
    typeof resolvedVersion !== "object" ||
    resolvedVersion.id !== versionId ||
    !resolvedVersion.status
) {
    throw new Error("Invalid test version response.");
}

setVersion(resolvedVersion);
setModules(Array.isArray(moduleData) ? moduleData : []);
        } catch (err) {
            setError(getError(err));
            setModules([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        setOpenModule(null);
        loadVersion();
    }, [versionId]);

    const openCreateModal = () => {
        setModalError("");

        setForm({
            ...EMPTY_MODULE,
            position: modules.length + 1,
        });

        setShowModal(true);
    };

    const handleCreateModule = async (event) => {
        event.preventDefault();

        if (!versionId) return;

        const position = Number(form.position);
        const durationMinutes = Number(form.durationMinutes);

        if (
            !Number.isInteger(position) ||
            position < 1 ||
            !Number.isInteger(durationMinutes) ||
            durationMinutes < 1
        ) {
            setModalError("Position and duration must be positive whole numbers.");
            return;
        }

        try {
            setSaving(true);
            setModalError("");

            const payload = {
                testVersionId: versionId,
                section: form.section,
                position,
                durationSeconds: durationMinutes * 60,
            };

            if (form.instructions.trim()) {
                payload.instructions = {
                    text: form.instructions.trim(),
                };
            }

            await cmsService.createTestModule(payload);

            setShowModal(false);
            setForm(EMPTY_MODULE);

            await loadVersion();
        } catch (err) {
            setModalError(getError(err));
        } finally {
            setSaving(false);
        }
    };

    const handleValidateTest = async () => {
        if (!versionId) return;

        try {
            setValidating(true);
            setValidationError("");
            setValidationResult(null);

            const response = await cmsService.validateTestVersion(versionId);
            const result = unwrap(response);

            setValidationResult(result);

            if (!result?.valid) {
                setValidationError(
                    "Validation failed. Please fix the errors before publishing."
                );
            }
        } catch (err) {
            setValidationError(getError(err));
        } finally {
            setValidating(false);
        }
    };

   const handlePublishTest = async () => {
    if (
        !versionId ||
        !validationResult?.valid ||
        publishing ||
        version?.status === "PUBLISHED"
    ) {
        return;
    }

    const confirmed = window.confirm(
        "Are you sure you want to publish this IELTS test version? Published content should be treated as read-only."
    );

    if (!confirmed) return;

    try {
        setPublishing(true);
        setError("");

        const response =
            await cmsService.publishTestVersion(versionId);

        const publishedVersion = response?.data;

        if (
            response?.success !== true ||
            publishedVersion?.id !== versionId ||
            publishedVersion?.status !== "PUBLISHED"
        ) {
            throw new Error(
                "Publication could not be confirmed by the server."
            );
        }

        setVersion((previous) => ({
            ...previous,
            ...publishedVersion,
        }));

        setValidationResult(null);
        setValidationError("");

        await loadVersion();
        onPublished?.(publishedVersion);
    } catch (err) {
        setError(getError(err));
    } finally {
        setPublishing(false);
    }
};
  return {
    version,
    modules,
    openModule,
    setOpenModule,
    loading,
    saving,
    error,
    modalError,
    showModal,
    setShowModal,
    showPreview,
    setShowPreview,
    closePreview,
    form,
    setForm,
    validating,
    publishing,
    validationResult,
    setValidationResult,
    validationError,
    setValidationError,
    versionId,
    loadVersion,
    openCreateModal,
    handleCreateModule,
    handleValidateTest,
    handlePublishTest
  };
}
