import { useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import api from "../../../services/super-admin/retentionCouponService.js";
import { mutedClass, inputClass } from "./styles.js";
import { TARGET_TYPES } from "./constants.js";
import { humanize, getError, validateUuid, validateReason } from "./utils.js";
import { Modal, FormField, FormFooter, FormError } from "./SharedUI.jsx";

// ==================================================
// CREATE DELETION REQUEST MODAL
// ==================================================

export function DeletionModal({
  onClose,
  onSaved,
}) {
  const [form, setForm] = useState({
    targetType: "USER",

    targetId: "",

    reasonCode: "",
  });

  const [confirmed, setConfirmed] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const lock = useRef(false);

  function change(key, value) {
    setConfirmed(false);

    setForm((previous) => ({
      ...previous,

      [key]: value,
    }));
  }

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
      if (
        !validateUuid(form.targetId.trim())
      ) {
        throw new Error(
          "Enter a valid target UUID."
        );
      }

      const payload = {
        targetType:
          form.targetType,

        targetId:
          form.targetId.trim(),

        reasonCode:
          validateReason(form.reasonCode),
      };

      lock.current = true;

      setSaving(true);

      const result =
        await api.createDeletionRequest(
          payload
        );

      onSaved(
        result,

        "Deletion request created. Verification is required before approval."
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
      title="Create Deletion Request"
      description="Initiate a controlled data deletion review."
      onClose={onClose}
      busy={saving}
    >
      <form
        onSubmit={submit}
        className="space-y-5"
      >
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-700 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300">
          <AlertTriangle
            size={21}
            className="shrink-0"
          />

          Creating a request does not delete
          any account or institute data.
          Verification, approval and backend
          execution are separate stages.
        </div>

        <FormField label="Target Type *">
          <select
            disabled={saving}
            value={form.targetType}
            onChange={(event) =>
              change(
                "targetType",
                event.target.value
              )
            }
            className={inputClass}
          >
            {TARGET_TYPES.map((type) => (
              <option
                key={type}
                value={type}
              >
                {humanize(type)}
              </option>
            ))}
          </select>
        </FormField>

        <FormField label="Target UUID *">
          <input
            required
            disabled={saving}
            value={form.targetId}
            onChange={(event) =>
              change(
                "targetId",
                event.target.value
              )
            }
            placeholder="Actual user or institute ID"
            className={inputClass}
          />
        </FormField>

        <FormField label="Reason Code / Reference *">
          <textarea
            required
            minLength={3}
            maxLength={200}
            rows={3}
            disabled={saving}
            value={form.reasonCode}
            onChange={(event) =>
              change(
                "reasonCode",
                event.target.value
              )
            }
            className={inputClass}
          />
        </FormField>

        <label className={`flex items-start gap-3 text-xs leading-5 ${mutedClass}`}>
          <input
            type="checkbox"
            disabled={saving}
            checked={confirmed}
            onChange={(event) =>
              setConfirmed(event.target.checked)
            }
            className="mt-0.5 h-4 w-4 shrink-0 accent-[#FF2454]"
          />

          I confirm that this request concerns
          the correct target and has a valid
          authorized reason.
        </label>

        <FormError message={error} />

        <FormFooter
          saving={saving}
          onClose={onClose}
          disabled={!confirmed}
          label="Create Request"
        />
      </form>
    </Modal>
  );
}
