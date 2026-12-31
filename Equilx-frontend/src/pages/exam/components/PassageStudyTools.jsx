import React,{useEffect,useMemo,useRef,useState} from "react";

import {
    Highlighter,
    Eraser,
    NotebookPen,
    X
} from "lucide-react";

import {
    mergeRanges,
    removeRanges,
    renderSegments,
    annotationPrefix
} from "./passageAnnotations.js";

const button="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[var(--border-color)] px-2.5 py-1.5 text-xs font-semibold hover:bg-[var(--surface-bg)] disabled:opacity-40 disabled:cursor-not-allowed";

function read(key,lengths) {
    try {
        const data=JSON.parse(sessionStorage.getItem(key)||"{}");

        return {
            ranges:mergeRanges(data.ranges,lengths).slice(0,300),
            note:typeof data.note==="string"
                ? data.note.slice(0,4000)
                : ""
        };

    } catch {
        return {ranges:[],note:""};
    }
}

export default function PassageStudyTools({
    attemptId,
    partKey,
    passage,
    fallback,
    disabled=false,
    persist=true
}) {

    const text=typeof passage==="string"
        ? passage
        : typeof passage?.text==="string"
            ? passage.text
            : typeof passage?.content==="string"
                ? passage.content
                : null;

    const paragraphs=useMemo(
        ()=>text===null
            ? []
            : text.split(/\n+/).map(p=>p.trim()).filter(Boolean),
        [text]
    );

    const lengths=useMemo(
        ()=>paragraphs.map(p=>p.length),
        [paragraphs]
    );

    const storageKey=
        annotationPrefix(attemptId)+encodeURIComponent(partKey);

    const [data,setData]=useState(()=>persist?read(storageKey,lengths):{ranges:[],note:""});
    const [selection,setSelection]=useState([]);
    const [showNotes,setShowNotes]=useState(false);
    const [storageError,setStorageError]=useState(false);
    const [notice,setNotice]=useState("");

    const root=useRef(null);
    const selected=useRef([]);

    useEffect(()=>{
        if(disabled||!persist)return;

        try {
            sessionStorage.setItem(
                storageKey,
                JSON.stringify(data)
            );

            setStorageError(false);

        } catch {
            setStorageError(true);
        }

    },[storageKey,data,disabled,persist]);

    useEffect(()=>{
        if(disabled)return;

        const capture=()=>{

            const sel=window.getSelection();
            const body=root.current;

            if(!sel || sel.isCollapsed || !sel.rangeCount || !body) {
                selected.current=[];
                setSelection([]);
                return;
            }

            const range=sel.getRangeAt(0);

            if(!body.contains(range.startContainer) ||
                !body.contains(range.endContainer)) {

                selected.current=[];
                setSelection([]);
                return;
            }

            const slices=[];

            body.querySelectorAll("[data-passage-paragraph]").forEach(p=>{

                if(!range.intersectsNode(p))return;

                const paragraph=Number(p.dataset.passageParagraph);

                let start=0;
                let end=lengths[paragraph];

                if(p.contains(range.startContainer)) {

                    const prefix=document.createRange();

                    prefix.selectNodeContents(p);

                    prefix.setEnd(
                        range.startContainer,
                        range.startOffset
                    );

                    start=prefix.toString().length;
                }

                if(p.contains(range.endContainer)) {

                    const prefix=document.createRange();

                    prefix.selectNodeContents(p);

                    prefix.setEnd(
                        range.endContainer,
                        range.endOffset
                    );

                    end=prefix.toString().length;
                }

                if(end>start) {
                    slices.push({paragraph,start,end});
                }
            });

            selected.current=mergeRanges(slices,lengths);

            setSelection(selected.current);
        };

        document.addEventListener(
            "selectionchange",
            capture
        );

        return ()=>document.removeEventListener(
            "selectionchange",
            capture
        );

    },[lengths,disabled]);

    const apply=remove=>{

        if(disabled || !selected.current.length)return;

        const next=remove
            ? removeRanges(
                data.ranges,
                selected.current,
                lengths
            )
            : mergeRanges(
                [...data.ranges,...selected.current],
                lengths
            );

        if(next.length>300) {
            setNotice(
                "Highlight limit reached. Remove a highlight first."
            );
            return;
        }

        setData(prev=>({...prev,ranges:next}));

        setNotice("");
        selected.current=[];
        setSelection([]);

        window.getSelection()?.removeAllRanges();
    };

    const clear=()=>{

        if(disabled || !data.ranges.length)return;

        if(window.confirm("Clear all highlights in this passage?")) {
            setData(prev=>({...prev,ranges:[]}));
        }
    };

    return (
        <div>
            <div className="sticky top-0 z-10 -mx-2 mb-4 rounded-lg border border-[var(--border-color)] bg-[var(--card-bg)] p-2">

                <div className="flex flex-wrap items-center gap-2">

                    <button
                        type="button"
                        className={button}
                        disabled={disabled||!selection.length}
                        onMouseDown={e=>e.preventDefault()}
                        onClick={()=>apply(false)}
                    >
                        <Highlighter size={15}/>
                        Highlight
                    </button>

                    <button
                        type="button"
                        className={button}
                        disabled={disabled||!selection.length}
                        onMouseDown={e=>e.preventDefault()}
                        onClick={()=>apply(true)}
                    >
                        <Eraser size={15}/>
                        Remove
                    </button>

                    <button
                        type="button"
                        className={button}
                        disabled={disabled||!data.ranges.length}
                        onClick={clear}
                    >
                        Clear highlights
                    </button>

                    <button
                        type="button"
                        className={button}
                        aria-expanded={showNotes}
                        onClick={()=>setShowNotes(v=>!v)}
                    >
                        <NotebookPen size={15}/>
                        Notes{data.note.trim()?" *":""}
                    </button>

                </div>

                <p className="mt-2 text-xs text-[var(--text-muted)]">
                    {paragraphs.length
                        ? "Select passage text to highlight or remove."
                        : "Highlighting is unavailable for this passage format."}
                    {" "}Notes are private to this browser tab.
                </p>

                {(storageError||notice)&&(
                    <p role="status" className="mt-1 text-xs text-amber-600">
                        {storageError
                            ? "Browser storage unavailable; changes last until you leave this passage."
                            : notice}
                    </p>
                )}

                {showNotes&&(
                    <div className="mt-3">

                        <div className="mb-1 flex items-center justify-between">

                            <label
                                htmlFor="passage-notes"
                                className="text-xs font-bold"
                            >
                                Personal notes
                            </label>

                            <button
                                type="button"
                                aria-label="Close notes"
                                onClick={()=>setShowNotes(false)}
                            >
                                <X size={16}/>
                            </button>

                        </div>

                        <textarea
                            id="passage-notes"
                            value={data.note}
                            maxLength={4000}
                            disabled={disabled}
                            rows={4}
                            onChange={e=>setData(prev=>({
                                ...prev,
                                note:e.target.value
                            }))}
                            className="w-full resize-y rounded-lg border border-[var(--border-color)] bg-[var(--input-bg)] p-2 text-sm"
                            placeholder="Write notes for this passage..."
                        />

                        <p className="text-right text-xs text-[var(--text-muted)]">
                            {data.note.length}/4000
                        </p>

                    </div>
                )}

            </div>

            {paragraphs.length?(
                <div
                    ref={root}
                    className="select-text space-y-5 whitespace-pre-wrap leading-[2.1]"
                >
                    {paragraphs.map((p,i)=>(
                        <p key={i} data-passage-paragraph={i}>

                            {renderSegments(
                                p,
                                data.ranges.filter(r=>r.paragraph===i)
                            ).map((segment,j)=>segment.marked?(
                                <mark
                                    key={j}
                                    className="rounded-sm bg-[#FDE68A] text-[#382D0B]"
                                >
                                    {segment.text}
                                </mark>
                            ):(
                                <React.Fragment key={j}>
                                    {segment.text}
                                </React.Fragment>
                            ))}

                        </p>
                    ))}
                </div>
            ):fallback}
        </div>
    );
}
