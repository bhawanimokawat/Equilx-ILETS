import { useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import api from "../../../services/super-admin/retentionCouponService.js";
import { headingClass, mutedClass, inputClass } from "./styles.js";
import { toISO, getError, validateReason } from "./utils.js";
import { StatusBadge, Modal, FormField, FormFooter, FormError } from "./SharedUI.jsx";

// ==================================================
// MANAGEMENT ACTION CONFIGURATION
// ==================================================

export const ACTION_CONFIG = {
  couponStatus: {
    title: "Update Coupon Status",
    label: "Confirm Status Change",
  },

  releaseHold: {
    title: "Release Legal Hold",
    label: "Release Hold",
  },

  verify: {
    title: "Verify Deletion Request",
    label: "Confirm Verification",
  },

  approve: {
    title: "Approve Deletion Request",
    label: "Approve Request",
  },

  reject: {
    title: "Reject Deletion Request",
    label: "Reject Request",
  },

  cancel: {
    title: "Cancel Deletion Request",
    label: "Cancel Request",
  },
};

// ==================================================
// CONFIRM MANAGEMENT ACTION
// ==================================================

export function ActionModal({
  action,
  onClose,
  onSaved,
}) {
  const { type, row } = action;

  const configuration =
    ACTION_CONFIG[type];

  const [reason, setReason] =
    useState("");

  const [reference, setReference] =
    useState("");

  const [scheduledFor, setScheduledFor] =
    useState("");

  const [confirmed, setConfirmed] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const lock = useRef(false);

  const descriptions = {
    couponStatus:
      `Change ${row.code} to ${
        row.isActive
          ? "inactive"
          : "enabled"
      }. Existing redemption records are preserved.`,

    releaseHold:
      "Release only when the requirement to preserve this data has ended.",

    verify:
      "Confirm that identity and authority have actually been verified outside this form.",

    approve:
      "Approve the reviewed request and set a future schedule. Approval does not mean deletion has been completed.",

    reject:
      "Reject this deletion request with a recorded reason.",

    cancel:
      "Cancel this request before processing begins.",
  };

  async function submit(event) {
    event.preventDefault();

    if (
      !confirmed ||
      lock.current
    ) {
      return;
    }

    setError("");

    try {
      lock.current = true;

      setSaving(true);

      let result;

      if (type === "couponStatus") {
        result =
          await api.updateCouponStatus(
            row.id,
            !row.isActive
          );
      }

      if (type === "releaseHold") {
        result =
          await api.releaseRetentionHold(
            row.id,
            validateReason(reason)
          );
      }

      if (type === "verify") {
        const value =
          reference.trim();

        if (
          value.length < 5 ||
          value.length > 200
        ) {
          throw new Error(
            "Verification reference must contain 5–200 characters."
          );
        }

        result =
          await api.verifyDeletionRequest(
            row.id,
            value,
            true
          );
      }

      if (type === "approve") {
        const schedule =
          toISO(scheduledFor);

        if (
          !schedule ||
          new Date(schedule).getTime() <=
            Date.now()
        ) {
          throw new Error(
            "Select a future deletion schedule."
          );
        }

        result =
          await api.approveDeletionRequest(
            row.id,
            {
              reasonCode:
                validateReason(reason),

              scheduledFor: schedule,
            }
          );
      }

      if (type === "reject") {
        result =
          await api.rejectDeletionRequest(
            row.id,
            validateReason(reason)
          );
      }

      if (type === "cancel") {
        result =
          await api.cancelDeletionRequest(
            row.id,
            validateReason(reason)
          );
      }

      onSaved(
        result,

        type === "approve"
          ? "Request approved. Actual deletion execution is a separate process."
          : "Action completed successfully."
      );
    } catch (err) {
      setError(getError(err));
    } finally {
      lock.current = false;

      setSaving(false);
    }
  }

  return (
    <Modal
      title={configuration.title}
      onClose={onClose}
      busy={saving}
    >
      <form
        onSubmit={submit}
        className="space-y-5"
      >
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-6 text-amber-700 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300">
          <AlertTriangle
            size={20}
            className="shrink-0"
          />

          {descriptions[type]}
        </div>

        <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#292530]">
          <p className={`text-xs ${mutedClass}`}>
            Record ID
          </p>

          <p className={`mt-2 break-all text-xs ${headingClass}`}>
            {row.id}
          </p>

          {row.status && (
            <div className="mt-3">
              <StatusBadge status={row.status} />
            </div>
          )}
        </div>

        {type === "verify" ? (
          <FormField label="Verification Reference *">
            <input
              required
              minLength={5}
              maxLength={200}
              disabled={saving}
              value={reference}
              onChange={(event) =>
                setReference(event.target.value)
              }
              placeholder="Actual verification reference"
              className={inputClass}
            />
          </FormField>
        ) : type !== "couponStatus" ? (
          <FormField label="Reason Code / Reference *">
            <textarea
              required
              rows={3}
              minLength={3}
              maxLength={200}
              disabled={saving}
              value={reason}
              onChange={(event) =>
                setReason(event.target.value)
              }
              className={inputClass}
            />
          </FormField>
        ) : null}

        {type === "approve" && (
          <FormField label="Schedule Date & Time *">
            <input
              required
              type="datetime-local"
              disabled={saving}
              value={scheduledFor}
              onChange={(event) =>
                setScheduledFor(event.target.value)
              }
              className={inputClass}
            />
          </FormField>
        )}

        <label className={`flex items-start gap-3 text-xs leading-5 ${mutedClass}`}>
          <input
            type="checkbox"
            checked={confirmed}
            disabled={saving}
            onChange={(event) =>
              setConfirmed(event.target.checked)
            }
            className="mt-0.5 h-4 w-4 shrink-0 accent-[#FF2454]"
          />

          {type === "verify"
            ? "I confirm the identity and authority verification has been completed."
            : "I have reviewed the record and authorize this action."}
        </label>

        <FormError message={error} />

        <FormFooter
          saving={saving}
          disabled={!confirmed}
          label={configuration.label}
          onClose={onClose}
        />
      </form>
    </Modal>
  );
}
