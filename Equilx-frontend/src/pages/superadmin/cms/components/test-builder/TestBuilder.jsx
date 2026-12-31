import DraftMediaAssignment from "./DraftMediaAssignment";
import LiveValidationPanel from "./LiveValidationPanel";
import BulkQuestionEditor from "./BulkQuestionEditor";
import { BookOpen, RefreshCw, Layers3, AlertCircle, Plus, CheckCircle2, AlertTriangle, ShieldCheck } from "lucide-react";
import PartManager from "./PartManager";
import StudentExamPreview from "./StudentExamPreview.jsx";
import { MODULE_ICONS, MODULE_COLORS } from "./internal/constants.js";
import { formatStatus } from "./internal/utils.js";
import { StatusBadge, EmptyState } from "./internal/SharedUI.jsx";
import { ModuleModal } from "./internal/ModuleModal.jsx";
import { useTestBuilder } from "./internal/useTestBuilder.js";

export default function TestBuilder({ selectedVersion = null, workflowMode="", onPublished, testType }) {
  const {
    version,
    modules,
    openModule,
    setOpenModule,
    loading,
    saving,
    error,
    modalError,
    showModal,
    setShowModal,
    showPreview,
    setShowPreview,
    closePreview,
    form,
    setForm,
    validating,
    publishing,
    validationResult,
    setValidationResult,
    validationError,
    setValidationError,
    versionId,
    loadVersion,
    openCreateModal,
    handleCreateModule,
    handleValidateTest,
    handlePublishTest
  } = useTestBuilder(selectedVersion, workflowMode, onPublished);

    
    if (!versionId) {
        return (
            <div className="rounded-2xl border border-dashed border-[#DCE4F5] bg-white px-6 py-16 text-center dark:border-[#514052] dark:bg-[#211E27]">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F0F3FF] text-[#10265F] dark:bg-[#302A36] dark:text-white">
                    <BookOpen size={30} />
                </div>

                <h2 className="mt-5 text-xl font-extrabold text-[#10265F] dark:text-white">
                    Select a test version
                </h2>

                <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#7183A7] dark:text-[#B0A5BD]">
                    Go to Books & Tests, open a test, and select one of its versions to
                    start building its IELTS modules.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE4F5] bg-[var(--card-bg)] p-4">
                <div>
                    <h3 className="font-bold">Student Preview</h3>
                    <p className="text-sm opacity-70">Inspect saved questions, passages and media in the student exam.</p>
                </div>
                <button type="button" onClick={()=>setShowPreview(true)} disabled={loading||saving||publishing||!modules.length}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#10265F] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40">
                    <BookOpen size={16}/> Student Preview
                </button>
            </div>

            {workflowMode&&version?.status==="DRAFT"&&

              <LiveValidationPanel
                key={versionId}
                versionId={versionId}
              />

            }

            {workflowMode==="edit"&&version?.status==="DRAFT"&&

              <BulkQuestionEditor
                key={versionId}
                versionId={versionId}
                onSaved={()=>{

                  setValidationResult(null);
                  setValidationError("");
                  loadVersion();

                }}
              />

            }

            {workflowMode==="edit"&&versionId&&

              <DraftMediaAssignment
                key={versionId}
                versionId={versionId}
              />

            }

            <div className="rounded-2xl border border-[#E5EAF6] bg-white p-5 shadow-sm dark:border-[#3B3441] dark:bg-[#211E27] sm:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div>
                        <div className="flex items-center gap-2 text-sm font-semibold text-[#7183A7] dark:text-[#B0A5BD]">
                            <BookOpen size={16} />
                            Test Builder
                        </div>

                        <h2 className="mt-2 text-xl font-extrabold text-[#10265F] dark:text-white">
                            {version?.title ||
                                selectedVersion?.title ||
                                "Test Version"}
                        </h2>

                        <p className="mt-1 text-sm text-[#7183A7] dark:text-[#B0A5BD]">
                            {workflowMode ? "Version "+(version?.version || selectedVersion?.version || "") : "Version ID: "+versionId}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <StatusBadge
                            status={version?.status || selectedVersion?.status}
                        />

                        <button
                            type="button"
                            onClick={loadVersion}
                            disabled={loading}
                            className="inline-flex items-center gap-2 rounded-xl border border-[#E5EAF6] px-3 py-2 text-sm font-semibold text-[#506995] transition hover:bg-[#F5F7FF] disabled:opacity-50 dark:border-[#514052] dark:text-[#B0A5BD] dark:hover:bg-[#302A36]"
                        >
                            <RefreshCw
                                size={15}
                                className={loading ? "animate-spin" : ""}
                            />
                            Refresh
                        </button>

                        <button
                            type="button"
                            onClick={handleValidateTest}
                            disabled={loading || validating || publishing || version?.status === "PUBLISHED"}
                            className="inline-flex items-center gap-2 rounded-xl border border-[#E5EAF6] px-4 py-2.5 text-sm font-bold text-[#506995] transition hover:bg-[#F5F7FF] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#514052] dark:text-[#B0A5BD] dark:hover:bg-[#302A36]"
                        >
                            {validating ? (
                                <RefreshCw size={16} className="animate-spin" />
                            ) : (
                                <ShieldCheck size={16} />
                            )}

                            {validating ? "Validating..." : "Validate Test"}
                        </button>

                        <button
                            type="button"
                            onClick={handlePublishTest}
                            disabled={
                                workflowMode === "edit" || !validationResult?.valid ||
                                publishing ||
                                validating ||
                                loading ||
                                version?.status === "PUBLISHED"
                            }
                            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            {publishing ? (
                                <RefreshCw size={16} className="animate-spin" />
                            ) : (
                                <CheckCircle2 size={16} />
                            )}

                            {publishing ? "Publishing..." : "Publish Test"}
                        </button>

                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex items-center gap-2 rounded-xl bg-[#FF2454] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#E91E4D]"
                        >
                            <Plus size={16} />
                            Add Module
                        </button>
                    </div>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl bg-[#F5F7FF] p-4 dark:bg-[#19171E]">
                        <p className="text-xs font-semibold text-[#7183A7] dark:text-[#B0A5BD]">
                            Modules
                        </p>
                        <p className="mt-1 text-2xl font-extrabold text-[#10265F] dark:text-white">
                            {modules.length}
                        </p>
                    </div>

                    <div className="rounded-xl bg-[#F5F7FF] p-4 dark:bg-[#19171E]">
                        <p className="text-xs font-semibold text-[#7183A7] dark:text-[#B0A5BD]">
                            Version Status
                        </p>
                        <p className="mt-2 text-sm font-bold text-[#10265F] dark:text-white">
                            {formatStatus(version?.status || selectedVersion?.status)}
                        </p>
                    </div>

                    <div className="rounded-xl bg-[#F5F7FF] p-4 dark:bg-[#19171E]">
                        <p className="text-xs font-semibold text-[#7183A7] dark:text-[#B0A5BD]">
                            Last Updated
                        </p>
                        <p className="mt-2 text-sm font-bold text-[#10265F] dark:text-white">
                            {version?.updatedAt
                                ? new Date(version.updatedAt).toLocaleDateString()
                                : "Not available"}
                        </p>
                    </div>
                </div>
            </div>

            {error && (
                <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
                    <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    <p>{error}</p>
                </div>
            )}

            {validationError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300">
                    <div className="flex items-center gap-2 font-bold">
                        <AlertTriangle size={18} />
                        Validation Failed
                    </div>

                    <p className="mt-2">{validationError}</p>
                </div>
            )}

            {validationResult && (
                <div className="space-y-4 rounded-2xl border border-[#E5EAF6] bg-white p-5 shadow-sm dark:border-[#3B3441] dark:bg-[#211E27]">

                    <div className="flex items-center gap-3">
                        {validationResult.valid ? (
                            <CheckCircle2 size={24} className="text-emerald-500" />
                        ) : (
                            <AlertTriangle size={24} className="text-red-500" />
                        )}

                        <div>
                            <h3 className="font-extrabold text-[#10265F] dark:text-white">
                                {validationResult.valid
                                    ? "Test Validation Passed"
                                    : "Test Validation Failed"}
                            </h3>

                            <p className="text-xs text-[#7183A7] dark:text-[#B0A5BD]">
                                {validationResult.testTitle || "IELTS Test"} · {formatStatus(validationResult.status)}
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {[
                            {
                                label: "Modules",
                                value: validationResult.summary?.modules ?? 0,
                            },
                            {
                                label: "Questions",
                                value: validationResult.summary?.questions ?? 0,
                            },
                            {
                                label: "Errors",
                                value: validationResult.summary?.errors ?? validationResult.errors?.length ?? 0,
                            },
                            {
                                label: "Warnings",
                                value: validationResult.summary?.warnings ?? validationResult.warnings?.length ?? 0,
                            },
                        ].map((item) => (
                            <div
                                key={item.label}
                                className="rounded-xl bg-[#F5F7FF] p-3 dark:bg-[#19171E]"
                            >
                                <p className="text-xs text-[#7183A7] dark:text-[#B0A5BD]">
                                    {item.label}
                                </p>

                                <p className="mt-1 text-xl font-extrabold text-[#10265F] dark:text-white">
                                    {item.value}
                                </p>
                            </div>
                        ))}
                    </div>

                    {validationResult.errors?.length > 0 && (
                        <div>
                            <h4 className="mb-2 text-sm font-bold text-red-600 dark:text-red-400">
                                Errors
                            </h4>

                            <div className="space-y-2">
                                {validationResult.errors.map((item, index) => (
                                    <div
                                        key={`${item.code}-${index}`}
                                        className="rounded-lg bg-red-50 p-3 text-sm dark:bg-red-500/10"
                                    >
                                        <p className="font-bold text-red-700 dark:text-red-300">
                                            {item.code}
                                        </p>

                                        <p className="mt-1 text-red-600 dark:text-red-200">
                                            {item.message}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {validationResult.warnings?.length > 0 && (
                        <div>
                            <h4 className="mb-2 text-sm font-bold text-amber-600 dark:text-amber-400">
                                Warnings
                            </h4>

                            <div className="space-y-2">
                                {validationResult.warnings.map((item, index) => (
                                    <div
                                        key={`${item.code}-${index}`}
                                        className="rounded-lg bg-amber-50 p-3 text-sm dark:bg-amber-500/10"
                                    >
                                        <p className="font-bold text-amber-700 dark:text-amber-300">
                                            {item.code}
                                        </p>

                                        <p className="mt-1 text-amber-700 dark:text-amber-200">
                                            {item.message}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {validationResult.valid && (
                        <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                            All validation checks passed. You can now publish this test.
                        </p>
                    )}
                </div>
            )}

            <div>
                <div className="mb-4 flex items-center justify-between gap-3">
                    <div>
                        <h3 className="text-lg font-extrabold text-[#10265F] dark:text-white">
                            IELTS Modules
                        </h3>
                        <p className="mt-1 text-sm text-[#7183A7] dark:text-[#B0A5BD]">
                            Manage the four sections of your IELTS test.
                        </p>
                    </div>

                    <span className="rounded-lg bg-[#F0F3FF] px-3 py-1.5 text-xs font-bold text-[#10265F] dark:bg-[#302A36] dark:text-white">
                        {modules.length} modules
                    </span>
                </div>

                {loading ? (
                    <div className="rounded-2xl border border-[#E5EAF6] bg-white px-6 py-16 text-center dark:border-[#3B3441] dark:bg-[#211E27]">
                        <RefreshCw
                            size={26}
                            className="mx-auto animate-spin text-[#FF2454]"
                        />
                        <p className="mt-3 text-sm font-semibold text-[#7183A7] dark:text-[#B0A5BD]">
                            Loading test modules...
                        </p>
                    </div>
                ) : modules.length === 0 ? (
                    <EmptyState
                        onRefresh={loadVersion}
                        onCreate={openCreateModal}
                    />
                ) : (

        <div className="space-y-4">

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">

                {[...modules]
                    .sort((a,b)=>(a.position??0)-(b.position??0))
                    .map(module=>{

                    const active = openModule === module.id;

                    const Icon =
                        MODULE_ICONS[module.section] || Layers3;

                    return (
                        <button
                            key={module.id}
                            type="button"
                            aria-expanded={active}
                            onClick={()=>setOpenModule(
                                current=>current===module.id
                                    ?null:module.id
                            )}
                            className={
                                "flex items-center gap-3 rounded-xl border p-4 text-left bg-white dark:bg-[#211E27] "+
                                (active
                                    ?"border-[#FF2454] ring-1 ring-[#FF2454]"
                                    :"border-[#E5EAF6] dark:border-[#3B3441]")
                            }
                        >
                            <span className={
                                "rounded-lg p-2 "+
                                (MODULE_COLORS[module.section]||
                                "text-[#3155B8]")
                            }>
                                <Icon size={22}/>
                            </span>

                            <span className="min-w-0 flex-1">

                                <span className="block font-bold text-[#10265F] dark:text-white">
                                    {formatStatus(
                                        module.section||module.moduleType
                                    )}
                                </span>

                                <span className="block text-xs text-[#7183A7] dark:text-[#B0A5BD]">
                                    {module.durationSeconds
                                        ?Math.round(module.durationSeconds/60)+" minutes"
                                        :"Module "+module.position}
                                </span>

                            </span>

                            <span aria-hidden="true">
                                {active?"-":"+"}
                            </span>

                        </button>
                    );
                })}

            </div>

            {modules
                .filter(module=>module.id===openModule)
                .map(module=>(
                    <PartManager
                        key={module.id}
                        module={module}
                    />
                ))
            }

        </div>
                )}
            </div>

            {showPreview && <StudentExamPreview versionId={versionId} onClose={closePreview} testType={testType||version?.test?.testType||selectedVersion?.test?.testType}/>}

            {showModal && (
                <ModuleModal
                    form={form}
                    setForm={setForm}
                    onClose={() => setShowModal(false)}
                    onSubmit={handleCreateModule}
                    saving={saving}
                    error={modalError}
                />
            )}
        </div>

    );
}
