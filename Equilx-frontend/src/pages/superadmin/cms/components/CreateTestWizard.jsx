import React,{useEffect,useRef,useState} from "react";

import cms from "../../../../services/super-admin/cmsService";
import FullMockImportPanel from "./easy-import/FullMockImportPanel";
import TestBuilder from "./test-builder/TestBuilder";
import BandConversions from "./band-conversions/BandConversions";

const field="w-full rounded-xl border border-[#DCE4F5] bg-transparent px-3 py-2.5 dark:border-gray-600";
const btn="rounded-xl border px-4 py-2.5 text-sm font-bold disabled:opacity-40";
const primary=btn+" bg-[#FF2454] text-white border-transparent";

const steps=[
  "Test details",
  "Excel import",
  "Edit & media",
  "Band conversion",
  "Review & publish"
];

const data=r=>r.data;
const err=e=>e.response?.data?.message||e.message||"Operation failed";

export default function CreateTestWizard({onVersion}){

  const [books,setBooks]=useState([]);
  const [tests,setTests]=useState([]);
  const [bookId,setBookId]=useState("");
  const [testId,setTestId]=useState("");
  const [bookName,setBookName]=useState("");
  const [title,setTitle]=useState("");
  const [number,setNumber]=useState("1");
  const [category,setCategory]=useState("ACADEMIC");
  const [testType,setTestType]=useState("MOCK");
  const [draftTestType,setDraftTestType]=useState("MOCK");
  const [version,setVersion]=useState(null);
  const [step,setStep]=useState(0);
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [existing,setExisting]=useState(false);
  const [label,setLabel]=useState("");
  const [published,setPublished]=useState(false);

  const lock=useRef(false);

  useEffect(()=>{
    let live=true;

    (async()=>{
      try{
        let items=[],page=1,last=1;

        do {
          const d=data(await cms.getBooks({
            page,
            limit:100,
            isActive:"true"
          }));

          items.push(...d.items);
          last=d.pagination.totalPages;
          page++;

        }while(page<=last);

        if(live)setBooks(items);

      }catch(e){
        if(live)setError(err(e));
      }finally{
        if(live)setLoading(false);
      }
    })();

    return()=>{live=false;};
  },[]);

  useEffect(()=>{
    let live=true;
    setTests([]);

    if(!bookId||bookId==="new")return;

    setLoading(true);

    cms.getBookById(bookId)
      .then(r=>{
        if(live)setTests(data(r).book.tests||[]);
      })
      .catch(e=>{
        if(live)setError(err(e));
      })
      .finally(()=>{
        if(live)setLoading(false);
      });

    return()=>{live=false;};

  },[bookId]);

  async function start(e){

    e.preventDefault();

    if(lock.current)return;

    lock.current=true;
    setBusy(true);
    setError("");

    try{

      let b=bookId,t=testId;

      if(!b||!t){
        throw Error("Select a book and test.");
      }

      if(b==="new"&&bookName.trim().length<2){
        throw Error("Enter a book title.");
      }

      if(t==="new"&&(
        title.trim().length<2||
        !Number.isInteger(Number(number))||
        Number(number)<1
      )){
        throw Error("Enter a title and positive test number.");
      }

      if(b==="new"){

        const book=data(await cms.createBook({
          title:bookName.trim(),
          category,
          isActive:true
        })).book;

        b=book.id;

        setBooks(old=>[...old,book]);
        setBookId(b);
      }

      if(t==="new"){

        const current=data(
          await cms.getBookById(b)
        ).book;

        if(current.tests.some(
          x=>x.testNumber===Number(number)
        )){
          throw Error(
            "That test number already exists. Select the existing test."
          );
        }

        const test=data(await cms.createTest(b,{
          title:title.trim(),
          testNumber:Number(number),
          category,
          testType
        })).test;

        t=test.id;

        setTests(old=>[...old,test]);
        setTestId(t);
      }

      const test=data(
        await cms.getTestById(t)
      ).test;

      if(!["MOCK","PRACTICE"].includes(test.testType)){
        throw Error("Unable to determine test type.");
      }

      let v=test.versions.find(
        x=>x.status==="DRAFT"
      );

      if(!v){

        if(
          test.versions.length&&
          !window.confirm(
            "No draft exists. Create a new EMPTY version? Published content will not be copied."
          )
        )return;

        v=data(
          await cms.createTestVersion(t)
        );
      }

      const m=data(
        await cms.getModulesByVersion(v.id)
      );

      const modules=Array.isArray(m)
        ?m
        :m?.items||m?.modules;

      if(!Array.isArray(modules)){
        throw Error("Unable to verify draft modules.");
      }

      setLabel(
        test.book.title+
        " / "+test.title+
        " / "+(test.testType==="PRACTICE"?"Practice":"Mock")+
        " / Version "+v.version
      );

      setDraftTestType(test.testType);
      setVersion(v);
      onVersion?.(v);
      setExisting(modules.length>0);
      setStep(modules.length?2:1);

    }catch(e){

      setError(err(e));

    }finally{

      lock.current=false;
      setBusy(false);
    }
  }

  function reset(){

    if(!window.confirm(
      "Return to test selection? Saved draft content is retained."
    ))return;

    setVersion(null);
    setPublished(false);
    setStep(0);
    setError("");
  }

  return <div className="space-y-5">

    <div className="grid gap-2 sm:grid-cols-5">

      {steps.map((name,i)=>
        <button
          type="button"
          key={name}
          disabled={busy||i===0||!version||published}
          onClick={()=>setStep(i)}
          className={btn+(
            step===i
              ?" bg-[#10265F] text-white"
              :" bg-white dark:bg-[#211E27]"
          )}
        >
          {i+1}. {name}
        </button>
      )}

    </div>

    {version&&
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 dark:bg-[#211E27]">

        <strong>
          {label} {published?" - Published":" - Draft"}
        </strong>

        <button
          className={btn}
          disabled={busy}
          onClick={reset}
        >
          Change test
        </button>

      </div>
    }

    {error&&
      <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700">
        {error}
      </p>
    }

    {!version&&

      <form
        onSubmit={start}
        className="grid gap-4 rounded-2xl border bg-white p-5 dark:bg-[#211E27] md:grid-cols-2"
      >

        <label>

          Book

          <select
            className={field}
            value={bookId}
            disabled={busy||loading}
            onChange={e=>{
              setBookId(e.target.value);
              setTestId(e.target.value==="new"?"new":"");
              setError("");
            }}
            required
          >

            <option value="">Select book</option>
            <option value="new">+ Create new book</option>

            {books.map(b=>
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            )}

          </select>

        </label>

        {bookId==="new"&&
          <label>

            New book name

            <input
              className={field}
              value={bookName}
              onChange={e=>setBookName(e.target.value)}
              disabled={busy}
              required
            />

          </label>
        }

        <label>

          Test

          <select
            className={field}
            value={testId}
            disabled={busy||loading||!bookId||bookId==="new"}
            onChange={e=>setTestId(e.target.value)}
            required
          >

            <option value="">Select test</option>
            <option value="new">+ Create new test</option>

            {tests.map(t=>
              <option key={t.id} value={t.id}>
                {t.testNumber}. {t.title}{t.testType==="PRACTICE"?" (Practice)":t.testType==="MOCK"?" (Mock)":""}
              </option>
            )}

          </select>

        </label>

        {testId==="new"&&<>

          <label>

            Test type

            <select
              className={field}
              value={testType}
              disabled={busy}
              onChange={e=>setTestType(e.target.value)}
              required
            >
              <option value="MOCK">Full Mock Test</option>
              <option value="PRACTICE">Full Practice Test</option>
            </select>

            <span className="mt-1 block text-xs opacity-70">
              Both use one Excel workbook with all four modules.
              Practice modules appear separately in the student portal.
            </span>

          </label>

          <label>

            Test title

            <input
              className={field}
              value={title}
              disabled={busy}
              onChange={e=>setTitle(e.target.value)}
              required
              maxLength={200}
            />

          </label>

          <label>

            Test number

            <input
              type="number"
              min="1"
              className={field}
              value={number}
              disabled={busy}
              onChange={e=>setNumber(e.target.value)}
              required
            />

          </label>

          <label>

            Category

            <select
              className={field}
              value={category}
              disabled={busy}
              onChange={e=>setCategory(e.target.value)}
            >

              <option value="ACADEMIC">Academic</option>
              <option value="GENERAL_TRAINING">General Training</option>

            </select>

          </label>

        </>}

        <div className="md:col-span-2">

          <button
            className={primary}
            disabled={busy||loading||!bookId||!testId}
          >
            {busy?"Opening draft...":"Continue to draft"}
          </button>

          <p className="mt-2 text-xs opacity-70">
            The latest draft is selected automatically.
            No version ID needed.
          </p>

        </div>

      </form>
    }

    {version&&step===1&&<>

      <FullMockImportPanel
        key={version.id}
        testType={draftTestType}
        version={version.id}
        disabled={published||busy}
        existing={existing}
        setBusy={setBusy}
        onImported={()=>{
          setExisting(true);
          setStep(2);
        }}
      />

      <button
        className={btn}
        disabled={busy}
        onClick={()=>setStep(2)}
      >
        Continue to editor
      </button>

    </>}

    {version&&(step===2||step===4)&&

      <TestBuilder
        key={version.id+"-"+step}
        selectedVersion={version}
        workflowMode={step===2?"edit":"review"}
        testType={draftTestType}
        onPublished={v=>{
          setPublished(true);
          setVersion(v);
          onVersion?.(v);
        }}
      />

    }

    {version&&step===3&&

      <BandConversions
        key={version.id}
        initialVersionId={version.id}
      />

    }

    {version&&!published&&step>=2&&step<4&&

      <div className="flex justify-end">

        <button
          className={primary}
          disabled={busy}
          onClick={()=>setStep(step+1)}
        >
          Continue: {steps[step+1]}
        </button>

      </div>

    }

  </div>;
}
