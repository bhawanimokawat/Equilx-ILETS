import React,{
  useCallback,
  useEffect,
  useState
} from "react";

import cms from "../../../../../services/super-admin/cmsService";

import PartAudioManager from "./PartAudioManager";
import GroupVisualEditor from "./GroupVisualEditor";
import QuestionManager from "./QuestionManager";

const btn="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-40";

export default function DraftMediaAssignment({
  versionId
}){

  const [version,setVersion]=useState(null);
  const [error,setError]=useState("");

  const [selectedAudio,setSelectedAudio]=useState("");

  const [selectedGroup,setSelectedGroup]=useState("");

  const [loading,setLoading]=useState(false);

  const load=useCallback(async()=>{

    setLoading(true);
    setError("");

    try{

      const r=await cms.getTestVersionById(versionId);

      if(
        r.data?.id!==versionId||
        !Array.isArray(r.data.modules)
      ){
        throw Error("Unable to load media status.");
      }

      setVersion(r.data);

    }catch(e){

      setVersion(null);

      setError(
        e.response?.data?.message||
        e.message
      );

    }finally{

      setLoading(false);

    }

  },[versionId]);

  useEffect(()=>{

    load();

  },[load]);

  const parts=(version?.modules||[]).flatMap(

    m=>(m.parts||[]).map(
      p=>({...p,section:m.section})
    )

  );

  const audio=parts.filter(
    p=>p.section==="LISTENING"
  );

  const groups=parts.filter(

    p=>[
      "LISTENING",
      "READING",
      "WRITING",
      "SPEAKING"
    ].includes(p.section)

  ).flatMap(

    p=>(p.groups||[]).map(
      g=>({group:g,part:p})
    )

  );

  const activeAudio=audio.find(
    p=>p.id===selectedAudio
  );

  const activeGroup=groups.find(
    x=>x.group.id===selectedGroup
  );

  const draft=version?.status==="DRAFT";

  return <section className="rounded-2xl border bg-white p-5 space-y-4 dark:bg-[#211E27]">

    <div className="flex justify-between items-start gap-3">

      <div>

        <h2 className="text-lg font-bold">
          Quick media assignment
        </h2>

        <p className="text-sm opacity-70">
          Choose the part or group without opening
          the entire test builder.
        </p>

      </div>

      <button
        type="button"
        className={btn}
        disabled={loading}
        onClick={load}
      >

        {loading
          ?"Loading..."
          :"Refresh status"
        }

      </button>

    </div>

    {error&&

      <p role="alert" className="text-sm text-red-600">
        {error}
      </p>

    }

    {version&&<>

      {!draft&&

        <p className="text-sm text-amber-600">
          Read-only version.
        </p>

      }

      <h3 className="font-bold">

        Listening audio

        {" ("}

        {audio.filter(p=>p.audioAssetKey).length}

        /{audio.length} attached)

      </h3>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">

        {audio.map(p=>

          <button
            key={p.id}
            type="button"
            disabled={!draft||loading}
            className={btn+(
              p.id===selectedAudio
                ?" border-[#FF2454]"
                :""
            )}
            onClick={()=>setSelectedAudio(p.id)}
          >

            {p.title||"Part "+p.position}

            <span className={
              "block text-xs "+
              (p.audioAssetKey
                ?"text-green-600"
                :"text-amber-600"
              )
            }>

              {p.audioAssetKey
                ?"Attached"
                :"Missing audio"
              }

            </span>

          </button>

        )}

      </div>

      {draft&&activeAudio&&

        <PartAudioManager
          key={activeAudio.id}
          part={activeAudio}
        />

      }

      <h3 className="font-bold">
        Images, diagrams and visual layouts
      </h3>

      <select
        aria-label="Question group"
        className="w-full rounded-xl border bg-transparent p-3"
        value={selectedGroup}
        disabled={!draft||loading}
        onChange={e=>setSelectedGroup(e.target.value)}
      >

        <option value="">
          Select module, part and question group
        </option>

        {groups.map(({group:g,part:p})=>{

          const questions=(g.questions||[]).slice()
            .sort((a,b)=>a.questionNumber-b.questionNumber);

          const nums=questions.map(q=>q.questionType==="MULTIPLE_SELECT"
            ?q.questionNumber+"-"+(Number(q.questionNumber)+Number(q.marks)-1)
            :String(q.questionNumber));

          const shared=!!g.instructions?.diagramImage;

          const missing=questions.filter(q=>
            (["MAP_LABELING","DIAGRAM_LABELING"].includes(q.questionType) &&
              !q.content?.diagramImage && !shared) ||
            (q.questionType==="REPORT" && q.content?.subtype!=="Other report" &&
              !q.content?.diagramImage)
          ).map(q=>q.questionNumber);

          const label=p.section+" / Part "+p.position+" / "+
            (g.title||"Group "+g.position)+
            (nums.length?" / Q "+nums.join(", "):"")+
            (missing.length?" / Image needed Q "+missing.join(", "):shared?" / Shared image attached":"");

          return <option key={g.id} value={g.id}>

            {label}

          </option>;

        })}

      </select>

      {draft&&activeGroup&&

        <div
          key={selectedGroup}
          className="rounded-xl border p-3 space-y-3"
        >

          {["LISTENING","READING"].includes(activeGroup.part.section)&&

            <GroupVisualEditor
              group={activeGroup.group}
              onSaved={load}
            />

          }

          <QuestionManager
            group={activeGroup.group}
            part={activeGroup.part}
            section={activeGroup.part.section}
          />

        </div>

      }

      <p className="text-xs opacity-70">
        Save changes in the selected editor.
        Refresh status after attaching audio.
        Use the question editor to attach a Writing
        Task 1 diagram.
        Verify media matches the actual test before publishing.
      </p>

    </>}

  </section>;
}
