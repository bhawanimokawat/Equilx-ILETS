import QuestionDiagram from "../../../components/common/QuestionDiagram.jsx";
import { getQuestionText, getQuestionNumber } from "./questionHelpers.js";
import { ContentText } from "./SharedUI.jsx";

export function renderSpeakingPrompt({ isSpeaking, activePart, currentPart }) {
    return (isSpeaking && <section className="eq-speaking-prompt">

 <h2>Speaking Part {activePart.number}</h2>

 {currentPart?.instructions&&
  <p><ContentText value={currentPart.instructions}/></p>
 }

 {activePart.items.map(({question,index})=>
  <div key={question.id}
   id={"q-"+question.id}
   className="eq-speaking-question">

   <span>Question {getQuestionNumber(question,index)}</span>

   <h3>
    <ContentText value={getQuestionText(question.content)}/>
   </h3>

   <QuestionDiagram content={question.content}/>

  </div>
 )}

</section>);
}
