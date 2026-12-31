import { useState } from "react";
import { X, RefreshCw } from "lucide-react";

export function AddStudentModal({ onClose, onAdd, saving }) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
  });

  const update = (event) => {
    setForm((previous) => ({
      ...previous,
      [event.target.name]: event.target.value,
    }));
  };

  const submit = async (event) => {
    event.preventDefault();

    if (!form.email.trim()) return;

    const result = await onAdd({
      email: form.email.trim(),
      ...(form.name.trim() ? { name: form.name.trim() } : {}),
      ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
    });

    if (result) onClose();
  };

  const inputClass =
    "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#10265F] outline-none focus:border-pink-400 dark:border-[#3B3441] dark:bg-[#19171E] dark:text-white dark:placeholder:text-[#91899B]";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <form
        onSubmit={submit}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl transition-colors duration-300 dark:border dark:border-[#3B3441] dark:bg-[#211E27]"
      >
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#10265F] dark:text-white">
              Invite Student
            </h2>

            <p className="mt-1 text-sm text-slate-500 dark:text-[#B0A5BD]">
              An invitation link will be sent to the student's email.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-[#B0A5BD] dark:hover:bg-[#302A36]"
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          {[
            { label: "Full Name", name: "name", type: "text", required: false },
            { label: "Email Address", name: "email", type: "email", required: true },
            { label: "Phone Number", name: "phone", type: "tel", required: false },
          ].map((field) => (
            <label key={field.name} className="block">
              <span className="mb-1.5 block text-sm font-medium text-[#10265F] dark:text-[#E8E1ED]">
                {field.label}
                {field.required ? " *" : ""}
              </span>

              <input
                required={field.required}
                type={field.type}
                name={field.name}
                value={form[field.name]}
                onChange={update}
                placeholder={`Enter ${field.label.toLowerCase()}`}
                className={inputClass}
              />
            </label>
          ))}
        </div>

        <div className="mt-4 rounded-xl bg-blue-50 px-4 py-3 text-xs leading-5 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
          Students invited by an Institute Admin can join directly. Invitations
          sent by trainers require Institute Admin approval after acceptance.
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-[#3B3441] dark:text-[#B0A5BD] dark:hover:bg-[#302A36]"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 rounded-xl bg-[#FF2454] px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving && <RefreshCw size={15} className="animate-spin" />}
            {saving ? "Sending..." : "Send Invitation"}
          </button>
        </div>
      </form>
    </div>
  );
}

// Main Students Page
