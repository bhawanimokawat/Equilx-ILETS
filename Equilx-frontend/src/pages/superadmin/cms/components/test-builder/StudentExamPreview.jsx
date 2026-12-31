import React,{useEffect,useState,useRef} from "react";
import {createPortal} from "react-dom";
import {X,Loader2} from "lucide-react";
import cmsService from "../../../../../services/super-admin/cmsService";
import ExamPage from "../../../../exam/ExamPage.jsx";
import MockTestAttemptPage from "../../../../student/MockTestAttemptPage.jsx";
import {makePreviewData} from "./studentPreviewData.js";

export default function StudentExamPreview({versionId,onClose,testType}){

    const [preview,setPreview]=useState(null);
    const [error,setError]=useState("");
    const [reload,setReload]=useState(0);
    const [section,setSection]=useState("");

    const closeRef=useRef(null);

    useEffect(()=>{

        const previous=document.activeElement;

        closeRef.current?.focus();

        const key=e=>{
            if(e.key==="Escape"){
                e.preventDefault();
                onClose();
            }
        };

        window.addEventListener("keydown",key);

        const original=document.body.style.overflow;

        document.body.style.overflow="hidden";

        return ()=>{
            document.body.style.overflow=original;
            window.removeEventListener("keydown",key);
            previous?.focus?.();
        };

    },[onClose]);

    useEffect(()=>{

        let active=true;

        setPreview(null);
        setError("");

        cmsService.getTestVersionById(versionId).then(async response=>{

            if(!active)return;

            const data=
                response?.data?.data??
                response?.data??
                response;

            const version=typeof data?.version==="object"
                ?data.version
                :data;

            if(version?.id!==versionId){
                throw new Error("Test version response does not match.");
            }

            const result=makePreviewData(version);
            const available=["LISTENING","READING","WRITING","SPEAKING"].filter(s=>result.questions.some(q=>q.testPart?.testModule?.section===s));
            if(!available.length)throw Error("No saved questions to preview.");
            let kind=testType||version.test?.testType;
            if(!["MOCK","PRACTICE"].includes(kind)&&version.test?.id){
                try{
                    const response=await cmsService.getTestById(version.test.id);
                    const data=response?.data?.data??response?.data??response;
                    kind=(data?.test??data)?.testType;
                }catch{/* Fall back to saved module structure. */}
            }
            if(!active)return;
            setSection(available[0]);

            setPreview({
                ...result,
                available,
                kind:["MOCK","PRACTICE"].includes(kind)?kind:available.length===4?"MOCK":"PRACTICE",

                loadAudio:async partId=>{

                    const res=await cmsService.getPartAudio(partId);

                    const blob=res?.data instanceof Blob
                        ?res.data
                        :res;

                    if(!(blob instanceof Blob)||!blob.size){
                        throw new Error("No audio attached.");
                    }

                    return blob;
                }
            });

        }).catch(e=>{

            if(active){
                setError(
                    e?.response?.data?.message||
                    e.message||
                    "Preview could not be loaded."
                );
            }
        });

        return ()=>{active=false;};

    },[versionId,reload,testType]);

    return createPortal(

        <div
            role="dialog"
            aria-modal="true"
            aria-label="Student exam preview"
            className="fixed inset-0 z-[1000] flex flex-col bg-[var(--card-bg)] text-[var(--text-primary)]"
        >

            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#FF2454]/30 bg-[#10265F] px-4 py-2 text-white">

                <div>
                    <b className="text-sm">
                        Student exam preview
                    </b>

                    <p className="text-xs opacity-80">
                        Draft content only. No answers,
                        recordings or results are saved.
                    </p>
                </div>

                <button
                    ref={closeRef}
                    type="button"
                    onClick={onClose}
                    className="flex shrink-0 items-center gap-2 rounded-lg border border-white/40 px-3 py-2 text-xs font-semibold"
                >
                    <X size={16}/>
                    Close preview
                </button>

            </div>

            {preview&&(
                <nav aria-label="Preview module" className="flex shrink-0 flex-wrap gap-2 border-b border-[#DCE4F5] bg-[var(--card-bg)] px-4 py-2">
                    {preview.available.map(s=>(
                        <button key={s} type="button" aria-pressed={section===s}
                          onClick={()=>setSection(s)}
                          className={"rounded-lg border px-3 py-1.5 text-sm font-bold "+(section===s?"bg-[#10265F] text-white border-[#10265F]":"border-[#DCE4F5] hover:bg-[var(--surface-bg)]")}>
                            {s[0]+s.slice(1).toLowerCase()}
                        </button>
                    ))}
                </nav>
            )}
            <div className="min-h-0 flex-1 overflow-hidden [transform:translateZ(0)]">

                {error?(
                    <div className="flex h-full flex-col items-center justify-center gap-3 p-5 text-center">

                        <p className="text-red-600">
                            {error}
                        </p>

                        <button
                            type="button"
                            onClick={()=>setReload(v=>v+1)}
                            className="rounded-lg bg-[#FF2454] px-4 py-2 text-sm font-bold text-white"
                        >
                            Retry
                        </button>

                    </div>
                ):preview?(
                    preview.kind==="MOCK"?(
                        <MockTestAttemptPage key={section} preview={preview} previewSection={section} onClosePreview={onClose}/>
                    ):(
                        <ExamPage key={section} preview={preview} previewSection={section} onClosePreview={onClose}/>
                    )
                ):(
                    <div className="flex h-full items-center justify-center gap-2">
                        <Loader2 className="animate-spin"/>
                        Loading preview...
                    </div>
                )}

            </div>

        </div>,

        document.body
    );
}
