import React,{
  useEffect,
  useRef,
  useState
} from "react";

import cms from "../../../../../services/super-admin/cmsService";

import {
  ternary,
  choiceTypes
} from "./questionFormats";

const fields=[
  "prompt","question","questionText",
  "task","text","statement","sentence","summary"
];

const textField=q=>fields.find(
  k=>typeof q.content?.[k]==="string"&&q.content[k].trim()
);

const prompt=q=>q.content?.[textField(q)]||"";

const objective=q=>[
  "LISTENING","READING"
].includes(q.section);

const accepted=q=>
  Array.isArray(q.answerKey?.acceptedAnswers)
    ?q.answerKey.acceptedAnswers.map(String).join("|")
    :"";

const normal=v=>String(v).trim().toUpperCase();

const msg=e=>
  e.response?.data?.message||
  e.message||
  "Request failed.";

const btn="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-40";

const field="w-full rounded-lg border bg-transparent p-2 text-sm";

function codes(q){

  const content=q.content||{};

  if(ternary[q.questionType]){
    return ternary[q.questionType];
  }

  const raw=
    content.options||
    content.choices||
    content.answers;

  return Array.isArray(raw)
    ?raw.map((o,i)=>String(
      typeof o==="string"
        ?o
        :o?.value??o?.id??o?.text??o?.label??i
    ))
    :[];
}

function answerPayload(q,value){

  const values=value.split("|")
    .map(x=>x.trim())
    .filter(Boolean);

  if(
    !values.length||
    new Set(values.map(normal)).size!==values.length
  ){
    throw Error("Enter distinct non-empty answers.");
  }

  const multiple=q.questionType==="MULTIPLE_SELECT";
  const count=Number(q.marks);
  const options=codes(q);

  const choice=
    choiceTypes.includes(q.questionType)||
    q.content?.responseMode==="options"||
    Boolean(ternary[q.questionType])||
    options.length>0;

  if(
    choice&&(
      !options.length||
      values.some(
        v=>!options.some(o=>normal(o)===normal(v))
      )
    )
  ){
    throw Error("Use only displayed answer codes.");
  }

  if(
    multiple&&(
      ![2,3].includes(count)||
      values.length!==count
    )
  ){
    throw Error(
      "Select exactly "+count+" correct options."
    );
  }

  if(
    !multiple&&(
      count!==1||
      (choice&&values.length!==1)
    )
  ){
    throw Error(
      "One mark and one correct option required for choice questions."
    );
  }

  const expected=multiple
    ?"MULTI_SELECT"
    :"EXACT_MATCH";

  const rules=q.answerKey?.markingRules;

  if(
    q.answerKey&&(
      !rules||
      rules.type!==expected||
      Number(rules.marks??1)!==count
    )
  ){
    throw Error(
      "Fix existing marking rules in the individual question editor first."
    );
  }

  if(
    choice&&rules?.caseSensitive&&
    values.some(v=>!options.includes(v))
  ){
    throw Error("Answer code must match case.");
  }

  return {

    acceptedAnswers:values,

    ...(!q.answerKey
      ?{
        markingRules:{
          type:expected,
          marks:count,
          caseSensitive:false,
          trimWhitespace:true
        }
      }
      :{}
    )

  };
}

async function getKey(id){

  try{

    return (
      await cms.getAnswerKeyByQuestion(id)
    ).data;

  }catch(e){

    if(e.response?.status===404)return null;

    throw e;

  }
}

export default function BulkQuestionEditor({
  versionId,
  onSaved
}){

  const [rows,setRows]=useState([]);
  const [mode,setMode]=useState("prompt");
  const [section,setSection]=useState("LISTENING");
  const [edits,setEdits]=useState({});
  const [busy,setBusy]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const [error,setError]=useState("");
  const [results,setResults]=useState([]);

  const lock=useRef(false);

  async function load(){

    if(
      Object.keys(edits).length&&
      !window.confirm(
        "Discard unsaved bulk edits and reload?"
      )
    )return;

    setBusy(true);
    setError("");
    setResults([]);

    try{

      const v=(
        await cms.getTestVersionById(versionId)
      ).data;

      if(
        v?.id!==versionId||
        v.status!=="DRAFT"||
        !Array.isArray(v.modules)
      ){
        throw Error(
          "Only a verified draft can be edited."
        );
      }

      const list=v.modules.flatMap(

        m=>(m.parts||[]).flatMap(

          p=>(p.questions||[]).map(q=>({

            ...q,

            section:m.section,

            partTitle:p.title||"Part "+p.position

          }))

        )

      );

      setRows(list);
      setEdits({});
      setLoaded(true);

    }catch(e){

      setError(msg(e));
      setLoaded(false);

    }finally{

      setBusy(false);

    }
  }

  function changeMode(next){

    if(
      Object.keys(edits).length&&
      !window.confirm(
        "Discard unsaved bulk edits and change mode?"
      )
    )return;

    setMode(next);
    setEdits({});
    setResults([]);

    if(
      next==="answer"&&
      !["LISTENING","READING"].includes(section)
    ){
      setSection("LISTENING");
    }
  }

  function change(q,value){

    const old=mode==="prompt"
      ?prompt(q)
      :accepted(q);

    setEdits(prev=>{

      const next={...prev};

      if(value===old){
        delete next[q.id];
      }else{
        next[q.id]=value;
      }

      return next;

    });
  }

  async function save(){

    const items=rows.filter(

      q=>Object.prototype.hasOwnProperty.call(
        edits,q.id
      )

    );

    if(lock.current||!items.length)return;

    if(items.length>25){

      setError(
        "Save up to 25 changed questions per batch."
      );

      return;
    }

    if(!window.confirm(
      "Save "+items.length+" changed "+
      (mode==="prompt"?"question texts":"answer keys")+
      "? Each is saved separately."
    ))return;

    lock.current=true;

    setBusy(true);
    setError("");
    setResults([]);

    for(const q of items){

      try{

        const current=(
          await cms.getQuestionById(q.id)
        ).data;

        const version=
          current?.testPart?.testModule?.testVersion;

        if(
          version?.id!==versionId||
          version.status!=="DRAFT"||
          current.updatedAt!==q.updatedAt
        ){
          throw Error(
            "Question changed on server. Reload and review."
          );
        }

        let next;

        if(mode==="prompt"){

          const field=textField(current);

          const value=edits[q.id].trim();

          if(!field||!value){

            throw Error(
              "Existing text field and non-empty text required."
            );

          }

          const content={...current.content};

          const old=content[field];

          for(const k of fields){

            if(content[k]===old){

              content[k]=value;

            }

          }

          if(
            new TextEncoder()
              .encode(JSON.stringify(content)).length>90000
          ){
            throw Error(
              "Question content is too large."
            );
          }

          const r=await cms.updateQuestion(
            q.id,
            {content}
          );

          const updated=r.data;

          if(updated?.id!==q.id){

            throw Error(
              "Question save could not be confirmed. Reload."
            );

          }

          next={...q,...updated};

        }else{

          if(!objective(q)){

            throw Error(
              "Only objective answer keys are supported."
            );

          }

          const key=await getKey(q.id);

          if(

            (key?.id||null)!==
              (q.answerKey?.id||null)||

            JSON.stringify(key?.acceptedAnswers)!==
              JSON.stringify(q.answerKey?.acceptedAnswers)||

            JSON.stringify(key?.markingRules)!==
              JSON.stringify(q.answerKey?.markingRules)

          ){
            throw Error(
              "Answer key changed on server. Reload and review."
            );
          }

          const payload=answerPayload(

            {...current,answerKey:key},

            edits[q.id]

          );

          const r=key

            ?await cms.updateAnswerKey(
              key.id,payload
            )

            :await cms.createAnswerKey({
              questionId:q.id,
              ...payload
            });

          if(!r.data?.id){

            throw Error(
              "Answer save could not be confirmed. Reload."
            );

          }

          next={
            ...q,
            answerKey:r.data
          };

        }

        setRows(prev=>

          prev.map(x=>

            x.id===q.id?next:x

          )

        );

        setEdits(prev=>{

          const n={...prev};

          delete n[q.id];

          return n;

        });

        setResults(prev=>[

          ...prev,

          {
            id:q.id,
            label:q.section+" Q"+q.questionNumber,
            ok:true,
            message:"Saved"
          }

        ]);

      }catch(e){

        setResults(prev=>[

          ...prev,

          {
            id:q.id,
            label:q.section+" Q"+q.questionNumber,
            ok:false,
            message:msg(e)
          }

        ]);

      }
    }

    setBusy(false);

    lock.current=false;

    onSaved?.();
  }

  const visible=rows.filter(

    q=>q.section===section&&
    (mode==="prompt"||objective(q))

  );

  return <section className="rounded-2xl border bg-white p-5 space-y-4 dark:bg-[#211E27]">

    <div className="flex flex-wrap items-center justify-between gap-2">

      <div>

        <h2 className="text-lg font-bold">
          Bulk question editor
        </h2>

        <p className="text-sm opacity-70">
          Edit many question texts or answer keys
          without opening individual forms.
        </p>

      </div>

      <button
        type="button"
        className={btn}
        disabled={busy}
        onClick={load}
      >

        {loaded
          ?"Reload questions"
          :"Load draft questions"
        }

      </button>

    </div>

    {error&&

      <p role="alert" className="text-red-600 text-sm">
        {error}
      </p>

    }

    {loaded&&<>

      <div className="flex flex-wrap gap-2">

        <select
          aria-label="Bulk edit mode"
          className="rounded-lg border bg-transparent p-2"
          value={mode}
          disabled={busy}
          onChange={e=>changeMode(e.target.value)}
        >

          <option value="prompt">
            Question texts
          </option>

          <option value="answer">
            Answer keys
          </option>

        </select>

        <select
          aria-label="Section"
          className="rounded-lg border bg-transparent p-2"
          value={section}
          disabled={busy}
          onChange={e=>setSection(e.target.value)}
        >

          {(mode==="answer"

            ?["LISTENING","READING"]

            :["LISTENING","READING","WRITING","SPEAKING"]

          ).map(s=>

            <option key={s}>{s}</option>

          )}

        </select>

        <button
          type="button"
          className="rounded-lg bg-[#FF2454] px-3 py-2 text-sm font-bold text-white disabled:opacity-40"
          disabled={busy||!Object.keys(edits).length}
          onClick={save}
        >

          {busy

            ?"Saving..."

            :"Save "+Object.keys(edits).length+" changed rows"

          }

        </button>

      </div>

      <p className="text-xs opacity-70">
        Use | between alternative answers or correct
        multiple selections. Changes across sections
        are included in the batch.
        Maximum 25 per save.
        No question types, marks, media, scoring rules
        or options are changed.
      </p>

      <div className="max-h-[600px] overflow-auto rounded-xl border divide-y">

        {visible.map(q=>

          <div
            key={q.id}
            className="p-3 space-y-2"
          >

            <div className="flex flex-wrap items-center gap-2">

              <strong>
                Q{q.questionNumber}
              </strong>

              <span className="text-xs opacity-70">
                {q.partTitle} - {q.questionType}
              </span>

              {Object.prototype.hasOwnProperty.call(
                edits,q.id
              )&&

                <span className="text-xs text-amber-600">
                  Unsaved
                </span>

              }

            </div>

            {mode==="answer"&&<>

              <p className="text-sm whitespace-pre-wrap">
                {prompt(q)}
              </p>

              {codes(q).length>0&&

                <p className="text-xs opacity-70">
                  Codes: {codes(q).join(", ")}
                </p>

              }

            </>}

            <textarea
              aria-label={"Q"+q.questionNumber+" "+mode}
              className={field}
              rows={mode==="prompt"?3:1}
              disabled={
                busy||
                (mode==="prompt"&&!textField(q))
              }
              value={edits[q.id]??(
                mode==="prompt"
                  ?prompt(q)
                  :accepted(q)
              )}
              onChange={e=>change(q,e.target.value)}
            />

            {mode==="prompt"&&!textField(q)&&

              <p className="text-xs opacity-70">
                Use individual editor for this question.
              </p>

            }

          </div>

        )}

        {!visible.length&&

          <p className="p-3 text-sm">
            No questions in this section.
          </p>

        }

      </div>

    </>}

    {results.length>0&&

      <div className="space-y-2">

        <strong>

          Save results: {results.filter(r=>r.ok).length}

          {" saved / "}

          {results.filter(r=>!r.ok).length} failed

        </strong>

        {results.map(r=>

          <p
            key={r.id}
            className={
              "text-sm "+
              (r.ok?"text-green-600":"text-red-600")
            }
          >
            {r.label}: {r.message}
          </p>

        )}

      </div>

    }

  </section>;
}
