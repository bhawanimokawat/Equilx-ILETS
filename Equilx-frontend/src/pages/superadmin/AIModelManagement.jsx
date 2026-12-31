import React, {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Cpu,
  DollarSign,
  GitBranch,
  Plus,
  Save,
  Trash2,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

import aiAdminService from "../../services/super-admin/aiAdmin.service.js";

const purposes = [
  "WRITING",
  "SPEAKING",
  "TRANSCRIPTION",
];

const card =
  "rounded-2xl border border-[#E5E7EB] bg-white p-5 transition-all duration-300 hover:shadow-[0_8px_30px_rgba(255,36,84,0.08)] dark:border-[#3B3441] dark:bg-[#211E27]";

const input =
  "w-full rounded-xl border border-[#DCE1EA] bg-white px-4 py-3 text-sm text-[#172033] outline-none focus:border-[#10265F] disabled:opacity-50 dark:border-[#3B3441] dark:bg-[#19171E] dark:text-white dark:focus:border-[#FF2454]";

const primary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-[#10265F] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#19377F] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#FF2454] dark:hover:bg-[#E51E49]";

const secondary =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE1EA] px-4 py-2.5 text-sm font-semibold text-[#344054] transition hover:border-[#FF2454] hover:text-[#FF2454] disabled:opacity-50 dark:border-[#3B3441] dark:text-gray-200";

const heading =
  "text-lg font-bold text-[#172033] dark:text-white";

const muted =
  "text-sm text-gray-500 dark:text-gray-400";

function errorMessage(error) {
  return (
    error?.response?.data?.error?.message ||
    error?.response?.data?.message ||
    error?.message ||
    "Unable to complete request."
  );
}

function Field({ title, children }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold text-[#344054] dark:text-gray-200">
        {title}
      </span>
      {children}
    </label>
  );
}

function priceForm(data) {
  return {
    inputPricePerMillion:
      data.inputPricePerMillion == null
        ? ""
        : String(data.inputPricePerMillion),

    outputPricePerMillion:
      data.outputPricePerMillion == null
        ? ""
        : String(data.outputPricePerMillion),

    pricingCurrency: data.pricingCurrency,
  };
}

function priorityValue(value) {
  const parsed = Number(value);

  if (
    String(value).trim() === "" ||
    !Number.isInteger(parsed) ||
    parsed < 0 ||
    parsed > 2147483647
  ) {
    throw new Error(
      "Priority must be a non-negative integer within the supported range."
    );
  }

  return parsed;
}

function validatePrice(value) {
  const text = String(value).trim();

  if (
    !/^\d+(\.\d{1,6})?$/.test(text) ||
    Number(text) > 99999999.999999
  ) {
    throw new Error(
      "Enter a non-negative price with up to six decimal places."
    );
  }

  return text;
}

function RouteRow({
  route,
  disabled,
  protectedRoute,
  onSave,
  onDelete,
}) {
  const [priority, setPriority] = useState(
    String(route.priority)
  );

  const [enabled, setEnabled] = useState(
    route.isEnabled
  );

  const changed =
    String(route.priority) !== priority ||
    route.isEnabled !== enabled;

  const invalidPriority =
    priority.trim() === "" ||
    !Number.isInteger(Number(priority)) ||
    Number(priority) < 0 ||
    Number(priority) > 2147483647;

  const mustKeepEnabled =
    protectedRoute && route.isEnabled;

  return (
    <tr className="border-b border-gray-100 transition hover:bg-rose-50/50 dark:border-[#3B3441] dark:hover:bg-[#302B36]">

      <td className="p-3">
        <p className="font-semibold text-[#172033] dark:text-white">
          {route.modelName}
        </p>

        <p className="text-xs text-gray-500">
          {route.provider}
          {" ? "}
          {route.modelActive ? "Active model" : "Inactive model"}
        </p>
      </td>

      <td className={"p-3 " + muted}>
        {route.purpose}
      </td>

      <td className="p-3">
        <input
          aria-label={"Priority for " + route.modelName + " " + route.purpose}
          type="number"
          min="0"
          max="2147483647"
          step="1"
          value={priority}
          disabled={disabled}
          onChange={(event) => setPriority(event.target.value)}
          className={input + " max-w-28"}
        />
      </td>

      <td className="p-3">
        <select
          aria-label={"Status for " + route.modelName + " " + route.purpose}
          value={enabled ? "true" : "false"}
          disabled={disabled}
          onChange={(event) => setEnabled(event.target.value === "true")}
          className={input}
        >
          <option
            value="true"
            disabled={!route.modelActive && !route.isEnabled}
          >
            Enabled
          </option>

          <option
            value="false"
            disabled={mustKeepEnabled}
          >
            Disabled
          </option>
        </select>

        {mustKeepEnabled && (
          <p className="mt-1 text-xs text-amber-600">
            Last enabled route
          </p>
        )}
      </td>

      <td className="p-3">
        <div className="flex gap-2">

          <button
            type="button"
            className={secondary}
            disabled={
              disabled ||
              !changed ||
              invalidPriority ||
              (mustKeepEnabled && !enabled) ||
              (!route.modelActive && enabled && !route.isEnabled)
            }
            onClick={() =>
              onSave(route, {
                priority: Number(priority),
                isEnabled: enabled,
              })
            }
          >
            <Save size={15} />
            Save
          </button>

          <button
            type="button"
            aria-label={"Delete route " + route.purpose}
            className="rounded-xl border border-red-200 p-2.5 text-red-600 transition hover:bg-red-50 disabled:opacity-40 dark:border-red-900/50 dark:hover:bg-red-900/10"
            disabled={disabled || mustKeepEnabled}
            onClick={() => onDelete(route)}
          >
            <Trash2 size={16} />
          </button>

        </div>
      </td>

    </tr>
  );
}

export default function AIModelManagement({
  models,
  reloadModels,
  parentLoading,
}) {
  const [busy, setBusy] = useState(false);
  const actionLock = useRef(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [newModel, setNewModel] = useState({
    provider: "gemini",
    modelName: "",
    version: "",
  });

  const [selectedModel, setSelectedModel] = useState("");
  const [pricing, setPricing] = useState(null);
  const [prices, setPrices] = useState(null);

  const [pricingLoading, setPricingLoading] = useState(false);
  const [pricingError, setPricingError] = useState("");
  const [pricingRefresh, setPricingRefresh] = useState(0);

  const [newRoute, setNewRoute] = useState({
    aiModelId: "",
    purpose: "WRITING",
    priority: "0",
  });

  const disabled = busy || parentLoading;

  const activeModels = models.filter(
    (model) =>
      model.isActive &&
      model.provider === "gemini"
  );

  const routes = models.flatMap((model) =>
    (model.routes || []).map((route) => ({
      ...route,
      modelName: model.name || model.modelName,
      provider: model.provider,
      modelActive: model.isActive,
    }))
  );

  useEffect(() => {
    if (!selectedModel) {
      setPricing(null);
      setPrices(null);
      setPricingLoading(false);
      return;
    }

    const controller = new AbortController();

    setPricingLoading(true);
    setPricingError("");
    setPricing(null);
    setPrices(null);

    aiAdminService
      .getModelPricing(selectedModel, controller.signal)
      .then((response) => {
        if (!controller.signal.aborted) {
          const data = response.data;
          setPricing(data);
          setPrices(priceForm(data));
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setPricingError(errorMessage(err));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setPricingLoading(false);
        }
      });

    return () => controller.abort();
  }, [selectedModel, pricingRefresh]);

  async function execute(request, success, after) {
    if (actionLock.current || parentLoading) return;

    actionLock.current = true;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const response = await request();

      if (after) after(response);

      setMessage(success);

      try {
        await reloadModels();
      } catch {
        setError(
          "Change saved, but the model list could not refresh. Refresh the page before making another change."
        );
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  }

  async function createModel(event) {
    event.preventDefault();

    const modelName = newModel.modelName.trim();

    if (!modelName) return;

    await execute(
      () =>
        aiAdminService.createModel({
          provider: "gemini",
          modelName,
          version: newModel.version.trim() || null,
        }),
      "AI model registered successfully.",
      () =>
        setNewModel({
          provider: "gemini",
          modelName: "",
          version: "",
        })
    );
  }

  async function savePricing(event) {
    event.preventDefault();

    if (!selectedModel || !prices || pricingLoading) return;

    let payload;

    try {
      payload = {
        inputPricePerMillion:
          validatePrice(prices.inputPricePerMillion),

        outputPricePerMillion:
          validatePrice(prices.outputPricePerMillion),

        pricingCurrency:
          prices.pricingCurrency.trim().toUpperCase(),
      };

      if (!/^[A-Z]{3}$/.test(payload.pricingCurrency)) {
        throw new Error(
          "Enter a three-letter currency code."
        );
      }
    } catch (err) {
      setError(errorMessage(err));
      return;
    }

    await execute(
      () =>
        aiAdminService.updateModelPricing(
          selectedModel,
          payload
        ),
      "Model pricing saved successfully.",
      (response) => {
        setPricing(response.data);
        setPrices(priceForm(response.data));
      }
    );
  }

  async function resetPricing() {
    if (!selectedModel || !pricing) return;

    if (!window.confirm(
      "Remove configured input and output prices from this model?"
    )) {
      return;
    }

    await execute(
      () =>
        aiAdminService.updateModelPricing(
          selectedModel,
          {
            inputPricePerMillion: null,
            outputPricePerMillion: null,
          }
        ),
      "Model pricing removed.",
      (response) => {
        setPricing(response.data);
        setPrices(priceForm(response.data));
      }
    );
  }

  async function createRoute(event) {
    event.preventDefault();

    let priority;

    try {
      priority = priorityValue(newRoute.priority);

      if (!activeModels.some(
        (model) => model.id === newRoute.aiModelId
      )) {
        throw new Error("Select an active Gemini model.");
      }

      if (routes.some(
        (route) =>
          route.aiModelId === newRoute.aiModelId &&
          route.purpose === newRoute.purpose
      )) {
        throw new Error(
          "A route already exists for this model and purpose."
        );
      }
    } catch (err) {
      setError(errorMessage(err));
      return;
    }

    if (!window.confirm(
      "Create this model route? Routing changes can affect future AI evaluations."
    )) {
      return;
    }

    await execute(
      () =>
        aiAdminService.createRoute({
          aiModelId: newRoute.aiModelId,
          purpose: newRoute.purpose,
          priority,
        }),
      "AI model route created successfully.",
      () =>
        setNewRoute({
          aiModelId: "",
          purpose: "WRITING",
          priority: "0",
        })
    );
  }

  function isProtectedRoute(route) {
    if (!route.isEnabled) return false;

    const alternatives = routes.filter(
      (item) =>
        item.id !== route.id &&
        item.purpose === route.purpose &&
        item.isEnabled &&
        item.modelActive &&
        item.provider === route.provider
    );

    return alternatives.length === 0;
  }

  async function updateRoute(route, values) {
    if (
      isProtectedRoute(route) &&
      !values.isEnabled
    ) {
      setError("Cannot disable the last enabled route.");
      return;
    }

    if (!window.confirm("Save these AI routing changes?")) {
      return;
    }

    await execute(
      () =>
        aiAdminService.updateRoute(route.id, values),
      "AI route updated successfully."
    );
  }

  async function deleteRoute(route) {
    if (isProtectedRoute(route)) {
      setError("Cannot delete the last enabled route.");
      return;
    }

    if (!window.confirm(
      "Delete the " + route.purpose +
      " route for " + route.modelName + "?"
    )) {
      return;
    }

    await execute(
      () => aiAdminService.deleteRoute(route.id),
      "AI model route deleted successfully."
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-6 dark:bg-[#17151B]">

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/10 dark:text-red-400">
          <AlertCircle size={19} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {message && (
        <div role="status" className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700 dark:border-green-900/40 dark:bg-green-900/10 dark:text-green-400">
          <CheckCircle2 size={19} />
          <span>{message}</span>
        </div>
      )}

      {busy && (
        <div className={"flex items-center gap-2 " + muted}>
          <LoaderCircle size={16} className="animate-spin" />
          Saving changes...
        </div>
      )}

      <div className={card}>
        <div className="mb-5 flex items-center gap-3">
          <Cpu size={23} className="text-[#FF2454]" />
          <h2 className={heading}>Register AI Model</h2>
        </div>

        <form onSubmit={createModel} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">

            <Field title="Provider">
              <input
                value="gemini"
                readOnly
                className={input}
              />
            </Field>

            <Field title="Model Name">
              <input
                required
                value={newModel.modelName}
                disabled={disabled}
                placeholder="Enter Gemini model ID"
                className={input}
                onChange={(event) =>
                  setNewModel((previous) => ({
                    ...previous,
                    modelName: event.target.value,
                  }))
                }
              />
            </Field>

            <Field title="Version (optional)">
              <input
                value={newModel.version}
                disabled={disabled}
                className={input}
                onChange={(event) =>
                  setNewModel((previous) => ({
                    ...previous,
                    version: event.target.value,
                  }))
                }
              />
            </Field>

          </div>

          <p className="text-xs text-amber-600">
            Registration does not add models to the server-side
            execution allowlist.
          </p>

          <button
            type="submit"
            disabled={disabled || !newModel.modelName.trim()}
            className={primary}
          >
            <Plus size={17} />
            Register Model
          </button>

        </form>
      </div>

      <div className={card}>
        <div className="mb-5 flex items-center gap-3">
          <DollarSign size={23} className="text-[#FF2454]" />
          <h2 className={heading}>Model Token Pricing</h2>
        </div>

        <Field title="Select Model">
          <select
            value={selectedModel}
            disabled={disabled}
            className={input}
            onChange={(event) => {
              setPricing(null);
              setPrices(null);
              setSelectedModel(event.target.value);
            }}
          >
            <option value="">Select an AI model</option>

            {models.map((model) => (
              <option key={model.id} value={model.id}>
                {model.name || model.modelName}
                {" ? "}
                {model.provider}
                {model.version ? " ? " + model.version : ""}
              </option>
            ))}
          </select>
        </Field>

        {pricingLoading ? (

          <div className="flex items-center gap-2 py-8 text-sm text-gray-500">
            <LoaderCircle size={18} className="animate-spin" />
            Loading model pricing...
          </div>

        ) : pricingError ? (

          <div className="mt-4 space-y-3">
            <p className="text-sm text-red-600">
              {pricingError}
            </p>

            <button
              type="button"
              className={secondary}
              disabled={disabled}
              onClick={() => setPricingRefresh((value) => value + 1)}
            >
              Retry
            </button>
          </div>

        ) : pricing && prices ? (

          <form onSubmit={savePricing} className="mt-5 space-y-5">

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className={
                "rounded-full px-3 py-1 text-xs font-semibold " +
                (pricing.pricingConfigured
                  ? "bg-green-100 text-green-700"
                  : "bg-amber-100 text-amber-700")
              }>
                {pricing.pricingConfigured
                  ? "Pricing Configured"
                  : "Pricing Not Configured"}
              </span>

              <button
                type="button"
                disabled={disabled}
                className={secondary}
                onClick={() => setPricingRefresh((value) => value + 1)}
              >
                <RefreshCw size={15} />
                Refresh Pricing
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-3">

              <Field title="Input Price / 1M Tokens">
                <input
                  required
                  type="text"
                  inputMode="decimal"
                  value={prices.inputPricePerMillion}
                  disabled={disabled}
                  placeholder="Enter input price"
                  className={input}
                  onChange={(event) =>
                    setPrices((previous) => ({
                      ...previous,
                      inputPricePerMillion: event.target.value,
                    }))
                  }
                />
              </Field>

              <Field title="Output Price / 1M Tokens">
                <input
                  required
                  type="text"
                  inputMode="decimal"
                  value={prices.outputPricePerMillion}
                  disabled={disabled}
                  placeholder="Enter output price"
                  className={input}
                  onChange={(event) =>
                    setPrices((previous) => ({
                      ...previous,
                      outputPricePerMillion: event.target.value,
                    }))
                  }
                />
              </Field>

              <Field title="Currency Code">
                <input
                  required
                  maxLength={3}
                  pattern="[A-Za-z]{3}"
                  value={prices.pricingCurrency}
                  disabled={disabled}
                  className={input}
                  onChange={(event) =>
                    setPrices((previous) => ({
                      ...previous,
                      pricingCurrency: event.target.value.toUpperCase(),
                    }))
                  }
                />
              </Field>

            </div>

            <p className={muted}>
              Last updated: {
                pricing.pricingUpdatedAt
                  ? new Date(pricing.pricingUpdatedAt)
                      .toLocaleString("en-IN")
                  : "Not configured"
              }
            </p>

            <p className="text-xs text-gray-500">
              Prices are used for internal usage-cost estimation.
              They must match your actual provider rates.
            </p>

            <div className="flex flex-wrap gap-3">

              <button
                type="submit"
                disabled={disabled}
                className={primary}
              >
                <Save size={17} />
                Save Pricing
              </button>

              <button
                type="button"
                disabled={
                  disabled ||
                  (
                    pricing.inputPricePerMillion == null &&
                    pricing.outputPricePerMillion == null
                  )
                }
                className={secondary}
                onClick={resetPricing}
              >
                Reset Pricing
              </button>

            </div>

          </form>

        ) : (

          <p className={muted + " py-5"}>
            Select a model to view its saved token pricing.
          </p>

        )}
      </div>

      <div className={card}>
        <div className="mb-5 flex items-center gap-3">
          <GitBranch size={23} className="text-[#FF2454]" />
          <h2 className={heading}>Create Model Route</h2>
        </div>

        <form onSubmit={createRoute} className="space-y-4">

          <div className="grid gap-4 md:grid-cols-3">

            <Field title="AI Model">
              <select
                required
                value={newRoute.aiModelId}
                disabled={disabled}
                className={input}
                onChange={(event) =>
                  setNewRoute((previous) => ({
                    ...previous,
                    aiModelId: event.target.value,
                  }))
                }
              >
                <option value="">Select active model</option>

                {activeModels.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.name || model.modelName}
                  </option>
                ))}
              </select>
            </Field>

            <Field title="Purpose">
              <select
                value={newRoute.purpose}
                disabled={disabled}
                className={input}
                onChange={(event) =>
                  setNewRoute((previous) => ({
                    ...previous,
                    purpose: event.target.value,
                  }))
                }
              >
                {purposes.map((purpose) => (
                  <option key={purpose} value={purpose}>
                    {purpose}
                  </option>
                ))}
              </select>
            </Field>

            <Field title="Priority">
              <input
                required
                type="number"
                min="0"
                max="2147483647"
                step="1"
                value={newRoute.priority}
                disabled={disabled}
                className={input}
                onChange={(event) =>
                  setNewRoute((previous) => ({
                    ...previous,
                    priority: event.target.value,
                  }))
                }
              />
            </Field>

          </div>

          <p className="text-xs text-gray-500">
            Lower priority numbers are considered first.
            Actual execution remains subject to server-side
            model eligibility.
          </p>

          <button
            type="submit"
            disabled={disabled || !newRoute.aiModelId}
            className={primary}
          >
            <Plus size={17} />
            Create Route
          </button>

        </form>
      </div>

      <div className={card}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className={heading}>
            Existing Model Routes ({routes.length})
          </h2>

          <button
            type="button"
            disabled={disabled}
            className={secondary}
            onClick={async () => {
              setBusy(true);
              setError("");

              try {
                await reloadModels();
              } catch (err) {
                setError(errorMessage(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            <RefreshCw size={16} />
            Refresh Routes
          </button>
        </div>

        {!routes.length ? (

          <p className={muted + " p-6 text-center"}>
            No model routes available.
          </p>

        ) : (

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">

              <thead className="bg-gray-50 text-xs uppercase text-gray-500 dark:bg-[#19171E]">
                <tr>
                  {[
                    "Model",
                    "Purpose",
                    "Priority",
                    "Status",
                    "Actions",
                  ].map((title) => (
                    <th key={title} className="p-3">
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {routes.map((route) => (
                  <RouteRow
                    key={
                      route.id + ":" +
                      route.priority + ":" +
                      route.isEnabled
                    }
                    route={route}
                    disabled={disabled}
                    protectedRoute={isProtectedRoute(route)}
                    onSave={updateRoute}
                    onDelete={deleteRoute}
                  />
                ))}
              </tbody>

            </table>
          </div>

        )}
      </div>

    </div>
  );
}
