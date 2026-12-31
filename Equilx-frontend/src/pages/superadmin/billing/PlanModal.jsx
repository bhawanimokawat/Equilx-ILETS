import { AlertCircle, Loader2 } from "lucide-react";
import { PLAN_CODES } from "./constants.js";
import { mutedClass, inputClass, buttonClass, primaryButton } from "./styles.js";
import { Modal, FormField } from "./SharedUI.jsx";

// ==================================================
// PLAN CREATE / EDIT MODAL
// ==================================================

export function PlanModal({
  form,
  setForm,
  editing,
  saving,
  onClose,
  onSubmit,
}) {
  const change = (key, value) => {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));
  };

  return (
    <Modal
      title={
        editing
          ? "Edit Subscription Plan"
          : "Create Subscription Plan"
      }
      busy={saving}
      onClose={onClose}
      wide
    >
      <form
        onSubmit={onSubmit}
        className="space-y-5"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Plan Code *">
            <select
              required
              disabled={editing || saving}
              value={form.code}
              onChange={(event) =>
                change("code", event.target.value)
              }
              className={inputClass}
            >
              {PLAN_CODES.map((code) => (
                <option
                  key={code}
                  value={code}
                >
                  {code}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Plan Name *">
            <input
              required
              maxLength={120}
              disabled={saving}
              value={form.name}
              onChange={(event) =>
                change("name", event.target.value)
              }
              placeholder="e.g. Student Pro"
              className={inputClass}
            />
          </FormField>

          <FormField label="Audience *">
            <select
              disabled={editing || saving}
              value={form.ownerType}
              onChange={(event) =>
                change(
                  "ownerType",
                  event.target.value
                )
              }
              className={inputClass}
            >
              <option value="INDIVIDUAL">
                Individual students
              </option>

              <option value="INSTITUTE">
                Institutes
              </option>
            </select>
          </FormField>

          <FormField label="Price Incl. GST *">
            <input
              required
              type="number"
              min="0"
              step="0.01"
              disabled={saving}
              value={form.price}
              onChange={(event) =>
                change("price", event.target.value)
              }
              className={inputClass}
            />
          </FormField>

          <FormField label="Duration (Months)">
            <input
              required={!form.isLifetime}
              type="number"
              min="1"
              step="1"
              disabled={form.isLifetime || saving}
              value={form.durationMonths}
              onChange={(event) =>
                change(
                  "durationMonths",
                  event.target.value
                )
              }
              className={inputClass}
            />
          </FormField>

          <FormField label="GST Rate (%)">
            <input
              required
              type="number"
              min="0"
              max="100"
              step="0.01"
              disabled={saving}
              value={form.gstRate}
              onChange={(event) =>
                change("gstRate", event.target.value)
              }
              className={inputClass}
            />
          </FormField>

          <FormField label="Currency">
            <input
              required
              disabled
              value={form.currency}
              className={inputClass}
            />
          </FormField>
        </div>

        <label className={`flex items-center gap-3 text-sm ${mutedClass}`}>
          <input
            type="checkbox"
            disabled={saving}
            checked={form.isLifetime}
            onChange={(event) => {
              const checked =
                event.target.checked;

              setForm((previous) => ({
                ...previous,

                isLifetime: checked,

                durationMonths:
                  checked ? "" : "1",
              }));
            }}
            className="h-4 w-4 accent-[#FF2454]"
          />

          Lifetime plan
        </label>

        <FormField label="Description">
          <textarea
            rows={4}
            maxLength={2000}
            disabled={saving}
            value={form.description}
            onChange={(event) =>
              change(
                "description",
                event.target.value
              )
            }
            placeholder="Describe this plan..."
            className={`${inputClass} resize-y`}
          />
        </FormField>

        {editing && (
          <div className="flex items-start gap-3 rounded-xl bg-blue-50 p-4 text-xs leading-5 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300">
            <AlertCircle
              size={18}
              className="shrink-0"
            />

            Pricing changes create a new plan
            version. Existing subscription
            pricing is not edited by this form.
          </div>
        )}

        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end dark:border-[#3B3441]">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className={buttonClass}
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={saving}
            className={primaryButton}
          >
            {saving && (
              <Loader2
                size={16}
                className="animate-spin"
              />
            )}

            {editing
              ? "Save Changes"
              : "Create Plan"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
