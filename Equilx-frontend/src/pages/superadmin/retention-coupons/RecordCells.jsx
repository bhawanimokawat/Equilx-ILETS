import { Ticket, Receipt, Database, ShieldCheck, Trash2 } from "lucide-react";
import { headingClass, mutedClass } from "./styles.js";
import { humanize, count, money, dateLabel, discountLabel } from "./utils.js";

// ==================================================
// TABLE DISPLAY COMPONENTS
// ==================================================

export function CellTitle({
  title,
  subtitle,
  icon: Icon,
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      {Icon && (
        <div className="shrink-0 rounded-lg bg-rose-50 p-2 text-[#FF2454] dark:bg-rose-950/30">
          <Icon size={17} />
        </div>
      )}

      <div className="min-w-0">
        <p className={`max-w-[190px] break-words text-xs ${headingClass}`}>
          {title}
        </p>

        {subtitle && (
          <p
            title={String(subtitle)}
            className={`mt-1 max-w-[180px] truncate text-[10px] ${mutedClass}`}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}

export function TableCell({
  children,
  bold = false,
}) {
  return (
    <td
      className={`
        px-4 py-4 text-xs
        ${
          bold
            ? headingClass
            : mutedClass
        }
      `}
    >
      {children}
    </td>
  );
}

// ==================================================
// TABLE ROW CONTENT
// ==================================================

export function RecordCells({
  type,
  row,
}) {
  if (type === "coupons") {
    return (
      <>
        <TableCell>
          <CellTitle
            title={row.code}
            subtitle={row.name}
            icon={Ticket}
          />
        </TableCell>

        <TableCell bold>
          <p className="text-base text-[#FF2454]">
            {discountLabel(row)}
          </p>

          <p className={`mt-1 text-[10px] font-normal ${mutedClass}`}>
            {humanize(row.discountType)}
          </p>
        </TableCell>

        <TableCell>
          <p>
            {row.applicableOwnerType
              ? humanize(row.applicableOwnerType)
              : "All Customers"}
          </p>

          <p className="mt-1 max-w-[160px] break-words text-[10px]">
            {row.applicablePlanCodes?.length
              ? row.applicablePlanCodes
                  .map(humanize)
                  .join(", ")
              : "All Plan Codes"}
          </p>
        </TableCell>

        <TableCell>
          <span className={headingClass}>
            {count(row.redemptionCount)}
          </span>

          {" / "}

          {row.maxRedemptions ?? "Unlimited"}
        </TableCell>

        <TableCell>
          <p className="whitespace-nowrap">
            {dateLabel(row.startsAt)}
          </p>

          <p className="mt-1 whitespace-nowrap text-[10px]">
            {row.expiresAt
              ? dateLabel(row.expiresAt)
              : "No expiry"}
          </p>
        </TableCell>
      </>
    );
  }

  if (type === "redemptions") {
    return (
      <>
        <TableCell>
          <CellTitle
            title={row.id.slice(0, 12)}
            subtitle={row.id}
            icon={Receipt}
          />
        </TableCell>

        <TableCell>
          <p className="max-w-[130px] break-all">
            {row.userId ||
              row.instituteId ||
              "—"}
          </p>
        </TableCell>

        <TableCell bold>
          {money(
            row.originalAmount,
            row.currency
          )}
        </TableCell>

        <TableCell>
          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
            {money(
              row.discountAmount,
              row.currency
            )}
          </span>
        </TableCell>

        <TableCell bold>
          {money(
            row.finalAmount,
            row.currency
          )}
        </TableCell>

        <TableCell>
          {dateLabel(row.reservedAt)}
        </TableCell>
      </>
    );
  }

  if (type === "jobs") {
    return (
      <>
        <TableCell>
          <CellTitle
            title={humanize(row.jobType)}
            subtitle={row.id}
            icon={Database}
          />
        </TableCell>

        <TableCell bold>
          {count(row.recordsScanned)}
        </TableCell>

        <TableCell>
          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
            {count(row.recordsDeleted)}
          </span>
        </TableCell>

        <TableCell>
          {count(row.recordsSkipped)}
        </TableCell>

        <TableCell>
          <span
            className={
              row.errorCount > 0
                ? "font-semibold text-rose-500"
                : mutedClass
            }
          >
            {count(row.errorCount)}
          </span>
        </TableCell>

        <TableCell>
          {dateLabel(row.startedAt)}
        </TableCell>
      </>
    );
  }

  if (type === "holds") {
    return (
      <>
        <TableCell>
          <CellTitle
            title={humanize(row.scope)}
            subtitle={row.id}
            icon={ShieldCheck}
          />
        </TableCell>

        <TableCell>
          <p className="max-w-[150px] break-all">
            {row.targetId ||
              row.dataCategory ||
              "—"}
          </p>

          {row.targetId && row.dataCategory && (
            <p className="mt-1 text-[10px]">
              {row.dataCategory}
            </p>
          )}
        </TableCell>

        <TableCell>
          <p className="max-w-[160px] break-words">
            {row.reasonCode || "—"}
          </p>
        </TableCell>

        <TableCell>
          {dateLabel(row.placedAt)}
        </TableCell>

        <TableCell>
          {row.expiresAt
            ? dateLabel(row.expiresAt)
            : "No fixed expiry"}
        </TableCell>
      </>
    );
  }

  return (
    <>
      <TableCell>
        <CellTitle
          title={`${humanize(row.targetType)} Deletion`}
          subtitle={row.id}
          icon={Trash2}
        />
      </TableCell>

      <TableCell>
        <p className="max-w-[140px] break-all">
          {row.targetId}
        </p>
      </TableCell>

      <TableCell>
        <p className="max-w-[160px] break-words">
          {row.reasonCode || "—"}
        </p>
      </TableCell>

      <TableCell>
        {dateLabel(row.requestedAt)}
      </TableCell>

      <TableCell>
        {dateLabel(row.scheduledFor)}
      </TableCell>
    </>
  );
}
