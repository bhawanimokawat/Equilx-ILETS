import React,{
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";

import cms from "../../../../../services/super-admin/cmsService";

const btn="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-40";

export default function LiveValidationPanel({
  versionId
}){

  const [result,setResult]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [stamp,setStamp]=useState(null);
  const [auto,setAuto]=useState(true);

  const live=useRef(false);
  const lock=useRef(false);

  const check=useCallback(async()=>{

    if(lock.current||!live.current)return;

    lock.current=true;

    setBusy(true);
    setError("");

    try{

      const r=await cms.getValidationPreview(versionId);

      const d=r.data;

      if(
        d?.testVersionId!==versionId||
        typeof d.valid!=="boolean"||
        !Array.isArray(d.errors)||
        !Array.isArray(d.warnings)
      ){
        throw Error("Invalid validation response.");
      }

      if(live.current){

        setResult(d);
        setStamp(new Date());

      }

    }catch(e){

      if(live.current){

        setResult(null);

        setError(
          e.response?.data?.message||
          e.message
        );

      }

    }finally{

      lock.current=false;

      if(live.current)setBusy(false);

    }

  },[versionId]);

  useEffect(()=>{

    live.current=true;

    check();

    return()=>{

      live.current=false;

    };

  },[check]);

  useEffect(()=>{

    if(!auto)return;

    const timer=setInterval(()=>{

      if(document.visibilityState==="visible"){
        check();
      }

    },20000);

    return()=>clearInterval(timer);

  },[auto,check]);

  return <section className="rounded-2xl border bg-white p-5 space-y-4 dark:bg-[#211E27]">

    <div className="flex flex-wrap items-center justify-between gap-2">

      <div>

        <h2 className="font-bold text-lg">
          Live readiness check
        </h2>

        <p className="text-xs opacity-70">

          {stamp
            ?"Last checked "+stamp.toLocaleTimeString()
            :"Checking saved draft only"
          }

          {busy?" - Checking...":""}

        </p>

      </div>

      <div className="flex items-center gap-3">

        <label className="text-sm">

          <input
            type="checkbox"
            checked={auto}
            onChange={e=>setAuto(e.target.checked)}
          />

          {" Auto refresh"}

        </label>

        <button
          type="button"
          className={btn}
          disabled={busy}
          onClick={check}
        >
          Check now
        </button>

      </div>

    </div>

    {error&&

      <p role="alert" className="text-sm text-red-600">
        {error}
      </p>

    }

    {result&&<>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">

        {[
          ["Modules",result.summary?.modules],
          ["Questions",result.summary?.questions],
          ["Errors",result.errors.length],
          ["Warnings",result.warnings.length]
        ].map(([label,value])=>

          <div
            className="rounded-xl border p-3"
            key={label}
          >

            <p className="text-xs opacity-70">
              {label}
            </p>

            <strong className="text-xl">
              {value??"-"}
            </strong>

          </div>

        )}

      </div>

      <p className={
        result.valid
          ?"text-green-600 font-semibold"
          :"text-red-600 font-semibold"
      }>

        {result.valid
          ?"Saved draft passed validation"
          :"Fix errors before publishing"
        }

      </p>

      {[
        ["Errors",result.errors,"text-red-600"],
        ["Warnings",result.warnings,"text-amber-600"]
      ].map(([label,items,color])=>

        items.length>0&&

        <details
          key={label}
          open={label==="Errors"}
          className="rounded-xl border p-3"
        >

          <summary className={"cursor-pointer font-bold "+color}>
            {label} ({items.length})
          </summary>

          <ul className="mt-2 space-y-2">

            {items.map((item,i)=>

              <li key={i} className="text-sm">

                <strong className={color}>
                  {item.code}
                </strong>

                <p>{item.message}</p>

              </li>

            )}

          </ul>

        </details>

      )}

      <p className="text-xs opacity-70">
        Checks run on saved content every 20 seconds
        while visible. Final Validate Test and
        Publish Test are unchanged.
      </p>

    </>}

  </section>;
}
