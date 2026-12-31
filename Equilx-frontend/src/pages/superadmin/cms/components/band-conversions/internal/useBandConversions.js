import React, { useCallback, useState } from "react";
import cmsService from "../../../../../../services/super-admin/cmsService";
import { EMPTY_FORM, validateConversionTable } from "./conversionTable.js";
import { getArray, getError } from "./utils.js";

export function useBandConversions(initialVersionId) {
  const [testVersionId, setTestVersionId] = useState(initialVersionId);
  const [conversions, setConversions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [selectedConversion, setSelectedConversion] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const loadConversions = useCallback(async () => {
    if (!testVersionId.trim()) {
      setError("Please enter a Test Version ID.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const response = await cmsService.getBandConversionsByVersion(
        testVersionId.trim()
      );

      setConversions(getArray(response));
    } catch (err) {
      setError(getError(err));
      setConversions([]);
    } finally {
      setLoading(false);
    }
  }, [testVersionId]);
  React.useEffect(()=>{if(initialVersionId) loadConversions();},[initialVersionId,loadConversions]);

  const openCreateModal = () => {
    setForm({
      ...EMPTY_FORM,
      testVersionId: testVersionId.trim(),
    });
    setSelectedConversion(null);
    setError("");
    setSuccess("");
    setShowModal(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();

    if (saving) return;

    setError("");
    setSuccess("");

    const versionId = form.testVersionId.trim();

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(versionId)) {
      setError("Please enter a valid Test Version UUID.");
      return;
    }

    const version = Number(form.version);

    if (!Number.isSafeInteger(version) || version < 1) {
      setError("Conversion version must be a positive integer.");
      return;
    }

    let conversionTable;

    try {
      conversionTable = validateConversionTable(
        JSON.parse(form.conversionTable),
        form.section
      );
    } catch (err) {
      setError(err.message);
      return;
    }

    const payload = {
      testVersionId: versionId,
      section: form.section,
      version,
      conversionTable,
    };

    setSaving(true);

    try {
      await cmsService.createBandConversion(payload);

      setShowModal(false);

      if (payload.testVersionId === testVersionId.trim()) {
        await loadConversions();
      }

      setSuccess("Band conversion created successfully.");
    } catch (err) {
      setError(getError(err));
    } finally {
      setSaving(false);
    }
  };


  const handleDelete = async (conversion) => {
    if (!conversion?.id) {
      setError("Conversion ID is missing. Cannot delete this record.");
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to delete this band conversion?"
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await cmsService.deleteBandConversion(conversion.id);

      setConversions((previous) =>
        previous.filter((item) => item.id !== conversion.id)
      );

      setSuccess("Band conversion deleted successfully.");
    } catch (err) {
      setError(getError(err));
    }
  };

  const closeModal = () => {
    if (saving) return;
    setShowModal(false);
  };

  return {
    testVersionId,
    setTestVersionId,
    conversions,
    loading,
    saving,
    error,
    setError,
    success,
    showModal,
    selectedConversion,
    setSelectedConversion,
    form,
    setForm,
    loadConversions,
    openCreateModal,
    handleSave,
    handleDelete,
    closeModal
  };
}
