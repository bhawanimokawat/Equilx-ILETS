const { prisma: db } = require("./config/database");
const api = require("./config/razorpay");

const web = require(
  "./modules/payments/services/payment-webhook.service"
);

const { activateSuccessfulPayment } = require(
  "./modules/payments/services/payment-activation.service"
);

const { publishSubscriptionNotification: subNote } = require(
  "./modules/notifications/services/billing-notification.service"
);

const { publishPaymentNotification: payNote } = require(
  "./modules/notifications/services/payment-notification.service"
);

const {release}=require("./phase1-coupon");
const couponCheckout=require("./modules/payments/services/coupon-checkout.service");
const cursors={};

async function batch(key, model, where, fn) {
  const rows = await db[model].findMany({
    where: {
      AND: [
        where,
        cursors[key]
          ? { id: { gt: cursors[key] } }
          : {}
      ]
    },
    orderBy: { id: "asc" },
    take: 30
  });

  for (const row of rows) {
    try {
      await fn(row);
    } catch (error) {
      console.error(
        "[BILLING]",
        key,
        row.id,
        error.code || "RETRY_REQUIRED"
      );
    }
  }

  cursors[key] = rows.length === 30
    ? rows.at(-1).id
    : null;
}

async function close(tx, id, status, now) {
  const changed = await tx.subscription.updateMany({
    where: {
      id,
      status,
      ...(status === "ACTIVE"
        ? { endsAt: { lte: now } }
        : {})
    },
    data: { status: "EXPIRED" }
  });

  if (changed.count) {
    await tx.subscriptionChange.create({
      data: {
        subscriptionId: id,
        changeType: "EXPIRED",
        previousStatus: status,
        newStatus: "EXPIRED"
      }
    });
  }

  return changed.count;
}

async function order(p) {
  if (!p.providerOrderId) {
    const receipt = "pay_" + p.id.replace(/-/g, "");

    const response = await api.orders.all({
      receipt,
      count: 2
    });

    const o = response.items?.[0];

    if (
      response.items?.length !== 1 ||
      o.receipt !== receipt ||
      o.notes?.paymentId !== p.id ||
      o.notes?.subscriptionId !== p.subscriptionId ||
      o.currency !== p.currency ||
      !p.amountInclGst.mul(100).eq(o.amount)
    ) {
      throw Error("ORDER_ID_REQUIRES_REVIEW");
    }

    p = await db.payment.update({
      where: {
        id: p.id,
        providerOrderId: null,
        status: p.status
      },
      data: {
        providerOrderId: o.id
      }
    });
  }

  const list = await api.orders.fetchPayments(
    p.providerOrderId
  );

  const rows = list.items;

  if (
    !Array.isArray(rows) ||
    rows.length !== list.count ||
    !rows.every(x => web.validatePaymentDetails(p, x))
  ) {
    throw Error("ORDER_MISMATCH");
  }

  const captured = rows.filter(
    x => x.status === "captured"
  );

  if (captured.length) {
    if (
      captured.length !== 1 ||
      captured[0].amount_refunded !== 0 ||
      rows.some(x => x.status === "refunded")
    ) {
      throw Error("CAPTURE_REQUIRES_REVIEW");
    }

    return activateSuccessfulPayment({
      paymentId: p.id,
      providerPaymentId: captured[0].id,
      allowExpiredRecovery: true
    });
  }

  if (
    !p.expiresAt ||
    p.expiresAt > new Date() ||
    p.status === "EXPIRED" ||
    p.providerPaymentId ||
    !rows.every(x => x.status === "failed")
  ) {
    return;
  }

  const changed = await db.$transaction(async tx => {
    const r = await tx.payment.updateMany({
      where: {
        id: p.id,
        status: p.status,
        providerPaymentId: null,
        providerOrderId: p.providerOrderId,
        expiresAt: { lte: new Date() }
      },
      data: {
        status: "EXPIRED",
        failureCode: "PAYMENT_TIMEOUT"
      }
    });

    if (!r.count) return false;

    const other = await tx.payment.count({
      where: {
        subscriptionId: p.subscriptionId,
        status: {
          in: [
            "CREATED",
            "PENDING",
            "SUCCEEDED",
            "PARTIALLY_REFUNDED"
          ]
        }
      }
    });

    if (!other) {
      await close(
        tx,
        p.subscriptionId,
        "PENDING_PAYMENT",
        new Date()
      );
    }

    return true;
  });

  if (changed) {
    await payNote({
      paymentId: p.id,
      status: "EXPIRED"
    });
  }
}

async function refund(r) {
  let x;

  if (r.providerRefundId) {
    x = await api.refunds.fetch(r.providerRefundId);
  } else {
    const p = await db.payment.findUniqueOrThrow({
      where: { id: r.paymentId }
    });

    if (!p.providerPaymentId) {
      throw Error("REFUND_ID_REQUIRES_REVIEW");
    }

    const found = [];

    for (let skip = 0; ; skip += 100) {
      if (skip > 10000) {
        throw Error("REFUND_SCAN_LIMIT");
      }

      const page = await api.payments.fetchMultipleRefund(
        p.providerPaymentId,
        { count: 100, skip }
      );

      if (!Array.isArray(page.items)) {
        throw Error("REFUND_SCAN_FAILED");
      }

      found.push(
        ...page.items.filter(
          v => v.notes?.refundId === r.id
        )
      );

      if (page.items.length < 100) break;
    }

    if (found.length !== 1) {
      throw Error("REFUND_ID_REQUIRES_REVIEW");
    }

    x = found[0];
  }

  if (
    !x.id ||
    (r.providerRefundId && x.id !== r.providerRefundId) ||
    x.currency !== r.currency ||
    !r.amount.mul(100).eq(x.amount) ||
    !["processed", "failed", "pending"].includes(x.status)
  ) {
    throw Error("REFUND_MISMATCH");
  }

  if (x.status === "pending" && r.providerRefundId) {
    return;
  }

  return web.processRefundEvent({
    reconciledRefundId: r.id,
    webhookEvent: {
      eventType:
        "refund." +
        (x.status === "pending" ? "created" : x.status)
    },
    entity: x
  });
}

async function billing() {
  await batch(
    "payment",
    "payment",
    {
      status: {
        in: ["CREATED", "PENDING", "FAILED", "EXPIRED"]
      }
    },
    order
  );

  await batch(
    "refund",
    "paymentRefund",
    { status: "PENDING" },
    refund
  );

  await batch(
    "subscription",
    "subscription",
    {
      status: "ACTIVE",
      endsAt: { lte: new Date() }
    },
    async s => {
      const count = await db.$transaction(
        tx => close(tx, s.id, "ACTIVE", new Date())
      );

      if (count) {
        await subNote({
          subscriptionId: s.id,
          event: "EXPIRED"
        });
      }
    }
  );

  await batch("coupon","couponRedemption",{
    status:"RESERVED",
    paymentId:{not:null}
  },async r=>{

    const p=await db.payment.findUnique({
      where:{id:r.paymentId}
    });

    if(
      p?.status==="SUCCEEDED" &&
      p.subscriptionId===r.subscriptionId
    ){
      await db.$transaction(async tx=>{

        await tx.$queryRaw`
          SELECT id FROM "Payment"
          WHERE id=${p.id}::uuid
          FOR UPDATE
        `;

        const current=await tx.payment.findUnique({
          where:{id:p.id}
        });

        if(current.status==="SUCCEEDED"){
          await couponCheckout.applyRedemption(tx,p.id);
        }
      });
    }else if(
      r.reservationExpiresAt &&
      r.reservationExpiresAt<=new Date()
    ){
      await release(r);
    }
  });
}

let timer;
let running;

function start() {
  if (timer) return;

  const tick = () => {
    if (!running) {
      running = billing()
        .catch(e => console.error(
          "[BILLING]",
          e.code || "FAILED"
        ))
        .finally(() => {
          running = null;
        });
    }
  };

  timer = setInterval(tick, 60000);
  tick();

  console.log("[PHASE 1 BILLING] Started");
}

async function stop() {
  clearInterval(timer);
  timer = null;
  await running;
}

module.exports = { start, stop, billing };
