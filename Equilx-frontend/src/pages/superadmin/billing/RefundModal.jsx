import { useEffect, useRef, useState } from "react";
import { Loader2, AlertTriangle, IndianRupee } from "lucide-react";
import { getPaymentById, createRefundIdempotencyKey, getPaymentRefunds } from "../../../services/super-admin/billing.service.js";
import { headingClass, mutedClass, inputClass, buttonClass, primaryButton } from "./styles.js";
import { unwrap, asArray, errorMessage, money } from "./formatters.js";
import { LoadingState, ErrorState, Modal, FormField, DetailRow } from "./SharedUI.jsx";
import { canRequestRefund } from "./refundEligibility.js";

// ==================================================
// REFUND MODAL
// ==================================================

export function RefundModal({
  payment,
  saving,
  onClose,
  onSuccess,
  onSubmit,
}) {
  const [amount, setAmount] =
    useState("");

  const [reason, setReason] =
    useState("");

  const [confirmed, setConfirmed] =
    useState(false);

  const [error, setError] =
    useState("");

  const [checking, setChecking] =
    useState(true);

  const [refundInfo, setRefundInfo] =
    useState(null);

  const [loadError, setLoadError] =
    useState("");

  const [revision, setRevision] =
    useState(0);

  const [attempted, setAttempted] =
    useState(false);

  const operationRef = useRef(null);

  const requestLock = useRef(false);

  // ==============================================
  // VERIFY CURRENT PAYMENT AND REFUND RECORDS
  // ==============================================

  useEffect(() => {
    let active = true;

    const controller =
      new AbortController();

    async function loadRefundInfo() {
      try {
        const [
          paymentResponse,
          refundsResponse,
        ] = await Promise.all([
          getPaymentById(
            payment.id,
            {
              signal: controller.signal,
            }
          ),

          getPaymentRefunds(
            payment.id,
            {
              page: 1,
              limit: 100,
            },
            {
              signal: controller.signal,
            }
          ),
        ]);

        const freshPayment = unwrap(
          paymentResponse
        );

        const refundData = unwrap(
          refundsResponse
        );

        if (
          refundData.pagination?.hasNextPage
        ) {
          throw new Error(
            "The complete refund history could not be loaded. Refund submission is disabled."
          );
        }

        const refunds =
          asArray(refundData);

        const originalPaise = Math.round(
          Number(freshPayment.amountInclGst) *
            100
        );

        if (
          !Number.isSafeInteger(originalPaise) ||
          originalPaise <= 0
        ) {
          throw new Error(
            "Invalid payment amount."
          );
        }

        let completedPaise = 0;

        let reservedPaise = 0;

        for (const refund of refunds) {
          if (
            refund.currency !==
            freshPayment.currency
          ) {
            throw new Error(
              "Refund currency does not match payment currency."
            );
          }

          const value = Math.round(
            Number(refund.amount) * 100
          );

          if (
            !Number.isSafeInteger(value) ||
            value < 0
          ) {
            throw new Error(
              "Invalid existing refund amount."
            );
          }

          if (
            [
              "REFUNDED",
              "SUCCEEDED",
            ].includes(refund.status)
          ) {
            completedPaise += value;
          } else if (
            [
              "CREATED",
              "PENDING",
            ].includes(refund.status)
          ) {
            reservedPaise += value;
          } else if (
            ![
              "FAILED",
              "EXPIRED",
            ].includes(refund.status)
          ) {
            throw new Error(
              "An existing refund requires review before another request can be submitted."
            );
          }
        }

        const remainingPaise = Math.max(
          0,

          originalPaise -
            completedPaise -
            reservedPaise
        );

        if (active) {
          setRefundInfo({
            payment: freshPayment,

            originalPaise,

            completedPaise,

            reservedPaise,

            remainingPaise,
          });

          setChecking(false);
        }
      } catch (err) {
        if (active) {
          setLoadError(
            errorMessage(err)
          );

          setChecking(false);
        }
      }
    }

    loadRefundInfo();

    return () => {
      active = false;

      controller.abort();
    };
  }, [payment.id, revision]);

  const eligible =
    canRequestRefund(
      refundInfo?.payment
    ) &&
    refundInfo?.remainingPaise > 0 &&
    refundInfo?.reservedPaise === 0;

  const amountNumber =
    Number(amount);

  const amountPaise =
    Math.round(amountNumber * 100);

  const validAmount =
    amount.trim() !== "" &&
    Number.isFinite(amountNumber) &&
    Number.isSafeInteger(amountPaise) &&
    amountPaise > 0 &&
    Math.abs(
      amountNumber * 100 - amountPaise
    ) < 0.000001 &&
    amountPaise <=
      (refundInfo?.remainingPaise ?? 0);

  async function handleSubmit(event) {
    event.preventDefault();

    if (
      saving ||
      requestLock.current ||
      !eligible ||
      !validAmount ||
      !confirmed ||
      reason.trim().length < 3
    ) {
      return;
    }

    requestLock.current = true;

    setError("");

    try {
      if (!operationRef.current) {
        const storageKey =
          `equilx_refund_operation_${payment.id}`;

        const existing =
          sessionStorage.getItem(storageKey);

        if (existing) {
          const operation =
            JSON.parse(existing);

          if (
            operation.amount !== amountNumber ||
            operation.reason !== reason.trim()
          ) {
            throw new Error(
              "A previous refund attempt is unresolved. Verify its status before creating another refund request."
            );
          }

          operationRef.current = operation;
        } else {
          operationRef.current = {
            idempotencyKey:
              createRefundIdempotencyKey(),

            amount: amountNumber,

            reason: reason.trim(),
          };

          sessionStorage.setItem(
            storageKey,

            JSON.stringify(
              operationRef.current
            )
          );
        }
      }

      setAttempted(true);

      const operation =
        operationRef.current;

      const result = await onSubmit(
        payment.id,

        {
          amount: operation.amount,

          reason: operation.reason,
        },

        operation.idempotencyKey
      );

      sessionStorage.removeItem(
        `equilx_refund_operation_${payment.id}`
      );

      onSuccess(result);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      requestLock.current = false;
    }
  }

  return (
    <Modal
      title="Submit Refund Request"
      busy={saving}
      onClose={onClose}
    >
      <div className="space-y-5">
        <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#292530]">
          <p className={`break-all text-xs ${mutedClass}`}>
            Payment ID: {payment.id}
          </p>

          <h3 className={`mt-2 text-xl ${headingClass}`}>
            {money(
              payment.amount,
              payment.currency
            )}
          </h3>

          <p className={`mt-1 text-xs ${mutedClass}`}>
            {payment.customer}
          </p>
        </div>

        {checking ? (
          <LoadingState label="Checking refund eligibility..." />
        ) : loadError ? (
          <ErrorState
            message={loadError}
            onRetry={() => {
              setChecking(true);

              setLoadError("");

              setRevision((old) => old + 1);
            }}
          />
        ) : (
          <>
            <DetailRow
              label="Original Payment"
              value={money(
                refundInfo.originalPaise / 100,
                payment.currency
              )}
            />

            <DetailRow
              label="Completed Refunds"
              value={money(
                refundInfo.completedPaise / 100,
                payment.currency
              )}
            />

            <DetailRow
              label="Pending Refunds"
              value={money(
                refundInfo.reservedPaise / 100,
                payment.currency
              )}
            />

            <DetailRow
              label="Estimated Remaining Amount"
              value={money(
                refundInfo.remainingPaise / 100,
                payment.currency
              )}
            />

            {refundInfo.reservedPaise > 0 && (
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-700 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300">
                <AlertTriangle
                  size={18}
                  className="shrink-0"
                />

                A refund is already pending for
                this payment. Resolve the pending
                refund before submitting another
                request.
              </div>
            )}

            {!eligible &&
              refundInfo.reservedPaise === 0 && (
                <div className="rounded-xl bg-amber-50 p-4 text-xs leading-5 text-amber-700 dark:bg-amber-950/20 dark:text-amber-300">
                  This payment is not currently
                  eligible for a refund.
                </div>
              )}

            {eligible && (
              <form
                onSubmit={handleSubmit}
                className="space-y-4"
              >
                <FormField label="Refund Amount *">
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    max={
                      refundInfo.remainingPaise /
                      100
                    }
                    disabled={saving || attempted}
                    value={amount}
                    onChange={(event) => {
                      setAmount(
                        event.target.value
                      );

                      setConfirmed(false);
                    }}
                    placeholder="Enter refund amount"
                    className={inputClass}
                  />
                </FormField>

                <button
                  type="button"
                  disabled={saving || attempted}
                  onClick={() => {
                    setAmount(
                      (
                        refundInfo.remainingPaise /
                        100
                      ).toFixed(2)
                    );

                    setConfirmed(false);
                  }}
                  className={buttonClass}
                >
                  <IndianRupee size={15} />

                  Use Full Remaining Amount
                </button>

                <FormField label="Refund Reason *">
                  <textarea
                    required
                    minLength={3}
                    maxLength={500}
                    rows={3}
                    disabled={saving || attempted}
                    value={reason}
                    onChange={(event) => {
                      setReason(
                        event.target.value
                      );

                      setConfirmed(false);
                    }}
                    placeholder="Enter refund reason..."
                    className={inputClass}
                  />
                </FormField>

                <div className="rounded-xl bg-amber-50 p-4 text-xs leading-5 text-amber-700 dark:bg-amber-950/20 dark:text-amber-300">
                  Refund requests may transfer
                  money through Razorpay. The
                  backend verifies the final
                  eligible amount and payment
                  status. An accepted request is
                  not necessarily a completed refund.
                </div>

                <label className={`flex items-start gap-3 text-xs leading-5 ${mutedClass}`}>
                  <input
                    type="checkbox"
                    disabled={saving}
                    checked={confirmed}
                    onChange={(event) =>
                      setConfirmed(
                        event.target.checked
                      )
                    }
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#FF2454]"
                  />

                  I confirm that this refund
                  amount and reason are correct.
                </label>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-rose-50 p-4 text-xs leading-5 text-rose-600 dark:bg-rose-950/20 dark:text-rose-300"
                  >
                    {error}
                  </div>
                )}

                {attempted && error && (
                  <p className={`text-xs leading-5 ${mutedClass}`}>
                    Retry uses the same request
                    key and original refund
                    amount. Do not create a
                    second refund until this
                    request is resolved.
                  </p>
                )}

                <div className="flex flex-col-reverse gap-3 sm:flex-row">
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
                    disabled={
                      saving ||
                      !confirmed ||
                      !validAmount ||
                      reason.trim().length < 3
                    }
                    className={`${primaryButton} flex-1`}
                  >
                    {saving && (
                      <Loader2
                        size={16}
                        className="animate-spin"
                      />
                    )}

                    {saving
                      ? "Submitting..."
                      : attempted
                        ? "Retry Same Request"
                        : "Confirm Refund"}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
