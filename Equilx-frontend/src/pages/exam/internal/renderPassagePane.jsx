import QuestionDiagram from "../../../components/common/QuestionDiagram.jsx";
import PassageStudyTools from ".././components/PassageStudyTools.jsx";
import { getQuestionText, getWritingTaskNumber } from "./questionHelpers.js";
import { ContentText, PassageContent } from "./SharedUI.jsx";

export function renderPassagePane({ splitWorkspace, leftScrollRef, fontScale, isWriting, activePart, currentPart, activeSection, attemptId, submitted, preview }) {
    return (splitWorkspace && (
                    <div
                        ref={leftScrollRef}
                        className="eq-left-pane eq-reference-passage max-h-[42vh] shrink-0 overflow-y-auto border-b border-[var(--border-color)] px-4 py-5 sm:px-6 lg:max-h-none lg:w-[var(--split)] lg:border-b-0 lg:pb-8"
                        style={{ fontSize: `${18 * fontScale}px` }}
                    >
{isWriting ? <div className="eq-writing-prompt">

 {activePart.items.map(({question})=>
  <article key={question.id}>

   <h2>Writing Task {getWritingTaskNumber(question.questionType)||activePart.number}</h2>

   {question.questionGroup?.instructions&&
    <div className="eq-prompt-line">
     <ContentText value={question.questionGroup.instructions?.text||question.questionGroup.instructions}/>
    </div>
   }

   <div className="eq-prompt-line">
    <ContentText value={getQuestionText(question.content)}/>
   </div>

   <QuestionDiagram content={question.questionGroup?.instructions}/>
   <QuestionDiagram content={question.content}/>

  </article>
 )}

</div> : <>
                        {currentPart?.instructions && (
                            <div className="mb-4 italic leading-9 text-[var(--text-secondary)]">
                                <ContentText value={currentPart.instructions} />
                            </div>
                        )}

                        {activeSection==="READING" ? <PassageStudyTools
                            key={attemptId+":"+activePart.key}
                            attemptId={attemptId}
                            partKey={activePart.key}
                            passage={activePart.passage}
                            fallback={<PassageContent passage={activePart.passage}/>}
                            disabled={submitted}
                            persist={!preview}
                        /> : <PassageContent passage={activePart.passage}/>}
                    </>}</div>
                ));
}
