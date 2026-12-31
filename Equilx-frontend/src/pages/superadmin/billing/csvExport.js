

// ==================================================
// CSV EXPORT HELPERS
// ==================================================

export function csvCell(value) {
  let text = String(value ?? "");

  // Prevent spreadsheet formula execution.

  if (
    /^[\s]*[=+\-@]/.test(text) ||
    /^[\t\r\n]/.test(text)
  ) {
    text = `'${text}`;
  }

  return `"${text.replaceAll('"', '""')}"`;
}

export function exportCSV(rows, filename) {
  const csv = rows
    .map((row) =>
      row.map(csvCell).join(",")
    )
    .join("\r\n");

  const blob = new Blob(
    ["\uFEFF", csv],

    {
      type: "text/csv;charset=utf-8;",
    }
  );

  const url =
    URL.createObjectURL(blob);

  const link =
    document.createElement("a");

  try {
    link.href = url;

    link.download = filename;

    document.body.appendChild(link);

    link.click();
  } finally {
    link.remove();

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 30000);
  }
}
