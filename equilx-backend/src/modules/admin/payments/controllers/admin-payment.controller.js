const adminPaymentService = require(
  "../services/admin-payment.service"
);

const {
  listPaymentsSchema,
  paymentIdSchema,

  listRefundsSchema,
  refundIdSchema,

  listInvoicesSchema,
  invoiceIdSchema,
} = require(
  "../validations/admin-payment.validation"
);

const {
  generateInvoicePdf,
} = require(
  "../../../invoices/services/invoice-pdf.service"
);

// ============================================
// RESPONSE HELPER
// ============================================

function sendSuccess(
  res,
  message,
  data
) {
  return res.status(200).json({
    success: true,

    message,

    data,
  });
}

// ============================================
// VALIDATION HELPER
// ============================================

function parseInput(schema, input) {
  const result = schema.safeParse(input);

  if (!result.success) {
    const error = new Error(
      "Invalid request parameters."
    );

    error.statusCode = 400;

    error.code = "VALIDATION_ERROR";

    error.isAdminPaymentError = true;

    error.details =
      result.error.issues.map(
        (issue) => ({
          field: issue.path.join("."),

          message: issue.message,
        })
      );

    throw error;
  }

  return result.data;
}

// ============================================
// ERROR HANDLER
// ============================================

function handleError(error, res, next) {
  if (error.isAdminPaymentError) {
    return res
      .status(error.statusCode)
      .json({
        success: false,

        error: {
          code: error.code,

          message: error.message,

          ...(error.details
            ? {
                details: error.details,
              }
            : {}),
        },
      });
  }

  return next(error);
}

// ============================================
// LIST PAYMENTS
// ============================================

async function listPayments(
  req,
  res,
  next
) {
  try {
    const filters = parseInput(
      listPaymentsSchema,
      req.query
    );

    const data =
      await adminPaymentService.listPayments(
        filters
      );

    return sendSuccess(
      res,
      "Platform payments fetched successfully.",
      data
    );
  } catch (error) {
    return handleError(
      error,
      res,
      next
    );
  }
}

// ============================================
// PAYMENT DETAILS
// ============================================

async function getPaymentDetails(
  req,
  res,
  next
) {
  try {
    const { paymentId } = parseInput(
      paymentIdSchema,
      req.params
    );

    const data =
      await adminPaymentService.getPaymentDetails(
        paymentId
      );

    return sendSuccess(
      res,
      "Payment details fetched successfully.",
      data
    );
  } catch (error) {
    return handleError(
      error,
      res,
      next
    );
  }
}

// ============================================
// LIST PLATFORM REFUNDS
// ============================================

async function listRefunds(
  req,
  res,
  next
) {
  try {
    const filters = parseInput(
      listRefundsSchema,
      req.query
    );

    const data =
      await adminPaymentService.listRefunds(
        filters
      );

    return sendSuccess(
      res,

      "Platform refunds fetched successfully.",

      data
    );
  } catch (error) {
    return handleError(
      error,
      res,
      next
    );
  }
}

// ============================================
// REFUND DETAILS
// ============================================

async function getRefundDetails(
  req,
  res,
  next
) {
  try {
    const { refundId } = parseInput(
      refundIdSchema,
      req.params
    );

    const data =
      await adminPaymentService.getRefundDetails(
        refundId
      );

    return sendSuccess(
      res,

      "Refund details fetched successfully.",

      data
    );
  } catch (error) {
    return handleError(
      error,
      res,
      next
    );
  }
}



// ============================================
// PLATFORM INVOICE LIST
// ============================================

async function listInvoices(
  req,
  res,
  next
) {
  try {
    const filters = parseInput(
      listInvoicesSchema,

      req.query
    );

    const data =
      await adminPaymentService.listInvoices(
        filters
      );

    return sendSuccess(
      res,

      "Platform invoices fetched successfully.",

      data
    );
  } catch (error) {
    return handleError(
      error,

      res,

      next
    );
  }
}

// ============================================
// PLATFORM INVOICE DETAILS
// ============================================

async function getInvoiceDetails(
  req,
  res,
  next
) {
  try {
    const { invoiceId } = parseInput(
      invoiceIdSchema,

      req.params
    );

    const data =
      await adminPaymentService.getInvoiceDetails(
        invoiceId
      );

    return sendSuccess(
      res,

      "Invoice details fetched successfully.",

      data
    );
  } catch (error) {
    return handleError(
      error,

      res,

      next
    );
  }
}

// ============================================
// PLATFORM INVOICE PDF DOWNLOAD
// ============================================

async function downloadInvoice(
  req,
  res,
  next
) {
  try {
    const { invoiceId } = parseInput(
      invoiceIdSchema,

      req.params
    );

    const invoice =
      await adminPaymentService.getInvoiceDetails(
        invoiceId
      );

    // Prevent sensitive invoices from
    // being stored by shared caches.

    res.setHeader(
      "Cache-Control",

      "private, no-store"
    );

    res.setHeader(
      "X-Content-Type-Options",

      "nosniff"
    );

    // Reuse the existing Equilx
    // invoice PDF generator.

    const doc = generateInvoicePdf(
      invoice,

      res
    );

    doc.on("error", (error) => {
      if (res.headersSent) {
        return res.destroy(error);
      }

      res.removeHeader("Content-Type");
      res.removeHeader("Content-Disposition");

      return next(error);
    });

    return;
  } catch (error) {
    if (res.headersSent) {
      return res.destroy(error);
    }

    res.removeHeader("Content-Type");
    res.removeHeader("Content-Disposition");

    return handleError(
      error,

      res,

      next
    );
  }
}
// ============================================
// EXPORTS
// ============================================

module.exports = {
  listPayments,

  getPaymentDetails,

  listRefunds,

  getRefundDetails,

  listInvoices,

  getInvoiceDetails,

  downloadInvoice,
};