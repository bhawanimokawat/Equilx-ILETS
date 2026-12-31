import React,{useState} from "react";
import cmsService from "../../../../../services/super-admin/cmsService";
import QuestionVisualLayout,{visualNumbers} from "../../../../../components/common/QuestionVisualLayout.jsx";
import {DiagramField} from "./QuestionFields.jsx";
import {completionTypes} from "./questionFormats.js";

const field = "w-full rounded-lg border border-gray-300 bg-transparent p-2 text-sm dark:border-gray-600";

export default function GroupVisualEditor({group,onSaved}) {
    const [open,setOpen] = useState(false);
    const [busy,setBusy] = useState(false);
    const [imageBusy,setImageBusy] = useState(false);
    const [error,setError] = useState("");
    const [original,setOriginal] = useState({});
    const [questions,setQuestions] = useState([]);
    const [text,setText] = useState("");
    const [kind,setKind] = useState("none");
    const [rows,setRows] = useState([["",""],["",""]]);
    const [header,setHeader] = useState(true);
    const [image,setImage] = useState("");

    const launch = async () => {
        setBusy(true);
        setOpen(true);
        setError("");

        try {
            const res = await cmsService.getQuestionGroupById(group.id);
            const g = res?.data?.data ?? res?.data ?? res;

            if (g?.testPart?.testModule?.testVersion?.status !== "DRAFT") {
                throw new Error("Only a draft group can be edited.");
            }

            const base = g.instructions &&
                typeof g.instructions === "object" &&
                !Array.isArray(g.instructions)
                    ? g.instructions
                    : {text:String(g.instructions ?? "")};

            setOriginal(base);

            setText(
                typeof base.text === "string" ? base.text
                    : typeof base.content === "string" ? base.content : ""
            );

            setKind(base.visual?.kind || "none");
            setRows(base.visual?.rows || [["",""],["",""]]);
            setHeader(base.visual?.header !== false);
            setImage(base.diagramImage || "");
            setQuestions(g.questions || []);

        } catch(e) {
            setError(e?.response?.data?.message || e.message);
            setOpen(false);
        } finally {
            setBusy(false);
        }
    };

    const setCell = (i,j,value) => setRows(prev =>
        prev.map((row,r)=>r===i
            ? row.map((cell,c)=>c===j ? value : cell)
            : row
        )
    );

    const eligible = questions.filter(
        q=>completionTypes.includes(q.questionType) && Number(q.marks)===1
    );

    const visual = {
        kind,
        rows,
        header:kind==="table" && header
    };

    const save = async () => {
        setError("");

        if (kind !== "none") {
            const nums = visualNumbers(visual);

            if (!nums.length ||
                new Set(nums).size !== nums.length ||
                nums.some(n=>!eligible.some(q=>q.questionNumber===n))) {

                setError("Insert each numbered blank once, using completion questions in this group.");
                return;
            }
        }

        const instructions = {...original,text};

        if (typeof original.content === "string") {
            instructions.content = text;
        }

        if (kind === "none") delete instructions.visual;
        else instructions.visual = visual;

        if (image) instructions.diagramImage = image;
        else delete instructions.diagramImage;

        if (new TextEncoder().encode(JSON.stringify(instructions)).length > 90000) {
            setError("Layout is too large. Reduce the image or text.");
            return;
        }

        setBusy(true);

        try {
            await cmsService.updateQuestionGroup(group.id,{instructions});
            setOpen(false);
            await onSaved?.();

        } catch(e) {
            setError(e?.response?.data?.message || e.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="mt-3">

            <button type="button" disabled={busy}
                onClick={launch}
                className="rounded-lg border border-blue-200 px-3 py-2 text-xs font-bold text-blue-600">
                Edit group visual / shared image
            </button>

            {error && !open && (
                <p className="text-sm text-red-600">{error}</p>
            )}

            {open && (
                <div className="fixed inset-0 z-[115] flex items-center justify-center bg-black/50 p-4">

                    <div role="dialog" aria-modal="true"
                        className="max-h-[92vh] w-full max-w-4xl space-y-4 overflow-y-auto rounded-2xl bg-white p-5 dark:bg-[#211E27]">

                        <h3 className="font-bold">Group visual editor</h3>

                        {busy && !questions.length ? <p>Loading...</p> : (
                            <>
                                <label className="block text-sm font-semibold">
                                    Instructions

                                    <textarea className={field} value={text}
                                        rows={2} onChange={e=>setText(e.target.value)}/>
                                </label>

                                <DiagramField value={image}
                                    onChange={setImage} onBusy={setImageBusy}/>

                                <label className="block text-sm font-semibold">
                                    Layout

                                    <select className={field} value={kind}
                                        onChange={e=>{
                                            setKind(e.target.value);

                                            setRows(e.target.value==="flow"
                                                ? [[""],[""]]
                                                : [["",""],["",""]]);
                                        }}>

                                        <option value="none">
                                            Standard questions / shared image
                                        </option>

                                        <option value="table">
                                            Table completion
                                        </option>

                                        <option value="flow">
                                            Flowchart completion
                                        </option>
                                    </select>
                                </label>

                                {kind !== "none" && (
                                    <>
                                        <p className="text-xs text-gray-500">
                                            Create the completion questions first,
                                            then insert numbered blanks into cells or steps.
                                        </p>

                                        {kind==="table" && (
                                            <label className="text-sm">
                                                <input type="checkbox"
                                                    checked={header}
                                                    onChange={e=>setHeader(e.target.checked)}/>
                                                First row contains column headings
                                            </label>
                                        )}

                                        <div className="overflow-x-auto space-y-2">

                                            {rows.map((row,i)=>(
                                                <div key={i} className="flex items-start gap-2">

                                                    {row.map((cell,j)=>(
                                                        <div className="min-w-36 flex-1 space-y-1" key={j}>

                                                            <textarea className={field}
                                                                maxLength={2000}
                                                                rows={2}
                                                                value={cell}
                                                                onChange={e=>setCell(i,j,e.target.value)}/>

                                                            <select className={field}
                                                                value=""
                                                                aria-label="Insert numbered blank"
                                                                onChange={e=>{
                                                                    if(e.target.value) {
                                                                        setCell(i,j,cell+" [["+e.target.value+"]]");
                                                                    }
                                                                }}>

                                                                <option value="">Insert blank...</option>

                                                                {eligible.map(q=>(
                                                                    <option key={q.id}
                                                                        value={q.questionNumber}>
                                                                        {q.questionNumber}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                    ))}

                                                    <button type="button"
                                                        disabled={rows.length<=1}
                                                        onClick={()=>setRows(prev=>prev.filter((_,j)=>j!==i))}
                                                        className="text-sm text-red-600">
                                                        Remove
                                                    </button>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="flex flex-wrap gap-2">

                                            <button type="button"
                                                disabled={rows.length>=50}
                                                className="rounded border px-3 py-2 text-sm"
                                                onClick={()=>setRows(prev=>[
                                                    ...prev,Array(prev[0].length).fill("")
                                                ])}>
                                                Add {kind==="flow" ? "step" : "row"}
                                            </button>

                                            {kind==="table" && (
                                                <>
                                                    <button type="button"
                                                        disabled={rows[0].length>=12}
                                                        className="rounded border px-3 py-2 text-sm"
                                                        onClick={()=>setRows(prev=>prev.map(r=>[...r,""]))}>
                                                        Add column
                                                    </button>

                                                    <button type="button"
                                                        disabled={rows[0].length<=1}
                                                        className="rounded border px-3 py-2 text-sm"
                                                        onClick={()=>setRows(prev=>prev.map(r=>r.slice(0,-1)))}>
                                                        Remove last column
                                                    </button>
                                                </>
                                            )}
                                        </div>

                                        <h4 className="font-semibold">Layout preview</h4>

                                        <QuestionVisualLayout
                                            visual={visual}
                                            renderBlank={n=>(
                                                <span className="inline-block rounded border px-3 py-1">
                                                    Q{n} _____
                                                </span>
                                            )}
                                        />
                                    </>
                                )}
                            </>
                        )}

                        {error && <p className="text-sm text-red-600">{error}</p>}

                        <div className="flex justify-end gap-2">

                            <button type="button"
                                disabled={busy||imageBusy}
                                onClick={()=>setOpen(false)}
                                className="rounded-lg border px-4 py-2">
                                Cancel
                            </button>

                            <button type="button"
                                disabled={busy||imageBusy}
                                onClick={save}
                                className="rounded-lg bg-[#FF2454] px-4 py-2 font-bold text-white">
                                {busy ? "Saving..." : "Save layout"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
