import { input } from "./styles.js";

export function Select({
  label,
  value,
  onChange,
  items,
  loading,
  disabled
}) {

  return (
    <label className="block space-y-1 text-sm font-semibold">

      {label}

      <select
        className={input}
        value={value}
        onChange={event => onChange(event.target.value)}
        disabled={loading || disabled}
      >
        <option value="">
          {loading
            ? "Loading..."
            : "Select " + label.toLowerCase()}
        </option>

        {items.map(item => (
          <option key={item.id} value={item.id}>
            {item.title || "Version " + item.version}
          </option>
        ))}

      </select>
    </label>
  );
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
  rows = 3
}) {

  return (
    <label className="block space-y-1 text-sm font-semibold">

      {label}

      <textarea
        className={input}
        rows={rows}
        value={value}
        placeholder={placeholder}
        onChange={event => onChange(event.target.value)}
      />

    </label>
  );
}

