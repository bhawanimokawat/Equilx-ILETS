import { useEffect, useState } from "react";
import { Receipt, ShieldCheck, Pencil } from "lucide-react";
import api from "../../../services/super-admin/retentionCouponService.js";
import { surfaceClass, headingClass, mutedClass, primaryButton, secondaryButton } from "./styles.js";
import { humanize, count, money, dateLabel, getError, holdStatus, recordStatus, discountLabel } from "./utils.js";
import { StatusBadge, LoadingState, ErrorState, Modal } from "./SharedUI.jsx";

// ==================================================
// DETAIL ROW
// ==================================================

export function DetailRow({
  label,
  value,
}) {
  return (
    <div className="flex flex-col justify-between gap-2 rounded-xl bg-slate-50 p-3 transition-colors duration-300 hover:bg-rose-50/60 sm:flex-row dark:bg-[#292530] dark:hover:bg-rose-950/20">
      <span className={`shrink-0 text-xs ${mutedClass}`}>
        {label}
      </span>

      <span className={`min-w-0 break-all text-xs font-semibold sm:max-w-[65%] sm:text-right ${headingClass}`}>
        {value ?? "—"}
      </span>
    </div>
  );
}

// ==================================================
// DETAIL FIELD MAPPING
// ==================================================

export function getDetailFields(type, row) {
  if (type === "coupons") {
    return [
      ["Coupon ID", row.id],
      ["Coupon Code", row.code],
      ["Name", row.name],
      ["Description", row.description],
      ["Discount Type", humanize(row.discountType)],
      ["Discount", discountLabel(row)],
      [
        "Maximum Discount",
        money(row.maxDiscountAmount, row.currency),
      ],
      [
        "Minimum Order",
        money(row.minOrderAmount, row.currency),
      ],
      [
        "Customer Type",
        row.applicableOwnerType
          ? humanize(row.applicableOwnerType)
          : "All Customers",
      ],
      [
        "Applicable Plans",
        row.applicablePlanCodes?.length
          ? row.applicablePlanCodes
              .map(humanize)
              .join(", ")
          : "All Plan Codes",
      ],
      [
        "Maximum Redemptions",
        row.maxRedemptions ?? "Unlimited",
      ],
      [
        "Uses Per Account",
        row.maxUsesPerAccount,
      ],
      ["Start Date", dateLabel(row.startsAt)],
      [
        "Expiry Date",
        row.expiresAt
          ? dateLabel(row.expiresAt)
          : "No fixed expiry",
      ],
      ["Created At", dateLabel(row.createdAt)],
      ["Updated At", dateLabel(row.updatedAt)],
    ];
  }

  if (type === "redemptions") {
    return [
      ["Redemption ID", row.id],
      ["Coupon ID", row.couponId],
      ["User ID", row.userId],
      ["Institute ID", row.instituteId],
      ["Subscription ID", row.subscriptionId],
      ["Payment ID", row.paymentId],
      [
        "Original Amount",
        money(row.originalAmount, row.currency),
      ],
      [
        "Discount Amount",
        money(row.discountAmount, row.currency),
      ],
      [
        "Final Amount",
        money(row.finalAmount, row.currency),
      ],
      ["Reserved At", dateLabel(row.reservedAt)],
      [
        "Reservation Expires",
        dateLabel(row.reservationExpiresAt),
      ],
      ["Applied At", dateLabel(row.appliedAt)],
      ["Cancelled At", dateLabel(row.cancelledAt)],
      ["Created At", dateLabel(row.createdAt)],
    ];
  }

  if (type === "jobs") {
    return [
      ["Job ID", row.id],
      ["Job Type", humanize(row.jobType)],
      ["Started At", dateLabel(row.startedAt)],
      ["Finished At", dateLabel(row.finishedAt)],
      ["Records Scanned", count(row.recordsScanned)],
      ["Records Deleted", count(row.recordsDeleted)],
      ["Records Skipped", count(row.recordsSkipped)],
      ["Errors", count(row.errorCount)],
      ["Failure Code", row.failureCode],
    ];
  }

  if (type === "holds") {
    return [
      ["Hold ID", row.id],
      ["Scope", humanize(row.scope)],
      ["Target ID", row.targetId],
      ["Data Category", row.dataCategory],
      ["Reason", row.reasonCode],
      ["Placed By", row.placedByUserId],
      ["Placed At", dateLabel(row.placedAt)],
      ["Expires At", dateLabel(row.expiresAt)],
      ["Released By", row.releasedByUserId],
      ["Released At", dateLabel(row.releasedAt)],
    ];
  }

  return [
    ["Request ID", row.id],
    ["Target Type", humanize(row.targetType)],
    ["Target ID", row.targetId],
    ["Requested By", row.requestedByUserId],
    ["Reason", row.reasonCode],
    ["Requested At", dateLabel(row.requestedAt)],
    ["Verified At", dateLabel(row.verifiedAt)],
    ["Approved At", dateLabel(row.approvedAt)],
    ["Scheduled For", dateLabel(row.scheduledFor)],
    ["Started At", dateLabel(row.startedAt)],
    ["Completed At", dateLabel(row.completedAt)],
    ["Failure Code", row.failureCode],
  ];
}

// ==================================================
// AVAILABLE DELETION ACTIONS
// ==================================================

export function deletionActions(row) {
  const actions = [];

  if (
    [
      "REQUESTED",
      "VERIFICATION_REQUIRED",
    ].includes(row.status)
  ) {
    actions.push({
      type: "verify",
      label: "Verify",
    });
  }

  if (
    row.status === "VERIFIED" &&
    row.verifiedAt
  ) {
    actions.push({
      type: "approve",
      label: "Approve",
    });
  }

  if (
    [
      "REQUESTED",
      "VERIFICATION_REQUIRED",
      "VERIFIED",
    ].includes(row.status)
  ) {
    actions.push({
      type: "reject",
      label: "Reject",
    });
  }

  if (
    [
      "REQUESTED",
      "VERIFICATION_REQUIRED",
      "VERIFIED",
      "APPROVED",
    ].includes(row.status)
  ) {
    actions.push({
      type: "cancel",
      label: "Cancel Request",
    });
  }

  return actions;
}

// ==================================================
// DETAIL API CONFIGURATION
// ==================================================

export const DETAIL_LOADERS = {
  coupons: api.getCouponDetails,

  jobs: api.getRetentionJobDetails,

  holds: api.getRetentionHoldDetails,

  deletions: api.getDeletionRequestDetails,
};

// ==================================================
// RECORD DETAILS MODAL
// ==================================================

export function DetailsModal({
  selection,
  onClose,
  onAction,
  onEditCoupon,
  onRedemptions,
}) {
  const { type, row } = selection;

  const [snapshot, setSnapshot] =
    useState(null);

  const [revision, setRevision] =
    useState(0);

  const isRedemption =
    type === "redemptions";

  const loading =
    !isRedemption &&
    snapshot?.revision !== revision;

  const data = isRedemption
    ? row
    : loading
      ? null
      : snapshot?.data;

  const error = loading
    ? ""
    : snapshot?.error;

  useEffect(() => {
    if (type === "redemptions") {
      return undefined;
    }

    let active = true;

    const controller =
      new AbortController();

    async function loadDetails() {
      try {
        const result =
          await DETAIL_LOADERS[type](
            row.id,

            {
              signal: controller.signal,
            }
          );

        if (!result?.id) {
          throw new Error(
            "Invalid record details response."
          );
        }

        if (active) {
          setSnapshot({
            revision,
            data: result,
            error: "",
          });
        }
      } catch (err) {
        if (active) {
          setSnapshot({
            revision,
            data: null,
            error: getError(err),
          });
        }
      }
    }

    loadDetails();

    return () => {
      active = false;

      controller.abort();
    };
  }, [type, row.id, revision]);

  const title = {
    coupons: "Coupon Details",
    redemptions: "Redemption Details",
    jobs: "Retention Job Details",
    holds: "Legal Hold Details",
    deletions: "Deletion Request Details",
  }[type];

  return (
    <Modal
      title={title}
      onClose={onClose}
      wide
    >
      {loading ? (
        <LoadingState label="Loading record details..." />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() =>
            setRevision((old) => old + 1)
          }
        />
      ) : data ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-[#F5F7FF] p-4 dark:bg-[#292530]">
            <div className="min-w-0">
              <h3 className={`break-words ${headingClass}`}>
                {data.code ||
                  humanize(
                    data.jobType ||
                    data.scope ||
                    data.targetType
                  )}
              </h3>

              <p className={`mt-2 break-all text-xs ${mutedClass}`}>
                {data.id}
              </p>
            </div>

            <StatusBadge
              status={recordStatus(type, data)}
            />
          </div>

          <div className="space-y-2">
            {getDetailFields(type, data).map(
              ([label, value]) => (
                <DetailRow
                  key={label}
                  label={label}
                  value={value}
                />
              )
            )}
          </div>

          {/* COUPON REDEMPTION COUNTS */}

          {type === "coupons" &&
            data.redemptions &&
            typeof data.redemptions === "object" &&
            !Array.isArray(data.redemptions) && (
              <section>
                <h3 className={`mb-3 text-sm ${headingClass}`}>
                  Redemption Summary
                </h3>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {Object.entries(
                    data.redemptions
                  )
                    .filter(
                      ([, value]) =>
                        typeof value === "number"
                    )
                    .map(([key, value]) => (
                      <div
                        key={key}
                        className={`${surfaceClass} p-3`}
                      >
                        <p className={`text-xs ${mutedClass}`}>
                          {humanize(key)}
                        </p>

                        <p className={`mt-2 text-xl ${headingClass}`}>
                          {count(value)}
                        </p>
                      </div>
                    ))}
                </div>
              </section>
            )}

          {/* JOB EXECUTION SUMMARY */}

          {type === "jobs" &&
            data.summary != null && (
              <section>
                <h3 className={`mb-3 text-sm ${headingClass}`}>
                  Execution Summary
                </h3>

                <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-slate-50 p-4 text-[11px] leading-5 text-slate-600 dark:bg-[#19171E] dark:text-[#B0A5BD]">
                  {JSON.stringify(
                    data.summary,
                    null,
                    2
                  )}
                </pre>
              </section>
            )}

          {/* DELETION RESULT */}

          {type === "deletions" &&
            data.resultSummary != null && (
              <section>
                <h3 className={`mb-3 text-sm ${headingClass}`}>
                  Result Summary
                </h3>

                <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-slate-50 p-4 text-[11px] leading-5 text-slate-600 dark:bg-[#19171E] dark:text-[#B0A5BD]">
                  {JSON.stringify(
                    data.resultSummary,
                    null,
                    2
                  )}
                </pre>
              </section>
            )}

          {/* DETAILS ACTIONS */}

          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-[#3B3441]">
            {type === "coupons" && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onEditCoupon(data)
                  }
                  className={secondaryButton}
                >
                  <Pencil size={15} />

                  Edit Coupon
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onRedemptions(data)
                  }
                  className={secondaryButton}
                >
                  <Receipt size={15} />

                  View Redemptions
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onAction(
                      "couponStatus",
                      data
                    )
                  }
                  className={secondaryButton}
                >
                  {data.isActive
                    ? "Deactivate"
                    : "Activate"}
                </button>
              </>
            )}

            {type === "holds" &&
              holdStatus(data) === "ACTIVE" && (
                <button
                  type="button"
                  onClick={() =>
                    onAction(
                      "releaseHold",
                      data
                    )
                  }
                  className={secondaryButton}
                >
                  <ShieldCheck size={15} />

                  Release Hold
                </button>
              )}

            {type === "deletions" &&
              deletionActions(data).map(
                (action) => (
                  <button
                    key={action.type}
                    type="button"
                    onClick={() =>
                      onAction(
                        action.type,
                        data
                      )
                    }
                    className={
                      action.type === "approve"
                        ? primaryButton
                        : secondaryButton
                    }
                  >
                    {action.label}
                  </button>
                )
              )}

            <button
              type="button"
              onClick={onClose}
              className={`${secondaryButton} ml-auto`}
            >
              Close
            </button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
