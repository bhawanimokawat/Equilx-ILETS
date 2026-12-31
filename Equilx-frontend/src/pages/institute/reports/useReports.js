import { useMemo, useState } from "react";
import { studentsData, batchData, trainerData } from "./data.js";

export function useReports() {
  const [period, setPeriod] = useState("Last 6 Months");
  const [activeReport, setActiveReport] = useState("Students");
  const [batchFilter, setBatchFilter] = useState("All Batches");
  const [search, setSearch] = useState("");

  const filteredStudents = useMemo(() => {
    return studentsData.filter((student) => {
      const matchesBatch =
        batchFilter === "All Batches" || student.batch === batchFilter;

      const matchesSearch = student.name
        .toLowerCase()
        .includes(search.toLowerCase());

      return matchesBatch && matchesSearch;
    });
  }, [batchFilter, search]);

  const exportCSV = () => {
    let headers;
    let rows;
    let filename;

    if (activeReport === "Students") {
      headers = [
        "Student",
        "Batch",
        "Band Score",
        "Attendance",
        "Assignment Completion",
        "Status",
      ];

      rows = filteredStudents.map((student) => [
        student.name,
        student.batch,
        student.band,
        `${student.attendance}%`,
        `${student.assignments}%`,
        student.status,
      ]);

      filename = "student-report.csv";
    } else if (activeReport === "Batches") {
      headers = [
        "Batch",
        "Students",
        "Average Band",
        "Assignment Completion",
        "Attendance",
      ];

      rows = batchData.map((batch) => [
        batch.name,
        batch.students,
        batch.band,
        `${batch.completion}%`,
        `${batch.attendance}%`,
      ]);

      filename = "batch-report.csv";
    } else {
      headers = [
        "Trainer",
        "Students",
        "Average Band",
        "Assignment Completion",
        "Rating",
      ];

      rows = trainerData.map((trainer) => [
        trainer.name,
        trainer.students,
        trainer.band,
        `${trainer.completion}%`,
        trainer.rating,
      ]);

      filename = "trainer-report.csv";
    }

    const csv = [headers, ...rows]
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")
      )
      .join("\r\n");

    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + csv], {
        type: "text/csv;charset=utf-8;",
      })
    );

    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();

    URL.revokeObjectURL(url);
  };

  const averageBand = (
    studentsData.reduce((sum, student) => sum + student.band, 0) /
    studentsData.length
  ).toFixed(1);

  const averageCompletion = Math.round(
    studentsData.reduce((sum, student) => sum + student.assignments, 0) /
      studentsData.length
  );

  const averageAttendance = Math.round(
    studentsData.reduce((sum, student) => sum + student.attendance, 0) /
      studentsData.length
  );

  return {
    period,
    setPeriod,
    activeReport,
    setActiveReport,
    batchFilter,
    setBatchFilter,
    search,
    setSearch,
    filteredStudents,
    exportCSV,
    averageBand,
    averageCompletion,
    averageAttendance
  };
}
