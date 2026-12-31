import React, { useEffect, useMemo, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
    ArrowLeft, ArrowRight, ArrowLeftRight, Maximize2,
    Menu, Mic, Upload, Volume2, Send, Clock3, Check,
    Headphones, BookOpen, PenLine, FileText, X
} from "lucide-react";

import attemptService from "../../services/student/attemptService";
import resultService from "../../services/student/resultService";
import ExamPage from "../exam/ExamPage";

import {
    normalizeQuestions, unwrapResponse, getQuestionText,
    getQuestionOptions, getQuestionNumber, getPartKey,
    getSectionFromQuestion, formatTime, getInitialAnswer,
    isAnswered, countWords
} from "../exam/internal/questionHelpers";

import {
    normalizeResult, getQuestionSections, getSectionQuestions,
    getStudentAnswer, getCorrectAnswers, getQuestionStatus
} from "../student/results/resultHelpers";

import { buildFeedbackItems } from "../student/results/feedbackUtils";
import { ContentText, PassageContent } from "../exam/internal/SharedUI";
import "./screenshotExam.css";

const MODULES = [
    { id:"LISTENING", label:"Listening", icon:Headphones, minutes:30 },
    { id:"READING", label:"Reading", icon:BookOpen, minutes:60 },
    { id:"WRITING", label:"Writing", icon:PenLine, minutes:60 },
    { id:"SPEAKING", label:"Speaking", icon:Mic, minutes:15 }
];

const POINTS = {
    LISTENING:[
        "Each recording plays ONE time only. You cannot pause, rewind or replay it.",
        "Press the play button only when you are ready to listen.",
        "Use headphones and check your volume before you start."
    ],
    READING:[
        "Read each passage and answer the questions on the right.",
        "There is no extra time to transfer your answers.",
        "You can move between the parts of this module until the timer ends."
    ],
    WRITING:[
        "Complete both Writing tasks.",
        "Write at least the required number of words.",
        "You can move between the tasks until the timer ends."
    ],
    SPEAKING:[
        "Allow microphone access when your browser asks for it.",
        "Record your answer for each question, then press Submit Answer.",
        "Speak clearly in a quiet place. You can record again to replace an answer."
    ]
};

const GENERAL = [
    "This mock test includes Listening, Reading, Writing and Speaking.",
    "Every module has its own fixed time. The timer starts when you press the Start button of that module.",
    "You must finish one module before the next one opens.",
    "When the time of a module ends, the next module opens.",
    "Listening: each recording plays only once. Check your headphones and volume first.",
    "Writing and Speaking are evaluated after the test.",
    "No dictionaries, notes or translators during the test.",
    "Keep a stable internet connection throughout the test."
];

const valueText = value =>
    value == null ? "" :
    Array.isArray(value) ? value.map(valueText).join(" / ") :
    typeof value === "object" ? String(value.text ?? value.value ?? value.label ?? "") :
    String(value);

const labelFor = id => MODULES.find(m => m.id === id)?.label || id;

function Diagram({content}) {
    const images = [
        content?.diagramImage,
        content?.imageUrl,
        content?.chartUrl,
        content?.diagramUrl,
        content?.image,
        ...(Array.isArray(content?.images) ? content.images : [])
    ].map(item => typeof item === "string" ? item : item?.url || item?.src)
     .filter(Boolean);

    return [...new Set(images)].map((src,index) => (
        <img className="ss-diagram" src={src} alt="Question diagram" key={index}/>
    ));
}

function InstructionScreen({modules,active,general,onStart,onExit,title}) {
    const [agree,setAgree] = useState(false);
    const index = modules.findIndex(m=>m.id===active);
    const current = modules[index];

    return (
        <div className="ss-instruction-background">
            <section className="ss-instruction-card">
                <header>
                    <span className="ss-kicker">
                        {general ? "FULL MOCK TEST" : `MODULE ${index+1} OF ${modules.length}`}
                    </span>
                    <h1>{general ? "General instructions" : `${current?.label} module`}</h1>
                    <p>{general ? title : `${current?.minutes} min · ${current?.count} ${active==="WRITING"?"tasks":"questions"}`}</p>
                </header>

                <div className="ss-instruction-body">
                    <div className="ss-module-list">
                        {modules.map((m,i)=>{
                            const Icon=m.icon;
                            return (
                                <div key={m.id} className={`ss-module-row ${!general&&i===index?"active":""} ${!general&&i>index?"upcoming":""}`}>
                                    <span className={`ss-module-number ${!general&&i<index?"complete":""}`}>
                                        {!general&&i<index?<Check size={16}/>:i+1}
                                    </span>
                                    <Icon size={18} className="ss-pink"/>
                                    <strong>{m.label}</strong>
                                    <span className="ss-module-count">{m.count} {m.id==="WRITING"?"tasks":"questions"}</span>
                                    <span className="ss-module-time"><Clock3 size={14}/> {m.minutes} min</span>
                                </div>
                            );
                        })}
                        {general&&<div className="ss-total-time"><strong>Total test time</strong><strong>{modules.reduce((n,m)=>n+m.minutes,0)} min</strong></div>}
                    </div>

                    <ul className="ss-instruction-points">
                        {(general?GENERAL:POINTS[active]||[]).map(point=>(
                            <li key={point}><Check size={16}/><span>{point}</span></li>
                        ))}
                    </ul>

                    {!general&&<div className="ss-timer-note">The timer starts as soon as you press the button.</div>}

                    {general&&<label className="ss-agreement">
                        <input type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)}/>
                        I have read and understood the instructions above.
                    </label>}

                    <div className="ss-instruction-actions">
                        <button onClick={onExit}>Exit</button>
                        <button className="ss-primary" disabled={general&&!agree} onClick={onStart}>
                            {general?"Start test":`Start ${current?.label}`} <ArrowRight size={16}/>
                        </button>
                    </div>
                </div>
            </section>
        </div>
    );
}

function Recorder({question,index,total,mock,onPrevious,onNext,onSubmit}) {
    const fileRef=useRef(null);
    const recorderRef=useRef(null);
    const streamRef=useRef(null);
    const chunks=useRef([]);
    const [recording,setRecording]=useState(false);
    const [audio,setAudio]=useState("");
    const [seconds,setSeconds]=useState(0);
    const [error,setError]=useState("");

    useEffect(()=>{
        if(!recording)return;
        const timer=setInterval(()=>setSeconds(s=>s+1),1000);
        return()=>clearInterval(timer);
    },[recording]);

    useEffect(()=>()=> {
        streamRef.current?.getTracks().forEach(track=>track.stop());
    },[]);

    useEffect(()=>()=> {
        if(audio)URL.revokeObjectURL(audio);
    },[audio]);

    const record=async()=>{
        if(recording){
            recorderRef.current?.stop();
            setRecording(false);
            return;
        }

        try{
            const stream=await navigator.mediaDevices.getUserMedia({audio:true});
            streamRef.current=stream;
            const recorder=new MediaRecorder(stream);
            chunks.current=[];
            recorder.ondataavailable=e=>chunks.current.push(e.data);
            recorder.onstop=()=>{
                const blob=new Blob(chunks.current,{type:recorder.mimeType});
                if(blob.size<=10*1024*1024)setAudio(URL.createObjectURL(blob));
                else setError("Audio exceeds 10 MB.");
                stream.getTracks().forEach(track=>track.stop());
            };
            recorderRef.current=recorder;
            recorder.start();
            setSeconds(0);
            setRecording(true);
            setError("");
        }catch{
            setError("Microphone access is unavailable.");
        }
    };

    return (
        <div className="ss-speaking">
            <div className={`ss-speaking-question ${mock?"mock":""}`}>
                <div className="ss-speaking-nav">
                    <button className="ss-dark-button" disabled={index===0} onClick={onPrevious}><ArrowLeft size={14}/> Previous Question</button>
                    <span>Question {question.number}{mock?` of ${total}`:""} <button onClick={()=>{if("speechSynthesis" in window){window.speechSynthesis.cancel();window.speechSynthesis.speak(new SpeechSynthesisUtterance(valueText(getQuestionText(question.content))));}}}><Volume2 size={15}/></button></span>
                    <button className="ss-dark-button" disabled={index>=total-1} onClick={onNext}>Next Question <ArrowRight size={14}/></button>
                </div>
                <h2><ContentText value={getQuestionText(question.content)}/></h2>
            </div>

            <fieldset className="ss-recorder">
                <legend>Question {question.number} Answer</legend>
                <p>{recording?"Recording...":"Click the mic icon to start recording..."}</p>
                <button className={`ss-microphone ${mock?"mock":""}`} onClick={record}><Mic size={30}/></button>
                {audio&&<audio controls src={audio}/>}
                <input ref={fileRef} type="file" accept="audio/*" hidden onChange={e=>{
                    const file=e.target.files?.[0];
                    if(!file)return;
                    if(file.size>10*1024*1024){setError("Maximum file size is 10 MB.");return;}
                    setError("");
                    setAudio(URL.createObjectURL(file));
                }}/>
                <button className="ss-upload" onClick={()=>fileRef.current?.click()}>
                    {mock?"Or upload an audio file":"Upload audio file (up to 10 MB)"} <Upload size={16}/>
                </button>
                {error&&<small className="ss-pink">{error}</small>}
            </fieldset>
            <small className="ss-speaking-time">Speaking Time: {seconds}s</small>
            <button className="ss-speaking-submit" disabled={!audio} onClick={onSubmit}>Submit Answer <Send size={15}/></button>
        </div>
    );
}

function ScreenshotExam() {
    const {attemptId}=useParams();
    const location=useLocation();
    const navigate=useNavigate();
    const mock=location.pathname.includes("mock-test");
    const [attempt,setAttempt]=useState(null);
    const [questions,setQuestions]=useState([]);
    const [answers,setAnswers]=useState({});
    const [loading,setLoading]=useState(true);
    const [error,setError]=useState("");
    const [stage,setStage]=useState("loading");
    const [moduleIndex,setModuleIndex]=useState(0);
    const [partIndex,setPartIndex]=useState(0);
    const [selected,setSelected]=useState("");
    const [zoom,setZoom]=useState(100);
    const [elapsed,setElapsed]=useState(0);
    const [menu,setMenu]=useState(false);
    const [resultOpen,setResultOpen]=useState(false);
    const [review,setReview]=useState(false);
    const [serverResult,setServerResult]=useState(null);
    const [reviewRows,setReviewRows]=useState([]);
    const [feedback,setFeedback]=useState(null);
    const [realResult,setRealResult]=useState(false);
    const [audioUrl,setAudioUrl]=useState("");
    const [audioError,setAudioError]=useState("");
    const [matchOption,setMatchOption]=useState(null);

    const exit=()=>navigate(mock?"/student/mock-tests":"/student/practice");

    useEffect(()=>{
        let active=true;
        setLoading(true);

        Promise.all([
            attemptService.getAttempt(attemptId),
            attemptService.getQuestions(attemptId),
            attemptService.getAnswers(attemptId).catch(()=>null)
        ]).then(async([a,q,ans])=>{
            if(!active)return;
            const data=unwrapResponse(a);
            const list=normalizeQuestions(q);
            const saved=unwrapResponse(ans);
            const items=Array.isArray(saved)?saved:saved?.items||saved?.answers||[];

            setAttempt(data);
            setQuestions(list);
            if(Array.isArray(items)){
                setAnswers(Object.fromEntries(items.filter(i=>i?.questionId).map(i=>[i.questionId,getInitialAnswer(i.answer)])));
            }

            const completed=["SUBMITTED","AUTO_SUBMITTED","COMPLETED","EVALUATED"].includes(String(data?.status).toUpperCase());

            if(completed){
                setRealResult(true);
                setReview(true);
                setStage("exam");
                setResultOpen(true);

                const results=await Promise.allSettled([
                    resultService.getResultByAttemptId(attemptId),
                    resultService.getAttemptReview(attemptId),
                    resultService.getAttemptFeedback(attemptId)
                ]);

                if(!active)return;

                if(results[0].status==="fulfilled")setServerResult(normalizeResult(unwrapResponse(results[0].value)));

                if(results[1].status==="fulfilled"){
                    const sections=getQuestionSections(unwrapResponse(results[1].value));
                    setReviewRows(sections.flatMap(s=>Array.isArray(s.parts)
                        ?s.parts.flatMap(p=>getSectionQuestions(p))
                        :getSectionQuestions(s)));
                }

                if(results[2].status==="fulfilled")setFeedback(unwrapResponse(results[2].value));
            }else{
                setStage(mock?"general":"exam");
            }
        }).catch(e=>active&&setError(e?.response?.data?.message||e.message||"Unable to load test"))
          .finally(()=>active&&setLoading(false));

        return()=>{active=false;};
    },[attemptId,mock]);

    const modules=useMemo(()=>MODULES.map(m=>{
        const list=questions.filter(q=>getSectionFromQuestion(q)===m.id);
        return {...m,count:list.length,questions:list};
    }).filter(m=>m.count),[questions]);

    const currentModule=modules[moduleIndex];
    const skill=currentModule?.id||"READING";

    const parts=useMemo(()=>{
        const map=new Map();
        (currentModule?.questions||[]).forEach((q,i)=>{
            const key=getPartKey(q);
            if(!map.has(key))map.set(key,{key,id:q.testPart?.id||q.testPartId,part:q.testPart,items:[]});
            map.get(key).items.push({...q,number:getQuestionNumber(q,i)});
        });
        return [...map.values()];
    },[currentModule]);

    const part=parts[partIndex]||parts[0];
    const items=part?.items||[];
    const current=items.find(q=>String(q.id)===String(selected))||items[0];

    const moduleQuestions=parts.flatMap(p=>p.items);
    const currentIndex=moduleQuestions.findIndex(q=>q.id===current?.id);

    const writing=skill==="WRITING";
    const speaking=skill==="SPEAKING";
    const reading=skill==="READING";
    const listening=skill==="LISTENING";
    const split=writing||reading;

    const [splitWidth,setSplitWidth]=useState(50);

    const first=items[0]?.number;
    const last=items[items.length-1]?.number;
    const range=first===last?String(first||""): `${first}-${last}`;
    const title=attempt?.testVersion?.test?.title||location.state?.testTitle||(mock?"IELTS Mock Test":"IELTS Practice Test");

    useEffect(()=>{
        if(stage!=="exam"||review)return;
        const timer=setInterval(()=>setElapsed(t=>t+1),1000);
        return()=>clearInterval(timer);
    },[stage,review]);

    useEffect(()=>{
        setAudioUrl("");
        setAudioError("");
    },[part?.id]);

    useEffect(()=>()=>{if(audioUrl)URL.revokeObjectURL(audioUrl);},[audioUrl]);

    const goTo=(q)=>{
        if(!q)return;
        const index=parts.findIndex(p=>p.items.some(item=>item.id===q.id));
        if(index>=0)setPartIndex(index);
        setSelected(q.id);
        setTimeout(()=>document.getElementById("ss-question-"+q.id)?.scrollIntoView({block:"nearest",behavior:"smooth"}),50);
    };

    const changeModule=index=>{
        setModuleIndex(index);
        setPartIndex(0);
        setSelected("");
        setElapsed(0);
        setMatchOption(null);
    };

    const selectAnswer=(id,value)=>{
        if(review)return;
        setAnswers(previous=>({...previous,[id]:value}));
        setSelected(id);
    };

    const finish=()=>{
        if(review){setResultOpen(true);return;}
        if(!window.confirm(mock?"Finish this module?":"Finish test?"))return;

        if(mock&&moduleIndex<modules.length-1){
            changeModule(moduleIndex+1);
            setStage("intro");
        }else{
            setReview(true);
            setResultOpen(true);
        }
    };

    const playAudio=async()=>{
        if(!part?.id)return;
        try{
            const response=await attemptService.getListeningAudio(attemptId,part.id);
            const blob=response?.data??response;
            setAudioUrl(URL.createObjectURL(blob));
            setAudioError("");
        }catch{
            setAudioError("Unable to load listening audio. Please try again.");
        }
    };

    const savedReview=q=>reviewRows.find(r=>String(r.questionId??r.id)===String(q.id));

    const answerOf=q=>review&&savedReview(q)?getStudentAnswer(savedReview(q)):answers[q.id]??"";

    const statusOf=q=>{
        const row=savedReview(q);
        return row?getQuestionStatus(row):isAnswered(answerOf(q))?"pending":"unanswered";
    };

    const objective=questions.filter(q=>["READING","LISTENING"].includes(getSectionFromQuestion(q)));
    const answered=moduleQuestions.filter(q=>isAnswered(answerOf(q))).length;
    const correct=reviewRows.filter(r=>getQuestionStatus(r)==="correct").length;

    const feedbackItems=buildFeedbackItems(feedback,labelFor(skill));

    const renderNote=q=>{
        if(!review)return null;
        const row=savedReview(q);
        const status=statusOf(q);

        return(
            <div className={`ss-review-note ${status}`}>
                <strong>{status==="correct"?"Correct":status==="incorrect"?"Incorrect":status==="unanswered"?"Not answered":"Not graded"}</strong>
                {row&&<div>Correct answer: <b>{valueText(getCorrectAnswers(row))||"—"}</b></div>}
                {row?.explanation&&<details><summary>Explain more</summary><ContentText value={row.explanation}/></details>}
            </div>
        );
    };

    const renderQuestion=q=>{
        const type=String(q.questionType||"");
        const content=q.content||{};
        const answer=answerOf(q);
        let options=getQuestionOptions(content);

        if(!options.length&&type==="TRUE_FALSE_NOT_GIVEN")options=["TRUE","FALSE","NOT GIVEN"].map(v=>({label:v,value:v}));
        if(!options.length&&type==="YES_NO_NOT_GIVEN")options=["YES","NO","NOT GIVEN"].map(v=>({label:v,value:v}));

        const matching=type.startsWith("MATCHING")&&options.length>0;
        const multiple=type==="MULTIPLE_SELECT";
        const blank=options.length===0;
        const inline=blank&&!review;

        return (
            <article key={q.id} id={"ss-question-"+q.id} className={`ss-question ${inline?"inline":""} ${mock&&listening?"table-row":""}`}>
                <div className="ss-q-number">{q.number}</div>
                <div className="ss-q-content">
                    <span className="ss-q-text"><ContentText value={getQuestionText(content)}/></span>
                    {matching?(
                        <div className="ss-matching">
                            <button onDragOver={e=>e.preventDefault()} onDrop={e=>selectAnswer(q.id,e.dataTransfer.getData("text/plain"))} onClick={()=>matchOption!=null&&selectAnswer(q.id,matchOption)}>
                                {valueText(answer)||"Drop or select an answer"}
                            </button>
                            <div className="ss-match-options">
                                {options.map((opt,i)=><button key={i} draggable={!review} onDragStart={e=>e.dataTransfer.setData("text/plain",String(opt.value))} onClick={()=>setMatchOption(opt.value)} className={matchOption===opt.value?"picked":""}>{String.fromCharCode(65+i)}. {opt.label}</button>)}
                            </div>
                        </div>
                    ):options.length?(
                        <div className="ss-options">
                            {options.map((opt,i)=>{
                                const checked=multiple?Array.isArray(answer)&&answer.includes(opt.value):String(answer)===String(opt.value);
                                return(
                                    <label key={i}>
                                        <b>{String.fromCharCode(65+i)}</b>
                                        <input type={multiple?"checkbox":"radio"} name={"question-"+q.id} disabled={review} checked={checked} onChange={()=>{
                                            if(multiple){
                                                const values=Array.isArray(answer)?answer:[];
                                                selectAnswer(q.id,checked?values.filter(v=>v!==opt.value):[...values,opt.value]);
                                            }else selectAnswer(q.id,opt.value);
                                        }}/>
                                        <span>{opt.label}</span>
                                    </label>
                                );
                            })}
                        </div>
                    ):(
                        <input className={`ss-answer-input ${review?statusOf(q):""}`} disabled={review} value={valueText(answer)} onChange={e=>selectAnswer(q.id,e.target.value)}/>
                    )}
                    <Diagram content={content}/>
                    {renderNote(q)}
                </div>
            </article>
        );
    };

    const groups=useMemo(()=>{
        const map=new Map();
        items.forEach(q=>{
            const key=q.questionGroup?.id||q.questionGroupId||"main";
            if(!map.has(key))map.set(key,{group:q.questionGroup,questions:[]});
            map.get(key).questions.push(q);
        });
        return [...map.values()];
    },[items]);

    const renderQuestions=()=>groups.map(({group,questions:list},i)=>(
        <section className="ss-question-group" key={i}>
            {group?.title&&<h3>{group.title}</h3>}
            {group?.instructions&&<div className="ss-group-instructions"><ContentText value={group.instructions}/></div>}
            <Diagram content={group?.instructions}/>
            {list.map(renderQuestion)}
        </section>
    ));

    const renderFeedback=()=>(
        <div className="ss-feedback">
            <div className="ss-feedback-heading">
                <strong>Overall Band Score</strong>
                <div className="ss-band-large">{serverResult?.[skill.toLowerCase()]||"Pending"}</div>
            </div>
            {feedbackItems.length?feedbackItems.map((item,i)=>(
                <section key={i}>
                    {(item.data?.criteria||[]).map(([name,criterion])=>(
                        <div className="ss-criterion" key={name}>
                            <h3>{name}</h3>
                            <strong>{criterion.band??"—"}</strong>
                            <p>{criterion.feedback}</p>
                        </div>
                    ))}
                    {item.data?.original&&<fieldset className="ss-recorded-answer"><legend>Your Answer</legend><p>{item.data.original}</p>{item.data.audioUrl&&<audio controls src={item.data.audioUrl}/>}</fieldset>}
                </section>
            )):<p className="ss-muted">Evaluation pending.</p>}
        </div>
    );

    let content;

    if(loading)content=<div className="ss-loading">Loading test...</div>;
    else if(error)content=<div className="ss-loading"><p>{error}</p><button onClick={exit}>Exit</button></div>;
    else if(!modules.length)content=<div className="ss-loading">No questions available.<button onClick={exit}>Exit</button></div>;
    else if(stage==="general"||stage==="intro"){
        content=<InstructionScreen key={stage+skill} modules={modules} active={skill} general={stage==="general"} title={title} onExit={exit} onStart={()=>setStage(stage==="general"?"intro":"exam")}/>;
    }else content=(
        <>
            <header className="ss-topbar">
                <button className="ss-focus" onClick={()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()}><Maximize2 size={15}/> Focus</button>
                <div className="ss-clock"><span/>{formatTime(mock?Math.max(0,(currentModule?.minutes||30)*60-elapsed):elapsed)}</div>
                <div className="ss-top-right">
                    <div className="ss-zoom"><button onClick={()=>setZoom(z=>Math.max(75,z-10))}>−</button><span>{zoom}%</span><button onClick={()=>setZoom(z=>Math.min(150,z+10))}>+</button></div>
                    <small>{review?"Review mode":`${answered}/${moduleQuestions.length} answered`}</small>
                    <button className="ss-menu-button" onClick={()=>setMenu(!menu)}><Menu size={25}/></button>
                </div>
                {menu&&<div className="ss-menu">
                    {review&&modules.map((m,i)=><button key={m.id} onClick={()=>{changeModule(i);setMenu(false);}}>{m.label}</button>)}
                    <button onClick={exit}>Exit test</button>
                </div>}
            </header>

            <div className={`ss-partbar ${speaking?"center":""}`}>
                <strong>Part {partIndex+1}{speaking?"":":"}</strong>
                <span>{reading?` Read the text and answer questions ${range}`:listening?` Listen and answer questions ${range}`:writing?" Complete the writing task":`Answer questions ${range}`}</span>

                {listening&&<div className="ss-listening-controls">
                    {audioError&&<p>{audioError}</p>}
                    {audioUrl?<audio controls autoPlay src={audioUrl}/>:<button onClick={playAudio}>Press ▶ to start the Part {partIndex+1} audio</button>}
                </div>}
            </div>

            {review&&(reading||listening)&&<div className="ss-review-bar">
                <b>{realResult?`${correct}/${objective.length} correct.`:"UI preview — not graded."}</b> Green is right, red is wrong. Tap "Explain more" under a question for details.
            </div>}

            <main className="ss-workspace" style={{fontSize:`${17*zoom/100}px`}}>
                {split?(
                    <>
                        <section className="ss-pane ss-left" style={{width:`${splitWidth}%`}}>
                            {reading?(
                                <>
                                    {part?.part?.instructions&&<div className="ss-passage-instruction"><ContentText value={part.part.instructions}/></div>}
                                    <PassageContent passage={items.find(q=>q.questionGroup?.passage)?.questionGroup?.passage||part?.part?.passage}/>
                                </>
                            ):items.map(q=><div key={q.id}><ContentText value={getQuestionText(q.content)}/><Diagram content={q.content}/><Diagram content={q.questionGroup?.instructions}/></div>)}
                        </section>
                        <button className="ss-divider-handle" style={{left:`${splitWidth}%`}} onClick={()=>setSplitWidth(v=>v===50?60:50)}><ArrowLeftRight size={16}/></button>
                        <section className="ss-pane ss-right" style={{width:`${100-splitWidth}%`}}>
                            {reading?<><h2>Questions {range}</h2>{renderQuestions()}</>:review?renderFeedback():current&&(
                                <>
                                    <fieldset className="ss-writing-field"><legend>Part {partIndex+1} Answer</legend><textarea placeholder={`Enter your part ${partIndex+1} answer...`} value={valueText(answers[current.id])} onChange={e=>selectAnswer(current.id,e.target.value)}/></fieldset>
                                    <div className="ss-writing-bottom"><small>Word count: {countWords(valueText(answers[current.id]))} {mock?`(minimum ${partIndex===0?150:250})`:""}</small>{mock&&<button className="ss-dark-button" onClick={()=>goTo(moduleQuestions[currentIndex+1])}>Submit <Send size={14}/></button>}</div>
                                </>
                            )}
                        </section>
                    </>
                ):speaking?(
                    <section className="ss-pane ss-single">{review?renderFeedback():current&&<Recorder key={current.id} question={current} index={currentIndex} total={moduleQuestions.length} mock={mock} onPrevious={()=>goTo(moduleQuestions[currentIndex-1])} onNext={()=>goTo(moduleQuestions[currentIndex+1])} onSubmit={()=>selectAnswer(current.id,"Recorded locally")}/>}</section>
                ):(
                    <section className="ss-pane ss-single">
                        {part?.part?.instructions&&<div className="ss-passage-instruction"><ContentText value={part.part.instructions}/></div>}
                        <h2>Questions {range}</h2>
                        {renderQuestions()}
                    </section>
                )}
            </main>

            <div className="ss-bottom-actions">
                <div><button disabled={currentIndex<=0} onClick={()=>goTo(moduleQuestions[currentIndex-1])}><ArrowLeft size={18}/></button><button disabled={currentIndex>=moduleQuestions.length-1} onClick={()=>goTo(moduleQuestions[currentIndex+1])}><ArrowRight size={18}/></button></div>
                <button className="ss-primary" onClick={finish}>{review?"View result":mock?"Finish module":"Finish test"} {review?<FileText size={16}/>:<Send size={16}/>}</button>
            </div>

            <footer className="ss-part-footer">
                {parts.map((p,i)=>(
                    <div key={p.key} className={`ss-part-card ${i===partIndex?"active":""}`}>
                        <button onClick={()=>{setPartIndex(i);setSelected(p.items[0]?.id);}}><b>Part {i+1}:</b> {i!==partIndex&&<em>{p.items.length} {p.items.length===1?"question":"questions"}</em>}</button>
                        {i===partIndex&&<div className="ss-palette">
                            {p.items.map(q=><button key={q.id} className={`${current?.id===q.id?"selected":""} ${review?statusOf(q):isAnswered(answerOf(q))?"answered":""}`} onClick={()=>goTo(q)}>{q.number}</button>)}
                        </div>}
                    </div>
                ))}
            </footer>

            {resultOpen&&<div className="ss-result-overlay">
                <section className="ss-result">
                    <button className="ss-result-close" onClick={()=>setResultOpen(false)}><X size={17}/></button>
                    <small>{title}</small>
                    <h2>Band Score: {serverResult?.band||"—"}</h2>
                    <div className="ss-raw-score">{realResult?correct:"—"}/{objective.length}</div>

                    <div className="ss-band-pills">{modules.map(m=><span key={m.id}>{m.label}: {serverResult?.[m.id.toLowerCase()]||"—"}</span>)}</div>
                    <strong className="ss-result-time">● &nbsp; {formatTime(elapsed)}</strong>

                    {modules.some(m=>m.id==="SPEAKING")&&<div className="ss-speaking-band"><strong>Speaking Overall Band Score</strong><h2>{serverResult?.speaking||"Pending"}</h2><small>The score appears after a Speaking answer has been graded.</small></div>}

                    {!realResult&&<p className="ss-muted">UI preview — answers are not submitted or graded.</p>}

                    {objective.length>0&&<div className="ss-result-table">
                        <table><thead><tr><th>#</th><th>Your Answer</th><th>Correct Answer</th></tr></thead>
                        <tbody>{objective.map((q,i)=><tr key={q.id} className={statusOf(q)}><td>{i+1}</td><td>{valueText(answerOf(q))}</td><td>{valueText(getCorrectAnswers(savedReview(q)||{}))||"—"}</td></tr>)}</tbody></table>
                    </div>}

                    <div className="ss-result-actions"><button onClick={exit}>Retake test</button><button className="ss-dark-button" onClick={()=>setResultOpen(false)}>View answers and feedback <ArrowRight size={16}/></button></div>
                </section>
            </div>}
        </>
    );

    return createPortal(
        <div className={`ss-exam ${mock?"ss-mock":"ss-practice"}`} data-ui="screenshot-exam-v1">
            {content}
        </div>,
        document.body
    );
}

export default function ScreenshotExamRoute(){
    const location=useLocation();
    if(new URLSearchParams(location.search).get("live")==="1")return <ExamPage/>;
    return <ScreenshotExam/>;
}