const sortPosition=(a,b)=>
    (Number(a.position)||0)-(Number(b.position)||0);

export function makePreviewData(version){

    if(!version?.id || !Array.isArray(version.modules)){
        throw new Error("Invalid test version.");
    }

    const questions=[];
    const seen=new Set();

    for(const module of [...version.modules].sort(sortPosition)){

        for(const part of [...(module.parts||[])].sort(sortPosition)){

            const groups=part.groups||[];
            const groupByQuestion=new Map(groups.flatMap(g=>(g.questions||[]).map(q=>[q.id,g])));

            const entries=[
                ...(part.questions||[]),
                ...groups.flatMap(group=>
                    (group.questions||[]).map(q=>({
                        ...q,
                        questionGroupId:q.questionGroupId||group.id
                    }))
                )
            ].sort(sortPosition);

            for(const q of entries){

                if(!q.id||seen.has(q.id))continue;

                seen.add(q.id);

                const group=groups.find(g=>g.id===q.questionGroupId)||groupByQuestion.get(q.id);

                questions.push({
                    id:q.id,
                    questionNumber:q.questionNumber,
                    questionType:q.questionType,
                    marks:q.marks,
                    position:q.position,
                    content:q.content,
                    questionGroupId:group?.id||q.questionGroupId,

                    questionGroup:group?{
                        id:group.id,
                        title:group.title,
                        instructions:group.instructions,
                        passage:group.passage,
                        position:group.position
                    }:null,

                    testPart:{
                        id:part.id,
                        title:part.title,
                        position:part.position,
                        instructions:part.instructions,

                        testModule:{
                            id:module.id,
                            section:module.section,
                            durationSeconds:module.durationSeconds
                        }
                    }
                });
            }
        }
    }

    return {
        title:version.test?.title||"IELTS test preview",
        modules:version.modules.map(m=>({id:m.id,section:m.section,durationSeconds:m.durationSeconds})),
        questions
    };
}
