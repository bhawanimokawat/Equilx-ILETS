import { useRef, useState } from "react";
import { Ticket, BadgePercent, CalendarDays, Layers } from "lucide-react";
import api from "../../../services/super-admin/retentionCouponService.js";
import { headingClass, mutedClass, inputClass } from "./styles.js";
import { PLAN_CODES } from "./constants.js";
import { humanize, toLocalInput, toISO, getError, positiveAmount, optionalAmount, positiveInteger } from "./utils.js";
import { Modal, FormField, FormFooter, FormError } from "./SharedUI.jsx";

// ==================================================
// COUPON FORM INITIAL STATE
// ==================================================

export function makeCouponForm(coupon) {
  return {
    code: coupon?.code || "",

    name: coupon?.name || "",

    description:
      coupon?.description || "",

    discountType:
      coupon?.discountType ||
      "PERCENTAGE",

    discountValue:
      coupon?.discountValue != null
        ? String(coupon.discountValue)
        : "",

    maxDiscountAmount:
      coupon?.maxDiscountAmount != null
        ? String(coupon.maxDiscountAmount)
        : "",

    minOrderAmount:
      coupon?.minOrderAmount != null
        ? String(coupon.minOrderAmount)
        : "",

    applicableOwnerType:
      coupon?.applicableOwnerType || "",

    applicablePlanCodes:
      coupon?.applicablePlanCodes || [],

    maxRedemptions:
      coupon?.maxRedemptions != null
        ? String(coupon.maxRedemptions)
        : "",

    maxUsesPerAccount:
      String(
        coupon?.maxUsesPerAccount ?? 1
      ),

    startsAt: coupon?.startsAt
      ? toLocalInput(coupon.startsAt)
      : "",

    expiresAt:
      toLocalInput(coupon?.expiresAt),

    isActive:
      coupon?.isActive ?? true,
  };
}

// ==================================================
// CREATE / EDIT COUPON MODAL
// ==================================================

export function CouponModal({
  coupon,
  onClose,
  onSaved,
}) {
  const [form, setForm] = useState(
    () => makeCouponForm(coupon)
  );

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const lock = useRef(false);

  const editing = Boolean(coupon?.id);

  function change(key, value) {
    setForm((previous) => ({
      ...previous,

      [key]: value,
    }));
  }

  function togglePlan(code) {
    setForm((previous) => ({
      ...previous,

      applicablePlanCodes:
        previous.applicablePlanCodes.includes(code)
          ? previous.applicablePlanCodes.filter(
              (item) => item !== code
            )
          : [
              ...previous.applicablePlanCodes,
              code,
            ],
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (lock.current) return;

    setError("");

    try {
      const code =
        form.code.trim().toUpperCase();

      const name =
        form.name.trim();

      if (
        !/^[A-Z0-9_-]{3,50}$/.test(code)
      ) {
        throw new Error(
          "Enter a valid coupon code."
        );
      }

      if (
        name.length < 2 ||
        name.length > 150
      ) {
        throw new Error(
          "Coupon name must contain 2–150 characters."
        );
      }

      const discountValue =
        positiveAmount(
          form.discountValue,

          "Discount value"
        );

      if (
        form.discountType === "PERCENTAGE" &&
        discountValue > 100
      ) {
        throw new Error(
          "Percentage discount cannot exceed 100%."
        );
      }

      const startsAt =
        toISO(form.startsAt);

      const expiresAt =
        toISO(form.expiresAt);

      if (
        expiresAt &&
        new Date(expiresAt).getTime() <=
          (
            startsAt
              ? new Date(startsAt).getTime()
              : Date.now()
          )
      ) {
        throw new Error(
          "Expiry date must be after the start date."
        );
      }

      const payload = {
        code,

        name,

        description:
          form.description.trim() || null,

        discountType:
          form.discountType,

        discountValue,

        maxDiscountAmount:
          form.discountType === "PERCENTAGE"
            ? optionalAmount(
                form.maxDiscountAmount,
                "Maximum discount"
              )
            : null,

        minOrderAmount:
          optionalAmount(
            form.minOrderAmount,
            "Minimum order amount"
          ),

        currency: "INR",

        applicableOwnerType:
          form.applicableOwnerType || null,

        applicablePlanCodes:
          form.applicablePlanCodes,

        maxRedemptions:
          form.maxRedemptions === ""
            ? null
            : positiveInteger(
                form.maxRedemptions,
                "Maximum redemptions"
              ),

        maxUsesPerAccount:
          positiveInteger(
            form.maxUsesPerAccount,
            "Maximum uses per account"
          ),

        ...(startsAt
          ? { startsAt }
          : {}),

        expiresAt,

        isActive: form.isActive,
      };

      lock.current = true;

      setSaving(true);

      const result = editing
        ? await api.updateCoupon(
            coupon.id,
            payload
          )
        : await api.createCoupon(payload);

      onSaved(
        result,

        editing
          ? "Coupon updated successfully."
          : "Coupon created successfully."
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
      title={
        editing
          ? "Edit Coupon"
          : "Create New Coupon"
      }
      description="Configure discounts, eligibility and redemption limits."
      onClose={onClose}
      busy={saving}
      wide
    >
      <form
        onSubmit={handleSubmit}
        className="space-y-6"
      >
        {/* BASIC INFORMATION */}

        <section>
          <div className="mb-4 flex items-center gap-2">
            <Ticket
              size={18}
              className="text-[#FF2454]"
            />

            <h3 className={`text-sm ${headingClass}`}>
              Basic Information
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Coupon Code *">
              <input
                required
                minLength={3}
                maxLength={50}
                pattern="[A-Za-z0-9_-]+"
                disabled={saving}
                value={form.code}
                onChange={(event) =>
                  change(
                    "code",
                    event.target.value.toUpperCase()
                  )
                }
                placeholder="e.g. STUDENT20"
                className={`${inputClass} font-mono uppercase`}
              />
            </FormField>

            <FormField label="Coupon Name *">
              <input
                required
                minLength={2}
                maxLength={150}
                disabled={saving}
                value={form.name}
                onChange={(event) =>
                  change(
                    "name",
                    event.target.value
                  )
                }
                placeholder="Coupon name"
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="mt-4">
            <FormField label="Description">
              <textarea
                rows={3}
                maxLength={2000}
                disabled={saving}
                value={form.description}
                onChange={(event) =>
                  change(
                    "description",
                    event.target.value
                  )
                }
                placeholder="Describe the coupon offer..."
                className={`${inputClass} resize-y`}
              />
            </FormField>
          </div>
        </section>

        {/* DISCOUNT CONFIGURATION */}

        <section className="border-t border-slate-100 pt-5 dark:border-[#3B3441]">
          <div className="mb-4 flex items-center gap-2">
            <BadgePercent
              size={19}
              className="text-[#FF2454]"
            />

            <h3 className={`text-sm ${headingClass}`}>
              Discount Configuration
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Discount Type *">
              <select
                value={form.discountType}
                disabled={saving}
                onChange={(event) =>
                  change(
                    "discountType",
                    event.target.value
                  )
                }
                className={inputClass}
              >
                <option value="PERCENTAGE">
                  Percentage
                </option>

                <option value="FIXED_AMOUNT">
                  Fixed Amount
                </option>
              </select>
            </FormField>

            <FormField
              label={
                form.discountType === "PERCENTAGE"
                  ? "Discount Percentage (%) *"
                  : "Discount Amount (₹) *"
              }
            >
              <input
                required
                type="number"
                min="0.01"
                max={
                  form.discountType === "PERCENTAGE"
                    ? 100
                    : 9999999999.99
                }
                step="0.01"
                disabled={saving}
                value={form.discountValue}
                onChange={(event) =>
                  change(
                    "discountValue",
                    event.target.value
                  )
                }
                placeholder="Enter discount"
                className={inputClass}
              />
            </FormField>

            {form.discountType === "PERCENTAGE" && (
              <FormField
                label="Maximum Discount (₹)"
                description="Leave empty for no maximum cap."
              >
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  disabled={saving}
                  value={form.maxDiscountAmount}
                  onChange={(event) =>
                    change(
                      "maxDiscountAmount",
                      event.target.value
                    )
                  }
                  placeholder="No cap"
                  className={inputClass}
                />
              </FormField>
            )}

            <FormField
              label="Minimum Order Amount (₹)"
              description="Leave empty for no minimum order restriction."
            >
              <input
                type="number"
                min="0.01"
                step="0.01"
                disabled={saving}
                value={form.minOrderAmount}
                onChange={(event) =>
                  change(
                    "minOrderAmount",
                    event.target.value
                  )
                }
                placeholder="No minimum"
                className={inputClass}
              />
            </FormField>
          </div>
        </section>

        {/* APPLICABILITY */}

        <section className="border-t border-slate-100 pt-5 dark:border-[#3B3441]">
          <div className="mb-4 flex items-center gap-2">
            <Layers
              size={18}
              className="text-[#FF2454]"
            />

            <h3 className={`text-sm ${headingClass}`}>
              Applicable Plans & Customers
            </h3>
          </div>

          <FormField label="Customer Type">
            <select
              value={form.applicableOwnerType}
              disabled={saving}
              onChange={(event) =>
                change(
                  "applicableOwnerType",
                  event.target.value
                )
              }
              className={inputClass}
            >
              <option value="">
                All Customers
              </option>

              <option value="INDIVIDUAL">
                Individual Students
              </option>

              <option value="INSTITUTE">
                Institutes
              </option>
            </select>
          </FormField>

          <p className={`mb-3 mt-4 text-xs font-semibold ${mutedClass}`}>
            Applicable Plan Codes
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {PLAN_CODES.map((code) => (
              <label
                key={code}
                className={`
                  flex cursor-pointer
                  items-center gap-3
                  rounded-xl border p-3
                  transition-all duration-300
                  hover:border-[#FF2454]/25
                  hover:bg-rose-50/50
                  dark:hover:bg-rose-950/20
                  ${
                    form.applicablePlanCodes.includes(code)
                      ? "border-[#FF2454]/30 bg-rose-50 dark:bg-rose-950/20"
                      : "border-slate-200 dark:border-[#3B3441]"
                  }
                `}
              >
                <input
                  type="checkbox"
                  disabled={saving}
                  checked={
                    form.applicablePlanCodes.includes(code)
                  }
                  onChange={() =>
                    togglePlan(code)
                  }
                  className="h-4 w-4 shrink-0 accent-[#FF2454]"
                />

                <span className={`text-xs font-medium ${headingClass}`}>
                  {humanize(code)}
                </span>
              </label>
            ))}
          </div>

          <p className={`mt-3 text-[11px] ${mutedClass}`}>
            No plan selected means the coupon
            is not restricted to specific plan codes.
            Other eligibility rules still apply.
          </p>
        </section>

        {/* USAGE LIMITS */}

        <section className="border-t border-slate-100 pt-5 dark:border-[#3B3441]">
          <h3 className={`mb-4 text-sm ${headingClass}`}>
            Redemption Limits
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="Maximum Total Redemptions"
              description="Leave empty for no overall limit."
            >
              <input
                type="number"
                min="1"
                max="1000000"
                step="1"
                disabled={saving}
                value={form.maxRedemptions}
                onChange={(event) =>
                  change(
                    "maxRedemptions",
                    event.target.value
                  )
                }
                placeholder="Unlimited"
                className={inputClass}
              />
            </FormField>

            <FormField label="Maximum Uses Per Account *">
              <input
                required
                type="number"
                min="1"
                max="1000000"
                step="1"
                disabled={saving}
                value={form.maxUsesPerAccount}
                onChange={(event) =>
                  change(
                    "maxUsesPerAccount",
                    event.target.value
                  )
                }
                className={inputClass}
              />
            </FormField>
          </div>
        </section>

        {/* VALIDITY */}

        <section className="border-t border-slate-100 pt-5 dark:border-[#3B3441]">
          <div className="mb-4 flex items-center gap-2">
            <CalendarDays
              size={18}
              className="text-[#FF2454]"
            />

            <h3 className={`text-sm ${headingClass}`}>
              Coupon Validity
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="Start Date & Time"
              description="Leave empty to use the backend default."
            >
              <input
                type="datetime-local"
                disabled={saving}
                value={form.startsAt}
                onChange={(event) =>
                  change(
                    "startsAt",
                    event.target.value
                  )
                }
                className={inputClass}
              />
            </FormField>

            <FormField
              label="Expiry Date & Time"
              description="Leave empty for no expiry date."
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
          </div>

          <label className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-[#3B3441]">
            <div>
              <p className={`text-sm ${headingClass}`}>
                Enable Coupon
              </p>

              <p className={`mt-1 text-xs ${mutedClass}`}>
                Allow eligible customers to use this coupon.
              </p>
            </div>

            <input
              type="checkbox"
              disabled={saving}
              checked={form.isActive}
              onChange={(event) =>
                change(
                  "isActive",
                  event.target.checked
                )
              }
              className="h-5 w-5 shrink-0 accent-[#FF2454]"
            />
          </label>
        </section>

        <FormError message={error} />

        <FormFooter
          saving={saving}
          onClose={onClose}
          label={
            editing
              ? "Save Changes"
              : "Create Coupon"
          }
        />
      </form>
    </Modal>
  );
}
