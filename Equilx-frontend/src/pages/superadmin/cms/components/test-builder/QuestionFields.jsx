import React, {useState} from "react";
import {Plus, Trash2} from "lucide-react";
import QuestionDiagram from "../../../../../components/common/QuestionDiagram.jsx";
import MediaPicker from "../audio-library/MediaPicker.jsx";
import {prepareDiagram} from "./QuestionContentEditor.jsx";
import {choiceTypes, completionTypes, visualTypes, subtypes, ternary} from "./questionFormats.js";

const field = "w-full rounded-xl border border-[#DCE3F1] bg-transparent px-3 py-2 text-sm dark:border-[#3B3441]";

export function DiagramField({value,onChange,onBusy=()=>{}}) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");

  return (
    <div className="space-y-2 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
      <label className="block text-sm font-semibold">
        Image / diagram (PNG, JPEG, WebP)
      </label>

      {value && <QuestionDiagram content={{diagramImage:value}}/>}

      <input
        className={field}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        disabled={busy}
        onChange={async e=>{
          const file=e.target.files?.[0];
          e.target.value="";
          if(!file)return;

          setBusy(true);
          onBusy(true);
          setError("");

          try {
            onChange(await prepareDiagram(file));
          } catch(err) {
            setError(err.message);
          } finally {
            setBusy(false);
            onBusy(false);
          }
        }}
      />

      <MediaPicker
      type="image"
      image={value}
      disabled={busy}
      onSelect={onChange}
      onBusy={onBusy}
    />
    {busy && <p className="text-sm">Preparing image...</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      {value && (
        <button type="button" disabled={busy} onClick={()=>onChange("")}
          className="text-sm font-semibold text-red-600">
          Remove image
        </button>
      )}

      <p className="text-xs text-gray-500">
        Use a clear cropped image. Check that labels remain readable.
      </p>
    </div>
  );
}

export default function QuestionFields({type,draft,onChange,onBusy}) {
  const set=(key,value)=>onChange(previous=>({...previous,[key]:value}));

  const flexible=completionTypes.includes(type)||visualTypes.includes(type);

  const showOptions=choiceTypes.includes(type)||
    (flexible&&draft.responseMode==="options");

  const setOption=(i,key,val)=>set(
    "options",
    draft.options.map((o,j)=>i===j?{...o,[key]:val}:o)
  );

  const addOption=()=>{
    const next=Array.from({length:26},(_,i)=>String.fromCharCode(65+i))
      .find(v=>!draft.options.some(o=>o.value.toUpperCase()===v));

    if(next)set("options",[...draft.options,{value:next,label:""}]);
  };

  return (
    <div className="space-y-4">

      {subtypes[type] && (
        <label className="block text-sm font-semibold">
          Format
          <select className={field} value={draft.subtype}
            onChange={e=>set("subtype",e.target.value)}>
            {subtypes[type].map(v=><option key={v}>{v}</option>)}
          </select>
        </label>
      )}

      <label className="block text-sm font-semibold">
        Question / task text
        <textarea className={field} rows={5} value={draft.prompt}
          onChange={e=>set("prompt",e.target.value)} required
          placeholder="Enter the question; use _____ for a blank."/>
      </label>

      <label className="block text-sm font-semibold">
        Instructions
        <textarea className={field} rows={2} value={draft.instructions}
          onChange={e=>set("instructions",e.target.value)}
          placeholder="e.g. Write ONE WORD ONLY."/>
      </label>

      {flexible && (
        <label className="block text-sm font-semibold">
          Answer input
          <select className={field} value={draft.responseMode}
            onChange={e=>set("responseMode",e.target.value)}>
            <option value="text">Type answer</option>
            <option value="options">Select from options / word bank</option>
          </select>
        </label>
      )}

      {type==="MULTIPLE_SELECT" && (
        <label className="block text-sm font-semibold">
          Number of correct selections

          <select className={field} value={draft.selectionCount}
            onChange={e=>set("selectionCount",Number(e.target.value))}>
            <option value={2}>Choose two - 2 marks</option>
            <option value={3}>Choose three - 3 marks</option>
          </select>

          <span className="text-xs font-normal text-gray-500">
            One question record covers consecutive numbered answer slots.
          </span>
        </label>
      )}

      {ternary[type] && (
        <p className="rounded bg-gray-100 p-3 text-sm dark:bg-gray-800">
          {ternary[type].join(" / ")}
        </p>
      )}

      {showOptions && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">Options / word bank</p>

          {draft.options.map((o,i)=>(
            <div key={i} className="flex items-center gap-2">

              <input
                aria-label={"Option "+(i+1)+" answer code"}
                className={field+" !w-20 shrink-0"}
                value={o.value}
                onChange={e=>setOption(i,"value",e.target.value)}
                required
              />

              <input
                aria-label={"Option "+(i+1)+" text"}
                className={field}
                value={o.label}
                onChange={e=>setOption(i,"label",e.target.value)}
                required
              />

              <button type="button" aria-label="Remove option"
                disabled={draft.options.length<=2}
                onClick={()=>set("options",draft.options.filter((_,j)=>j!==i))}>
                <Trash2 size={16}/>
              </button>
            </div>
          ))}

          <button type="button" disabled={draft.options.length>=26}
            onClick={addOption}
            className="flex items-center gap-1 rounded-lg border px-3 py-2 text-sm">
            <Plus size={16}/> Add option
          </button>
        </div>
      )}

      <DiagramField
        value={draft.diagramImage}
        onChange={v=>set("diagramImage",v)}
        onBusy={onBusy}
      />

      {type==="REPORT" && draft.subtype!=="Other report" && (
        <p className="text-xs text-amber-700">
          A chart, table, map or diagram is required before publishing this report.
        </p>
      )}
      {visualTypes.includes(type) && (
        <p className="text-xs text-gray-500">
          Image required for this question type. For a shared map or diagram, attach it once using the group visual editor.
        </p>
      )}
    </div>
  );
}
