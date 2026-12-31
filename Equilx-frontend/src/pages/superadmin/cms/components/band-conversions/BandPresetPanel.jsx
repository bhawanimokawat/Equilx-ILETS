import React,{
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";

import cms from "../../../../../services/super-admin/cmsService";

const common=[
  [0,0],[1,1],[2,2],[4,2.5],
  [6,3],[8,3.5],[11,4],[13,4.5],
  [16,5],[18,5.5],[23,6],[26,6.5],
  [30,7],[32,7.5],[35,8],[37,8.5],[39,9]
];

const general=[
  [0,0],[1,1],[2,2],[4,2.5],
  [6,3],[10,3.5],[15,4],[19,4.5],
  [23,5],[27,5.5],[30,6],[32,6.5],
  [34,7],[36,7.5],[37,8],[39,8.5],[40,9]
];

function table(section,category){

  const anchors=
    section==="READING"&&category==="GENERAL_TRAINING"
      ?general
      :common;

  return {
    type:"IELTS_RAW_TO_BAND",
    section,
    totalQuestions:40,

    rawScoreToBand:anchors.map(([min,band],i)=>({

      min,

      max:i+1<anchors.length
        ?anchors[i+1][0]-1
        :40,

      band

    }))
  };
}

async function snapshot(id){

  const [v,b]=await Promise.all([

    cms.getTestVersionById(id),

    cms.getBandConversionsByVersion(id)

  ]);

  const version=v.data;
  const conversions=b.data;

  if(
    version?.id!==id||
    !Array.isArray(version.modules)||
    !Array.isArray(conversions)
  ){
    throw Error(
      "Unable to verify the draft and existing conversions."
    );
  }

  const category=version.test?.category;

  if(!["ACADEMIC","GENERAL_TRAINING"].includes(category)){
    throw Error("Unknown test category.");
  }

  const rows=["LISTENING","READING"].map(section=>{

    const module=version.modules.find(
      m=>m.section===section
    );

    const verified=
      module&&
      Array.isArray(module.parts)&&
      module.parts.every(
        p=>Array.isArray(p.questions)
      );

    const marks=verified
      ?module.parts.reduce(
        (n,p)=>n+p.questions.reduce(
          (a,q)=>a+Number(q.marks),0
        ),0
      )
      :null;

    return {
      section,
      marks,
      exists:conversions.some(
        c=>c.section===section
      )
    };

  });

  return {version,category,rows};
}

const message=e=>
  e.response?.data?.message||
  e.message||
  "Operation failed.";

export default function BandPresetPanel({
  versionId,
  onSaved
}){

  const [state,setState]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");

  const lock=useRef(false);

  const load=useCallback(async()=>{

    try{

      setState(await snapshot(versionId));

    }catch(e){

      setState(null);
      setError(message(e));

    }

  },[versionId]);

  useEffect(()=>{

    load();

  },[load]);

  async function create(){

    if(lock.current)return;

    if(!window.confirm(
      "Create missing estimated practice conversions only? Existing tables will be preserved."
    ))return;

    lock.current=true;

    setBusy(true);
    setError("");
    setSuccess("");

    const created=[];

    try{

      const current=await snapshot(versionId);

      if(current.version.status!=="DRAFT"){
        throw Error("Only draft versions can be changed.");
      }

      for(const r of current.rows){

        if(r.exists||r.marks!==40)continue;

        const latest=await snapshot(versionId);

        const fresh=latest.rows.find(
          x=>x.section===r.section
        );

        if(
          latest.version.status!=="DRAFT"||
          fresh.marks!==40
        ){
          throw Error(
            "Draft changed. Refresh before continuing."
          );
        }

        if(fresh.exists)continue;

        await cms.createBandConversion({

          testVersionId:versionId,
          section:r.section,
          version:1,

          conversionTable:table(
            r.section,
            latest.category
          )

        });

        created.push(r.section);
      }

      setSuccess(
        created.length
          ?"Created: "+created.join(", ")
          :"No eligible missing conversion tables."
      );

    }catch(e){

      setError(
        (created.length
          ?"Already created: "+created.join(", ")+". "
          :""
        )+message(e)
      );

    }finally{

      await load();

      if(created.length){
        await onSaved?.();
      }

      setBusy(false);
      lock.current=false;
    }
  }

  const enabled=
    state?.version.status==="DRAFT"&&
    state.rows.some(
      r=>!r.exists&&r.marks===40
    );

  return <section className="rounded-2xl border bg-white p-5 space-y-4 dark:bg-[#211E27]">

    <div className="flex flex-wrap justify-between gap-3">

      <div>

        <h2 className="font-bold text-lg">
          One-click practice band conversions
        </h2>

        <p className="text-sm opacity-70">

          {state?.category==="GENERAL_TRAINING"
            ?"General Training"
            :state?.category==="ACADEMIC"
              ?"Academic"
              :"Checking test"
          }

          {" - "}

          Estimated practice scores, not official
          test-specific boundaries.
          Low-score ranges are local estimates.

        </p>

      </div>

      <button
        type="button"
        className="rounded-lg border px-3 py-2"
        disabled={busy}
        onClick={()=>{
          setError("");
          load();
        }}
      >
        Refresh
      </button>

    </div>

    {error&&

      <p role="alert" className="text-sm text-red-600">
        {error}
      </p>

    }

    {success&&

      <p role="status" className="text-sm text-green-600">
        {success}
      </p>

    }

    <div className="grid gap-3 sm:grid-cols-2">

      {state?.rows.map(r=>

        <div
          key={r.section}
          className="rounded-xl border p-3"
        >

          <strong>{r.section}</strong>

          <p className="text-sm mt-1">
            {r.marks??"Unverified"} / 40 marks
          </p>

          <p className={
            r.exists
              ?"text-green-600 text-sm"
              :"text-amber-600 text-sm"
          }>

            {r.exists
              ?"Existing conversion preserved"
              :r.marks===40
                ?"Ready to create"
                :"Requires exactly 40 marks for preset"
            }

          </p>

          {!r.exists&&r.marks===40&&

            <details className="mt-2 text-sm">

              <summary className="cursor-pointer">
                Preview score ranges
              </summary>

              <table className="w-full mt-2">

                <thead>
                  <tr>
                    <th className="text-left">
                      Raw score
                    </th>
                    <th>Band</th>
                  </tr>
                </thead>

                <tbody>

                  {table(
                    r.section,
                    state.category
                  ).rawScoreToBand.map(x=>

                    <tr key={x.min}>

                      <td>
                        {x.min}-{x.max}
                      </td>

                      <td className="text-center">
                        {x.band}
                      </td>

                    </tr>

                  )}

                </tbody>

              </table>

            </details>

          }

        </div>

      )}

    </div>

    <button
      type="button"
      className="rounded-xl bg-[#FF2454] px-4 py-2.5 text-white font-bold disabled:opacity-40"
      disabled={busy||!enabled}
      onClick={create}
    >

      {busy
        ?"Creating..."
        :"Create missing presets"
      }

    </button>

  </section>;
}
