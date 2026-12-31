import React from "react";

export function visualNumbers(visual) {
    if (!visual || !Array.isArray(visual.rows) ||
        !["table","flow"].includes(visual.kind)) return [];

    return visual.rows.flat().flatMap(cell =>
        typeof cell === "string"
            ? [...cell.matchAll(/\[\[(\d+)\]\]/g)].map(m=>Number(m[1]))
            : []
    );
}

export default function QuestionVisualLayout({visual,renderBlank}) {
    if (!visual || !Array.isArray(visual.rows) ||
        !["table","flow"].includes(visual.kind) ||
        visual.rows.some(row=>!Array.isArray(row))) return null;

    const renderCell = cell => String(cell ?? "")
        .split(/(\[\[\d+\]\])/)
        .map((s,i)=>{
            const match = s.match(/^\[\[(\d+)\]\]$/);

            return (
                <React.Fragment key={i}>
                    {match ? renderBlank(Number(match[1])) : s}
                </React.Fragment>
            );
        });

    if (visual.kind === "flow") {
        return (
            <div className="my-4 flex flex-col items-center gap-2">
                {visual.rows.map((row,i)=>(
                    <React.Fragment key={i}>
                        {i>0 && (
                            <span aria-hidden="true" className="text-xl">
                                {"\u2193"}
                            </span>
                        )}

                        <div className="w-full max-w-xl whitespace-pre-wrap rounded-lg border border-gray-400 p-4 text-center">
                            {renderCell(row[0])}
                        </div>
                    </React.Fragment>
                ))}
            </div>
        );
    }

    return (
        <div className="my-4 overflow-x-auto">
            <table className="w-full border-collapse text-sm">
                <tbody>
                    {visual.rows.map((row,i)=>(
                        <tr key={i}>
                            {row.map((cell,j)=>i===0 && visual.header ? (
                                <th scope="col" key={j}
                                    className="border border-gray-400 bg-gray-100 p-3 text-left whitespace-pre-wrap dark:bg-gray-800">
                                    {renderCell(cell)}
                                </th>
                            ) : (
                                <td key={j}
                                    className="border border-gray-400 p-3 whitespace-pre-wrap align-top">
                                    {renderCell(cell)}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
