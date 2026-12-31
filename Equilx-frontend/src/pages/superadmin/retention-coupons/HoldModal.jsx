import { useRef, useState } from "react";
import { ShieldCheck } from "lucide-react";
import api from "../../../services/super-admin/retentionCouponService.js";
import { inputClass } from "./styles.js";
import { HOLD_SCOPES } from "./constants.js";
import { humanize, toISO, getError, validateUuid, validateReason } from "./utils.js";
import { Modal, FormField, FormFooter, FormError } from "./SharedUI.jsx";

// ==================================================
// CREATE LEGAL HOLD MODAL
// ==================================================

export function HoldModal({
  onClose,
  onSaved,
}) {
  const [form, setForm] = useState({
    scope: "USER",

    targetId: "",

    dataCategory: "",

    reasonCode: "",

    expiresAt: "",
  });

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const lock = useRef(false);

  const requiresTarget = [
    "USER",
    "INSTITUTE",
    "RECORD",
  ].includes(form.scope);

  const requiresCategory = [
    "DATA_CATEGORY",
    "RECORD",
  ].includes(form.scope);

  function change(key, value) {
    setForm((previous) => ({
      ...previous,

      [key]: value,
    }));
  }

  async function submit(event) {
    event.preventDefault();

    if (lock.current) return;

    setError("");

    try {
      if (
        requiresTarget &&
        !validateUuid(form.targetId.trim())
      ) {
        throw new Error(
          "Enter a valid target UUID."
        );
      }

      if (
        requiresCategory &&
        form.dataCategory.trim().length < 2
      ) {
        throw new Error(
          "Data category is required."
        );
      }

      const expiresAt =
        toISO(form.expiresAt);

      if (
        expiresAt &&
        new Date(expiresAt).getTime() <=
          Date.now()
      ) {
        throw new Error(
          "Hold expiry must be in the future."
        );
      }

      const payload = {
        scope: form.scope,

        targetId:
          requiresTarget
            ? form.targetId.trim()
            : null,

        dataCategory:
          requiresCategory
            ? form.dataCategory.trim()
            : null,

        reasonCode:
          validateReason(form.reasonCode),

        expiresAt,
      };

      lock.current = true;

      setSaving(true);

      const result =
        await api.createRetentionHold(payload);

      onSaved(
        result,
        "Retention hold created successfully."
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
      title="Create Legal Hold"
      description="Place an authorized retention hold on a specific target."
      onClose={onClose}
      busy={saving}
    >
      <form
        onSubmit={submit}
        className="space-y-5"
      >
        <div className="flex items-start gap-3 rounded-xl bg-blue-50 p-4 text-xs leading-5 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300">
          <ShieldCheck
            size={21}
            className="shrink-0"
          />

          Create a hold only when there is
          a valid legal, compliance or
          operational reason to preserve data.
        </div>

        <FormField label="Hold Scope *">
          <select
            value={form.scope}
            disabled={saving}
            onChange={(event) =>
              setForm((previous) => ({
                ...previous,

                scope: event.target.value,

                targetId: "",

                dataCategory: "",
              }))
            }
            className={inputClass}
          >
            {HOLD_SCOPES.map((scope) => (
              <option
                key={scope}
                value={scope}
              >
                {humanize(scope)}
              </option>
            ))}
          </select>
        </FormField>

        {requiresTarget && (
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
              placeholder="Enter the actual target ID"
              className={inputClass}
            />
          </FormField>
        )}

        {requiresCategory && (
          <FormField
            label="Data Category *"
            description="Use the category recognized by the retention worker."
          >
            <input
              required
              minLength={2}
              maxLength={100}
              disabled={saving}
              value={form.dataCategory}
              onChange={(event) =>
                change(
                  "dataCategory",
                  event.target.value
                )
              }
              placeholder="Enter data category"
              className={inputClass}
            />
          </FormField>
        )}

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
            placeholder="Enter an authorized reason"
            className={inputClass}
          />
        </FormField>

        <FormField
          label="Expiry Date & Time"
          description="Leave empty for a hold without a fixed expiry."
        >
          <input
            type="datetime-local"
            disabled={saving}
            value={form.expiresAt}
            onChange={(event) =>
              change(
                "expiresAt",
                event.target.value
              )
            }
            className={inputClass}
          />
        </FormField>

        <FormError message={error} />

        <FormFooter
          saving={saving}
          onClose={onClose}
          label="Create Legal Hold"
        />
      </form>
    </Modal>
  );
}
