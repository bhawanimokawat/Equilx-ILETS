import { useEffect, useState } from "react";
import { Download, RotateCcw } from "lucide-react";
import { getPaymentRefunds, getPaymentInvoices } from "../../../services/super-admin/billing.service.js";
import { DETAIL_FUNCTIONS } from "./constants.js";
import { surfaceClass, headingClass, mutedClass, buttonClass, primaryButton } from "./styles.js";
import { unwrap, asArray, errorMessage, money, dateLabel, dateTimeLabel, humanize, customerName, customerEmail } from "./formatters.js";
import { normalizePayment } from "./normalizers.js";
import { StatusPill, LoadingState, ErrorState, Modal, DetailSection } from "./SharedUI.jsx";
import { canRequestRefund } from "./refundEligibility.js";

// ==================================================
// DETAILS MODAL
// ==================================================

export function RecordDetailsModal({
  selection,
  onClose,
  onDownload,
  onRefund,
}) {
  const { type, id } = selection;

  const [snapshot, setSnapshot] =
    useState(null);

  const [revision, setRevision] =
    useState(0);

  const loading =
    snapshot?.revision !== revision;

  const data =
    loading ? null : snapshot?.data;

  const error =
    loading ? "" : snapshot?.error;

  useEffect(() => {
    let active = true;

    const controller =
      new AbortController();

    async function load() {
      try {
        const raw = unwrap(
          await DETAIL_FUNCTIONS[type](
            id,
            {
              signal: controller.signal,
            }
          )
        );

        let relatedRefunds = null;
        let relatedInvoices = null;
        let relatedErrors = [];

        if (type === "Payments") {
          const results =
            await Promise.allSettled([
              getPaymentRefunds(
                id,
                {
                  page: 1,
                  limit: 100,
                },
                {
                  signal: controller.signal,
                }
              ),

              getPaymentInvoices(
                id,
                {
                  page: 1,
                  limit: 100,
                },
                {
                  signal: controller.signal,
                }
              ),
            ]);

          if (
            results[0].status === "fulfilled"
          ) {
            try {
              relatedRefunds = unwrap(
                results[0].value
              );
            } catch (err) {
              relatedErrors.push(
                errorMessage(err)
              );
            }
          } else {
            relatedErrors.push(
              errorMessage(results[0].reason)
            );
          }

          if (
            results[1].status === "fulfilled"
          ) {
            try {
              relatedInvoices = unwrap(
                results[1].value
              );
            } catch (err) {
              relatedErrors.push(
                errorMessage(err)
              );
            }
          } else {
            relatedErrors.push(
              errorMessage(results[1].reason)
            );
          }
        }

        if (active) {
          setSnapshot({
            revision,

            data: raw,

            relatedRefunds,

            relatedInvoices,

            relatedErrors,

            error: "",
          });
        }
      } catch (err) {
        if (active) {
          setSnapshot({
            revision,

            data: null,

            error: errorMessage(err),
          });
        }
      }
    }

    load();

    return () => {
      active = false;

      controller.abort();
    };
  }, [id, type, revision]);

  const relatedRefunds = asArray(
    snapshot?.relatedRefunds
  );

  const relatedInvoices = asArray(
    snapshot?.relatedInvoices
  );

  const title =
    type === "Payments"
      ? "Payment Details"
      : type === "Refunds"
        ? "Refund Details"
        : "Invoice Details";

  return (
    <Modal
      title={title}
      onClose={onClose}
      wide
    >
      {loading ? (
        <LoadingState label={`Loading ${title.toLowerCase()}...`} />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() =>
            setRevision((old) => old + 1)
          }
        />
      ) : data ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-[#F5F7FF] p-4 dark:bg-[#292530]">
            <div className="min-w-0">
              <p className={`text-xs ${mutedClass}`}>
                {customerName(data)}
              </p>

              <h3 className={`mt-2 text-2xl ${headingClass}`}>
                {money(
                  data.totalAmount ??
                    data.refundAmount ??
                    data.amountInclGst ??
                    data.amount,

                  data.currency
                )}
              </h3>

              <p className={`mt-1 break-all text-xs ${mutedClass}`}>
                {data.invoiceNumber || data.id}
              </p>
            </div>

            <StatusPill
              status={
                data.refundStatus ||
                data.status
              }
            />
          </div>

          <DetailSection
            title="Customer Information"
            fields={[
              [
                "Customer",
                customerName(data),
              ],
              [
                "Email",
                customerEmail(data),
              ],
              [
                "Owner Type",
                humanize(data.ownerType),
              ],
              [
                "Plan",
                data.plan?.name ||
                  data.subscription?.plan?.name,
              ],
              [
                "User ID",
                data.owner?.userId,
              ],
              [
                "Institute ID",
                data.owner?.instituteId,
              ],
            ]}
          />

          {type === "Payments" && (
            <>
              <DetailSection
                title="Payment Information"
                fields={[
                  ["Payment ID", data.id],
                  [
                    "Provider",
                    data.provider,
                  ],
                  [
                    "Order ID",
                    data.providerOrderId,
                  ],
                  [
                    "Provider Payment ID",
                    data.providerPaymentId,
                  ],
                  [
                    "Amount",
                    money(
                      data.amountInclGst,
                      data.currency
                    ),
                  ],
                  [
                    "Status",
                    humanize(data.status),
                  ],
                  [
                    "Failure Code",
                    data.failureCode,
                  ],
                  [
                    "Created At",
                    dateTimeLabel(data.createdAt),
                  ],
                  [
                    "Paid At",
                    dateTimeLabel(data.paidAt),
                  ],
                  [
                    "Expires At",
                    dateTimeLabel(data.expiresAt),
                  ],
                ]}
              />

              <DetailSection
                title="Subscription Information"
                fields={[
                  [
                    "Subscription ID",
                    data.subscriptionId,
                  ],
                  [
                    "Status",
                    humanize(
                      data.subscription?.status
                    ),
                  ],
                  [
                    "Duration",
                    data.subscription?.durationMonths != null
                      ? `${data.subscription.durationMonths} months`
                      : "—",
                  ],
                  [
                    "Starts At",
                    dateLabel(
                      data.subscription?.startsAt
                    ),
                  ],
                  [
                    "Ends At",
                    dateLabel(
                      data.subscription?.endsAt
                    ),
                  ],
                ]}
              />

              <section className="space-y-3">
                <h3 className={`text-sm ${headingClass}`}>
                  Associated Refunds
                </h3>

                {!snapshot.relatedRefunds ? (
                  <p className={`text-xs ${mutedClass}`}>
                    Refund records unavailable.
                  </p>
                ) : relatedRefunds.length === 0 ? (
                  <p className={`text-xs ${mutedClass}`}>
                    No refunds associated with
                    this payment.
                  </p>
                ) : (
                  relatedRefunds.map((refund) => (
                    <div
                      key={refund.id}
                      className={`${surfaceClass} p-4`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className={headingClass}>
                          {money(
                            refund.amount,
                            refund.currency
                          )}
                        </span>

                        <StatusPill
                          status={refund.status}
                        />
                      </div>

                      <p className={`mt-2 break-words text-xs ${mutedClass}`}>
                        {refund.reason || "—"}
                      </p>

                      <p className={`mt-2 text-[11px] ${mutedClass}`}>
                        {dateTimeLabel(
                          refund.createdAt
                        )}
                      </p>
                    </div>
                  ))
                )}

                {snapshot.relatedRefunds?.pagination?.hasNextPage && (
                  <p className={`text-xs ${mutedClass}`}>
                    Showing the first 100 refund records.
                    View the Refunds tab for additional
                    records.
                  </p>
                )}
              </section>

              <section className="space-y-3">
                <h3 className={`text-sm ${headingClass}`}>
                  Associated Invoices
                </h3>

                {!snapshot.relatedInvoices ? (
                  <p className={`text-xs ${mutedClass}`}>
                    Invoice records unavailable.
                  </p>
                ) : relatedInvoices.length === 0 ? (
                  <p className={`text-xs ${mutedClass}`}>
                    No invoices associated with
                    this payment.
                  </p>
                ) : (
                  relatedInvoices.map((invoice) => (
                    <div
                      key={invoice.id}
                      className={`${surfaceClass} flex flex-wrap items-center justify-between gap-3 p-4`}
                    >
                      <div className="min-w-0">
                        <p className={`break-all text-xs ${headingClass}`}>
                          {invoice.invoiceNumber}
                        </p>

                        <p className={`mt-2 text-sm ${mutedClass}`}>
                          {money(
                            invoice.totalAmount,
                            invoice.currency
                          )}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onDownload(invoice)
                        }
                        className={buttonClass}
                      >
                        <Download size={15} />

                        PDF
                      </button>
                    </div>
                  ))
                )}

                {snapshot.relatedInvoices?.pagination?.hasNextPage && (
                  <p className={`text-xs ${mutedClass}`}>
                    Showing the first 100 invoices.
                  </p>
                )}
              </section>

              {snapshot.relatedErrors?.length > 0 && (
                <div className="rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-700 dark:bg-amber-950/20 dark:text-amber-300">
                  {snapshot.relatedErrors.join(" · ")}
                </div>
              )}

              {canRequestRefund(data) && (
                <button
                  type="button"
                  onClick={() =>
                    onRefund(
                      normalizePayment(data)
                    )
                  }
                  className={`${primaryButton} w-full`}
                >
                  <RotateCcw size={16} />

                  Request Refund
                </button>
              )}
            </>
          )}

          {type === "Refunds" && (
            <DetailSection
              title="Refund Information"
              fields={[
                ["Refund ID", data.id],
                [
                  "Payment ID",
                  data.paymentId,
                ],
                [
                  "Provider Refund ID",
                  data.providerRefundId,
                ],
                [
                  "Original Payment",
                  money(
                    data.originalPaymentAmount,
                    data.currency
                  ),
                ],
                [
                  "Refund Amount",
                  money(
                    data.refundAmount,
                    data.currency
                  ),
                ],
                [
                  "Refund Status",
                  humanize(data.refundStatus),
                ],
                [
                  "Payment Status",
                  humanize(data.paymentStatus),
                ],
                ["Reason", data.reason],
                [
                  "Created At",
                  dateTimeLabel(data.createdAt),
                ],
                [
                  "Refunded At",
                  dateTimeLabel(data.refundedAt),
                ],
              ]}
            />
          )}

          {type === "Invoices" && (
            <>
              <DetailSection
                title="Invoice Information"
                fields={[
                  [
                    "Invoice Number",
                    data.invoiceNumber,
                  ],
                  [
                    "Document Type",
                    humanize(data.documentType),
                  ],
                  [
                    "Payment ID",
                    data.paymentId,
                  ],
                  [
                    "Subscription ID",
                    data.subscriptionId,
                  ],
                  [
                    "Issued At",
                    dateTimeLabel(data.issuedAt),
                  ],
                  [
                    "Description",
                    data.description,
                  ],
                ]}
              />

              <DetailSection
                title="Seller Information"
                fields={[
                  [
                    "Legal Name",
                    data.sellerLegalName,
                  ],
                  [
                    "GSTIN",
                    data.sellerGstin,
                  ],
                  [
                    "Address",
                    data.sellerAddress,
                  ],
                  [
                    "State",
                    data.sellerState,
                  ],
                  [
                    "Country",
                    data.sellerCountry,
                  ],
                ]}
              />

              <DetailSection
                title="Buyer Billing Information"
                fields={[
                  [
                    "Buyer Name",
                    data.buyerName,
                  ],
                  [
                    "Buyer Email",
                    data.buyerEmail,
                  ],
                  [
                    "GSTIN",
                    data.buyerGstin,
                  ],
                  [
                    "Address",
                    data.buyerAddress,
                  ],
                  [
                    "City",
                    data.buyerCity,
                  ],
                  [
                    "State",
                    data.buyerState,
                  ],
                  [
                    "Postal Code",
                    data.buyerPostalCode,
                  ],
                  [
                    "Place of Supply",
                    data.placeOfSupply,
                  ],
                ]}
              />

              <DetailSection
                title="Amount & Tax Breakdown"
                fields={[
                  [
                    "Subtotal",
                    money(
                      data.subtotal,
                      data.currency
                    ),
                  ],
                  [
                    "GST Rate",
                    data.gstRate != null
                      ? `${data.gstRate}%`
                      : "—",
                  ],
                  [
                    "CGST",
                    money(
                      data.cgstAmount,
                      data.currency
                    ),
                  ],
                  [
                    "SGST",
                    money(
                      data.sgstAmount,
                      data.currency
                    ),
                  ],
                  [
                    "IGST",
                    money(
                      data.igstAmount,
                      data.currency
                    ),
                  ],
                  [
                    "Total",
                    money(
                      data.totalAmount,
                      data.currency
                    ),
                  ],
                ]}
              />

              <button
                type="button"
                onClick={() =>
                  onDownload(data)
                }
                className={`${primaryButton} w-full`}
              >
                <Download size={17} />

                Download Invoice PDF
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            className={`${buttonClass} w-full`}
          >
            Close Details
          </button>
        </div>
      ) : null}
    </Modal>
  );
}
