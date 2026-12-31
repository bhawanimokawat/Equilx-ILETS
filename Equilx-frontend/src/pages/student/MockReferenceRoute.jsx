import React from "react";
import { useLocation } from "react-router-dom";
import ExamPage from "../exam/ExamPage";
import MockReferenceAttemptPage from "./MockReferenceAttemptPage";

export default function MockReferenceRoute() {
    const location = useLocation();

    const live = new URLSearchParams(location.search).get("live") === "1";

    return live
        ? <ExamPage />
        : <MockReferenceAttemptPage />;
}