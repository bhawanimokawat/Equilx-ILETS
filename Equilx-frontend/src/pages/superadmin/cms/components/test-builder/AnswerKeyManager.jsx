import React, {useState} from "react";
import {KeyRound, RefreshCw, X} from "lucide-react";
import cmsService from "../../../../../services/super-admin/cmsService";
import {ternary} from "./questionFormats.js";

const normal = v => String(v).trim().toUpperCase();
const unwrap = r => r?.data?.data ?? r?.data ?? r;
const errorText = e => e?.response?.data?.message || e?.response?.data?.error?.message || e.message || "Answer key request failed.";

const field = "w-full rounded-xl border border-[#DCE3F1] bg-transparent p-3 text-sm dark:border-[#3B3441]";

function listOptions(q) {
    const raw = q.content?.options || q.content?.choices || q.content?.answers;

    if (Array.isArray(raw) && raw.length) {
        return raw.map((o,i) => typeof o === "string"
            ? {value:o,label:o}
            : {
                value:String(o.value ?? o.id ?? o.text ?? o.label ?? i),
                label:String(o.label ?? o.text ?? o.value ?? i)
            }
        );
    }

    return (ternary[q.questionType] || []).map(v => ({value:v,label:v}));
}

export default function AnswerKeyManager({question,section}) {
    if (!["LISTENING","READING"].includes(section)) return null;

    return <Editor
        key={question.id + ":" + question.updatedAt}
        question={question}
    />;
}

function Editor({question}) {
    const [key,setKey] = useState(question.answerKey || null);
    const [open,setOpen] = useState(false);
    const [busy,setBusy] = useState(false);
    const [error,setError] = useState("");
    const [answers,setAnswers] = useState([]);
    const [text,setText] = useState("");
    const [explanation,setExplanation] = useState("");
    const [caseSensitive,setCaseSensitive] = useState(false);
    const [trimWhitespace,setTrimWhitespace] = useState(true);

    const multiple = question.questionType === "MULTIPLE_SELECT";
    const count = multiple ? Number(question.marks) : 1;
    const options = listOptions(question);
    const modern = question.content?.formatVersion === 1;

    const refresh = async () => {
        setBusy(true);
        setError("");

        try {
            const data = unwrap(await cmsService.getAnswerKeyByQuestion(question.id));
            setKey(data?.answerKey || data || null);
        } catch(e) {
            if (e?.response?.status === 404) setKey(null);
            else setError(errorText(e));
        } finally {
            setBusy(false);
        }
    };

    const launch = () => {
        const old = Array.isArray(key?.acceptedAnswers)
            ? key.acceptedAnswers
            : key?.acceptedAnswers == null ? [] : [key.acceptedAnswers];

        setAnswers(old.map(String));
        setText(old.join("\n"));

        setExplanation(
            typeof key?.explanation?.text === "string"
                ? key.explanation.text : ""
        );

        setCaseSensitive(key?.markingRules?.caseSensitive === true);
        setTrimWhitespace(key?.markingRules?.trimWhitespace !== false);
        setError("");
        setOpen(true);
    };

    const toggle = v => setAnswers(prev =>
        prev.some(a => normal(a) === normal(v))
            ? prev.filter(a => normal(a) !== normal(v))
            : multiple || !modern ? [...prev,v] : [v]
    );

    const save = async e => {
        e.preventDefault();
        setError("");

        const values = options.length
            ? answers
            : text.split(/\r?\n/).filter(v => v.trim());

        if (!values.length || new Set(values.map(normal)).size !== values.length) {
            setError("Enter distinct non-empty accepted answers.");
            return;
        }

        if (options.length && values.some(
            v => !options.some(o => normal(o.value) === normal(v))
        )) {
            setError("Select answers from the current options.");
            return;
        }

        if (multiple && (![2,3].includes(count) || values.length !== count)) {
            setError("Select exactly " + count + " correct answers.");
            return;
        }

        if (!multiple && modern && options.length && values.length !== 1) {
            setError("Select one correct option.");
            return;
        }

        const payload = {
            acceptedAnswers:values,
            markingRules:{
                type:multiple ? "MULTI_SELECT" : "EXACT_MATCH",
                marks:count,
                caseSensitive:multiple ? false : caseSensitive,
                trimWhitespace:multiple ? true : trimWhitespace
            }
        };

        const oldText = typeof key?.explanation?.text === "string"
            ? key.explanation.text : "";

        if (explanation !== oldText) {
            payload.explanation = explanation.trim()
                ? {text:explanation} : null;
        }

        setBusy(true);

        try {
            if (key?.id) {
                await cmsService.updateAnswerKey(key.id,payload);
            } else {
                await cmsService.createAnswerKey({
                    questionId:question.id,...payload
                });
            }

            setOpen(false);

            const data = unwrap(
                await cmsService.getAnswerKeyByQuestion(question.id)
            );

            setKey(data?.answerKey || data);

        } catch(e) {
            setError(errorText(e));
        } finally {
            setBusy(false);
        }
    };

    const remove = async () => {
        if (!window.confirm("Delete this answer key?")) return;

        setBusy(true);
        setError("");

        try {
            await cmsService.deleteAnswerKeyByQuestion(question.id);
            setKey(null);
        } catch(e) {
            setError(errorText(e));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="mt-3 rounded-xl border border-[#E5EAF6] p-3 dark:border-[#3B3441]">

            <div className="flex flex-wrap items-center gap-2">
                <KeyRound size={17} className="text-[#FF2454]"/>
                <b className="mr-auto text-sm">Answer key</b>

                <button type="button" title="Refresh answer key"
                    disabled={busy} onClick={refresh}>
                    <RefreshCw size={16}/>
                </button>

                <button type="button" disabled={busy} onClick={launch}
                    className="rounded-lg bg-[#FF2454] px-3 py-2 text-xs font-bold text-white">
                    {key ? "Edit answer" : "Add answer"}
                </button>

                {key && (
                    <button type="button" disabled={busy} onClick={remove}
                        className="rounded-lg border border-red-200 px-3 py-2 text-xs text-red-600">
                        Delete
                    </button>
                )}
            </div>

            <p className="mt-2 text-sm break-words">
                {key
                    ? Array.isArray(key.acceptedAnswers)
                        ? key.acceptedAnswers.join(multiple ? ", " : " / ")
                        : String(key.acceptedAnswers ?? "")
                    : "No answer key yet"}
            </p>

            {error && !open && (
                <p className="mt-2 text-sm text-red-600">{error}</p>
            )}

            {open && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4">

                    <form onSubmit={save}
                        className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-xl dark:bg-[#211E27]">

                        <div className="flex items-center justify-between">
                            <h3 className="font-bold">
                                Answer key - Question {question.questionNumber}
                            </h3>

                            <button type="button" disabled={busy}
                                onClick={()=>setOpen(false)} aria-label="Close">
                                <X size={20}/>
                            </button>
                        </div>

                        {multiple && (
                            <p className="text-sm">
                                Choose {count} correct options.
                                Each correctly selected option earns one mark.
                            </p>
                        )}

                        {options.length ? (
                            <div className="space-y-2">
                                {options.map(o=>(
                                    <label key={o.value}
                                        className="flex gap-3 rounded-lg border p-2 text-sm">

                                        <input
                                            type={multiple || !modern ? "checkbox" : "radio"}
                                            name="correct-option"
                                            checked={answers.some(a=>normal(a)===normal(o.value))}
                                            onChange={()=>toggle(o.value)}
                                        />

                                        {o.value} - {o.label}
                                    </label>
                                ))}
                            </div>
                        ) : (
                            <label className="block text-sm font-semibold">
                                Accepted answers (one alternative per line)

                                <textarea className={field}
                                    value={text} rows={4}
                                    onChange={e=>setText(e.target.value)}
                                    required/>
                            </label>
                        )}

                        <label className="block text-sm font-semibold">
                            Explanation (optional)

                            <textarea className={field} rows={3}
                                value={explanation}
                                onChange={e=>setExplanation(e.target.value)}/>
                        </label>

                        {!multiple && (
                            <div className="flex flex-wrap gap-4 text-sm">

                                <label>
                                    <input type="checkbox"
                                        checked={caseSensitive}
                                        onChange={e=>setCaseSensitive(e.target.checked)}/>
                                    Case sensitive
                                </label>

                                <label>
                                    <input type="checkbox"
                                        checked={trimWhitespace}
                                        onChange={e=>setTrimWhitespace(e.target.checked)}/>
                                    Trim spaces
                                </label>
                            </div>
                        )}

                        {error && <p className="text-sm text-red-600">{error}</p>}

                        <div className="flex justify-end gap-2">
                            <button type="button" disabled={busy}
                                onClick={()=>setOpen(false)}
                                className="rounded-lg border px-4 py-2">
                                Cancel
                            </button>

                            <button type="submit" disabled={busy}
                                className="rounded-lg bg-[#FF2454] px-4 py-2 font-bold text-white">
                                {busy ? "Saving..." : "Save answer"}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
