export function mergeRanges(ranges, paragraphLengths) {
    const valid = (Array.isArray(ranges) ? ranges : [])
        .filter(r=>Number.isInteger(r?.paragraph) && r.paragraph>=0 &&
            r.paragraph<paragraphLengths.length &&
            Number.isInteger(r.start) &&
            Number.isInteger(r.end) &&
            r.start>=0 &&
            r.end>r.start &&
            r.end<=paragraphLengths[r.paragraph])
        .map(r=>({...r}))
        .sort((a,b)=>a.paragraph-b.paragraph || a.start-b.start);

    const merged=[];

    for(const r of valid) {
        const last=merged.at(-1);

        if(last && last.paragraph===r.paragraph && r.start<=last.end) {
            last.end=Math.max(last.end,r.end);
        } else {
            merged.push(r);
        }
    }

    return merged;
}

export function removeRanges(ranges, selected, lengths) {
    let result=mergeRanges(ranges,lengths);

    for(const cut of mergeRanges(selected,lengths)) {

        result=result.flatMap(r=>{
            if(r.paragraph!==cut.paragraph ||
                cut.end<=r.start ||
                cut.start>=r.end) return [r];

            const next=[];

            if(r.start<cut.start) {
                next.push({...r,end:cut.start});
            }

            if(cut.end<r.end) {
                next.push({...r,start:cut.end});
            }

            return next;
        });
    }

    return result;
}

export function renderSegments(text, ranges) {
    let offset=0;
    const result=[];

    for(const {start,end} of ranges) {

        if(start>offset) {
            result.push({
                text:text.slice(offset,start),
                marked:false
            });
        }

        result.push({
            text:text.slice(start,end),
            marked:true
        });

        offset=end;
    }

    if(offset<text.length) {
        result.push({
            text:text.slice(offset),
            marked:false
        });
    }

    return result;
}

export const annotationPrefix = attemptId =>
    "equilx:exam:annotations:"+encodeURIComponent(attemptId)+":";

export function clearAttemptAnnotations(attemptId) {
    if(!attemptId)return;

    try {
        const prefix=annotationPrefix(attemptId);

        for(let i=sessionStorage.length-1;i>=0;i--) {

            const key=sessionStorage.key(i);

            if(key?.startsWith(prefix)) {
                sessionStorage.removeItem(key);
            }
        }
    } catch {}
}
