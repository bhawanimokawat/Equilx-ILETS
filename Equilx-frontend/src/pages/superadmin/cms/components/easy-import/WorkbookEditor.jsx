import React,{
  useEffect,
  useState
} from "react";

import {
  HEADERS,
  questionHeaders,
  allowed,
  partCount
} from "./excelContent.js";

const input="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 dark:border-gray-600";

const btn="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-40";

export default function WorkbookEditor({
  workbook,
  section,
  disabled,
  onEdit,
  error=""
}){

  const sheets=workbook.worksheets.filter(
    s=>s.state==="visible"&&
    /(^| )(Questions|Passages)$/.test(s.name)
  );

  const [name,setName]=useState(sheets[0]?.name);

  const [row,setRow]=useState(2);

  const [,refresh]=useState(0);

  const sheet=workbook.getWorksheet(name);

  const passage=name?.endsWith("Passages");

  const module=section==="FULL_MOCK"
    ?name?.split(" ")[0]
    :section;

  const headers=passage
    ?["Part","Passage"]
    :sheet?questionHeaders(sheet):HEADERS;

  const limit=passage?10:500;

  const max=Math.min(
    limit,
    Math.max(row,sheet?.rowCount||2,2)
  );

  useEffect(()=>{

    const match=error.match(/Excel row ([0-9]+)/i);

    if(!match)return;

    const target=section==="FULL_MOCK"
      ?error.split(":")[0]+" Questions"
      :"Questions";

    const targetSheet=workbook.getWorksheet(target);

    const n=Number(match[1]);

    if(targetSheet&&n>=2&&n<=500){
      setName(target);
      setRow(n);
    }

  },[error,section,workbook]);

  if(!sheet)return null;

  function change(i,value){

    sheet.getRow(row).getCell(i+1).value=
      value===""?null:value;

    refresh(n=>n+1);

    onEdit();
  }

  function clear(){

    if(!window.confirm(
      "Clear all cells in this row?"
    ))return;

    headers.forEach((_,i)=>{

      sheet.getRow(row).getCell(i+1).value=null;

    });

    refresh(n=>n+1);

    onEdit();
  }

  return <div className="space-y-4 rounded-2xl border border-gray-200 p-4 dark:border-gray-700">

    <div>

      <h3 className="font-bold text-lg">
        Edit Excel content
      </h3>

      <p className="mt-1 text-sm opacity-70">
        Changes are temporary until you validate and import.
        Leaving this page or uploading a different file
        discards unimported edits.
      </p>

    </div>

    <div className="grid gap-3 sm:grid-cols-2">

      <label className="text-sm font-semibold">

        Worksheet

        <select
          className={input+" mt-1"}
          value={name}
          disabled={disabled}
          onChange={e=>{
            setName(e.target.value);
            setRow(2);
          }}
        >

          {sheets.map(s=>
            <option key={s.name}>
              {s.name}
            </option>
          )}

        </select>

      </label>

      <label className="text-sm font-semibold">

        Select row

        <select
          className={input+" mt-1"}
          value={row}
          disabled={disabled}
          onChange={e=>setRow(Number(e.target.value))}
        >

          {Array.from(
            {length:max-1},
            (_,i)=>i+2
          ).map(n=>

            <option key={n} value={n}>

              Row {n}

              {sheet.getRow(n).getCell(passage?1:2).text
                ?" - "+(passage?"Part ":"Q")+
                  sheet.getRow(n).getCell(passage?1:2).text
                :""
              }

            </option>
          )}

        </select>

      </label>

    </div>

    <div className="flex flex-wrap gap-2">

      <button
        type="button"
        className={btn}
        disabled={disabled||row<=2}
        onClick={()=>setRow(n=>n-1)}
      >
        Previous
      </button>

      <button
        type="button"
        className={btn}
        disabled={disabled||row>=max}
        onClick={()=>setRow(n=>n+1)}
      >
        Next
      </button>

      <button
        type="button"
        className={btn}
        disabled={disabled||max>=limit}
        onClick={()=>setRow(max+1)}
      >
        + Add row
      </button>

      <button
        type="button"
        className={btn+" text-red-600"}
        disabled={disabled}
        onClick={clear}
      >
        Clear row
      </button>

    </div>

    {error&&

      <p
        role="alert"
        className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
      >
        {error}
      </p>

    }

    <div className="grid gap-3 sm:grid-cols-2">

      {headers.map((heading,i)=>{

        const value=
          sheet.getRow(row).getCell(i+1).text||"";

        const long=[
          "Question",
          "Passage",
          "Instructions"
        ].includes(heading);

        return <label
          key={heading}
          className={
            "text-sm font-medium "+
            (long?"sm:col-span-2":"")
          }
        >

          {heading}

          {heading==="Type"?(

            <select
              className={input+" mt-1"}
              value={value}
              disabled={disabled}
              onChange={e=>change(i,e.target.value)}
            >

              <option value="">
                Select question type
              </option>

              {value&&!allowed(module).includes(value)&&

                <option value={value}>
                  {value} (check type)
                </option>

              }

              {allowed(module).map(t=>

                <option key={t}>{t}</option>

              )}

            </select>

          ):heading==="Part"?(

            <select
              className={input+" mt-1"}
              value={value}
              disabled={disabled}
              onChange={e=>change(i,e.target.value)}
            >

              <option value="">
                Select part
              </option>

              {value&&!Array.from(
                {length:partCount[module]||3},
                (_,j)=>String(j+1)
              ).includes(value)&&

                <option value={value}>
                  {value} (check part)
                </option>

              }

              {Array.from(
                {length:partCount[module]||3},
                (_,j)=>j+1
              ).map(p=>

                <option key={p}>{p}</option>

              )}

            </select>

          ):(

            <textarea
              className={input+" mt-1"}
              rows={heading==="Passage"?12:long?4:1}
              value={value}
              disabled={disabled}
              onChange={e=>change(i,e.target.value)}
            />

          )}

        </label>;

      })}

    </div>

    <p className="text-xs opacity-70">
      Validate again after every change.
      The original Excel file is not modified.
    </p>

  </div>;
}
