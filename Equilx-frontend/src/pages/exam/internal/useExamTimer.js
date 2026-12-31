import { useEffect } from "react";

export function useExamTimer({ preview, loading, submitted, submitting, attempt, timeRemaining, setTimeRemaining, autoSubmitStartedRef, setShowSubmitModal, handleSubmit }) {
    // Absolute deadline avoids timer drift

    useEffect(()=>{
        if(
          preview ||
          loading ||
          submitted ||
          !attempt?.deadlineAt
        )return;

        const deadline = Date.parse(attempt.deadlineAt);

        if(!Number.isFinite(deadline))return;

        const tick = () => {
          setTimeRemaining(
            Math.max(
              0,
              Math.ceil((deadline-Date.now())/1000)
            )
          );
        };

        tick();

        const timer = window.setInterval(tick,250);

        document.addEventListener("visibilitychange",tick);

        return ()=>{
          clearInterval(timer);
          document.removeEventListener("visibilitychange",tick);
        };

    },[preview,loading,submitted,attempt?.deadlineAt]);

    useEffect(()=>{
        if(
          preview ||
          loading ||
          submitted ||
          submitting ||
          !attempt?.deadlineAt ||
          timeRemaining!==0 ||
          Date.now()<Date.parse(attempt.deadlineAt) ||
          autoSubmitStartedRef.current
        )return;

        autoSubmitStartedRef.current=true;
        setShowSubmitModal(true);
        handleSubmit();

    },[
      preview,
      loading,
      submitted,
      submitting,
      attempt?.deadlineAt,
      timeRemaining,
      handleSubmit
    ]);
    
}
