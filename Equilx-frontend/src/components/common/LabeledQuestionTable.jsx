import React from "react";

// Older imports sometimes store each table blank as a separate labeled question.
export function getLabeledTable(items, getText) {
    if (!items.length || !items.every(({ question }) => question.questionType === "TABLE_COMPLETION")) return null;
    const entries = items.map(item => {
        const text = getText(item.question.content || {});
        if (typeof text !== "string") return null;
        const labels = [...text.matchAll(/\b(Course|Date|Cost|Notes)\s*:\s*/gi)];
        if (labels.length < 2 || labels[0][1].toLowerCase() !== "course") return null;
        const fields = {};
        labels.forEach((match, index) => {
            fields[match[1].toLowerCase()] = text.slice(match.index + match[0].length, labels[index + 1]?.index ?? text.length).trim();
        });
        if (!fields.course) return null;
        return { ...item, fields };
    });
    if (entries.some(entry => !entry)) return null;
    const rows = [];
    for (const entry of entries) {
        let row = rows.find(r => r.course === entry.fields.course);
        if (!row) {
            row = { course: entry.fields.course, cells: {} };
            rows.push(row);
        }
        const keys = Object.keys(entry.fields);
        const answerColumn = keys[keys.length - 1];
        if (answerColumn === "course") return null;
        for (const key of keys.slice(1)) {
            const value = entry.fields[key];
            if (key === answerColumn) {
                (row.cells[key] ||= []).push({ text: value, item: entry });
            } else if (value && !row.cells[key]) {
                row.cells[key] = [{ text: value }];
            }
        }
    }
    return rows;
}

export default function LabeledQuestionTable({ rows, renderAnswer }) {
    const renderCell = cell => {
        if (!cell.item) return cell.text;
        const marker = /\[\[\d+\]\]|_{2,}/.exec(cell.text);
        if (marker) return <>{cell.text.slice(0, marker.index)}{renderAnswer(cell.item)}{cell.text.slice(marker.index + marker[0].length)}</>;
        const punctuation = /([.,;!?])$/.exec(cell.text);
        return <>{punctuation ? cell.text.slice(0, -1) : cell.text}{renderAnswer(cell.item)}{punctuation?.[1]}</>;
    };
    return (
        <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm text-[#17212f]">
                <thead>
                    <tr>
                        {["Course", "Date", "Cost", "Notes"].map(label => (
                            <th key={label} scope="col" className="border border-[#dbe3f1] px-3 py-3 font-medium">{label}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map(row => (
                        <tr key={row.course}>
                            <th scope="row" className="border border-[#dbe3f1] px-3 py-4 font-normal">{row.course}</th>
                            {["date", "cost", "notes"].map(key => (
                                <td key={key} className="border border-[#dbe3f1] px-3 py-4 align-middle">
                                    <div className="space-y-2">
                                        {(row.cells[key] || []).map((cell, index) => (
                                            <div key={cell.item?.question.id ?? index} className="whitespace-pre-wrap leading-8 [&>span]:mx-1 [&>span]:align-middle">
                                                {renderCell(cell)}
                                            </div>
                                        ))}
                                    </div>
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
