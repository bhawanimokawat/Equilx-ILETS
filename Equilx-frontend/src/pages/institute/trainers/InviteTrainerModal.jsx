import { useState } from "react";
import { X, UserPlus, RefreshCw } from "lucide-react";

export function InviteTrainerModal({ onClose, onInvite, submitting }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const submit = async (event) => {
    event.preventDefault();

    const trainer = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
    };

    if (!trainer.name || !trainer.email || !trainer.phone) {
      return;
    }

    await onInvite(trainer);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <form
        onSubmit={submit}
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl dark:border dark:border-[#3B3441] dark:bg-[#211E27]"
      >
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#10265F] dark:text-white">
              Invite Trainer
            </h2>

            <p className="mt-1 text-sm text-slate-500 dark:text-[#B0A5BD]">
              Send an invitation to a new trainer to join your institute.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            disabled={submitting}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#302B36]"
          >
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="trainer-name"
              className="mb-1.5 block text-sm font-medium text-[#10265F] dark:text-slate-200"
            >
              Trainer Name
            </label>

            <input
              id="trainer-name"
              name="name"
              type="text"
              required
              minLength={1}
              maxLength={120}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Enter trainer's full name"
              autoComplete="name"
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-pink-400 dark:border-[#3B3441] dark:bg-[#19171E] dark:text-white dark:placeholder:text-[#91899B]"
            />
          </div>

          <div>
            <label
              htmlFor="trainer-email"
              className="mb-1.5 block text-sm font-medium text-[#10265F] dark:text-slate-200"
            >
              Email Address
            </label>

            <input
              id="trainer-email"
              name="email"
              type="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="trainer@example.com"
              autoComplete="email"
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-pink-400 dark:border-[#3B3441] dark:bg-[#19171E] dark:text-white dark:placeholder:text-[#91899B]"
            />
          </div>

          <div>
            <label
              htmlFor="trainer-phone"
              className="mb-1.5 block text-sm font-medium text-[#10265F] dark:text-slate-200"
            >
              Mobile Number
            </label>

            <input
              id="trainer-phone"
              name="phone"
              type="tel"
              required
              minLength={7}
              maxLength={20}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="+91 9876543210"
              autoComplete="tel"
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-pink-400 dark:border-[#3B3441] dark:bg-[#19171E] dark:text-white dark:placeholder:text-[#91899B]"
            />
          </div>

          <div className="rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
            An invitation email will be sent to the trainer. They can use the
            secure invitation link to create their account and set their
            password. The invitation expires after 7 days.
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-[#3B3441] dark:text-slate-300 dark:hover:bg-[#302B36]"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={
              submitting ||
              !name.trim() ||
              !email.trim() ||
              !phone.trim()
            }
            className="flex items-center gap-2 rounded-xl bg-[#FF2454] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <RefreshCw size={15} className="animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <UserPlus size={16} />
                Send Invitation
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

