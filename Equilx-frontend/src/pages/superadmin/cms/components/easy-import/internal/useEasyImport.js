import React, { useEffect, useState } from "react";
import cmsService from "../../../../../../services/super-admin/cmsService";
import { sections, objectiveTypes, blankGroup, buildModule } from ".././easyImport.js";
import { unwrap, errorText, booksAll, loadTests, loadVersions, loadModules, useList } from "./data.js";
import { Select } from "./Fields.jsx";

export function useEasyImport() {

  const [book, setBook] = useState("");
  const [test, setTest] = useState("");
  const [version, setVersion] = useState("");

  const [section, setSection] = useState("LISTENING");

  const [groups, setGroups] = useState(
    () => [blankGroup("LISTENING")]
  );

  const [pdf, setPdf] = useState(null);
  const [url, setUrl] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  const books = useList("books", booksAll);
  const tests = useList(book, loadTests);
  const versions = useList(test, loadVersions);

  const moduleLoader = React.useCallback(
    () => loadModules(version),
    [version, refresh]
  );

  const modules = useList(version, moduleLoader);

  useEffect(() => {

    if (!pdf) {
      setUrl("");
      return;
    }

    const localUrl = URL.createObjectURL(pdf);

    setUrl(localUrl);

    return () => URL.revokeObjectURL(localUrl);

  }, [pdf]);

  const objective = sections.indexOf(section) < 2;

  const types = objective

    ? objectiveTypes

    : section === "WRITING"

      ? ["REPORT", "LETTER", "ESSAY"]

      : ["SPEAKING_RESPONSE"];

  const update = (id, patch) => {

    setGroups(previous =>
      previous.map(group =>
        group.id === id
          ? { ...group, ...patch }
          : group
      )
    );

    setPreview(null);
    setError("");
    setSuccess("");
  };

  const changeSection = value => {

    const hasContent = groups.some(group =>
      group.questions.trim() ||
      group.answers.trim() ||
      group.passage.trim()
    );

    if (
      hasContent &&
      !window.confirm(
        "Discard the current unsaved content and switch module?"
      )
    ) {
      return;
    }

    setSection(value);
    setGroups([blankGroup(value)]);
    setPreview(null);
    setError("");
    setSuccess("");
    setPdf(null);
  };

  const targetChanged = () => {

    setPreview(null);
    setSuccess("");
    setError("");
  };

  const makePreview = () => {

    setError("");
    setSuccess("");
    setPreview(null);

    try {

      if (
        !version ||
        modules.loading ||
        modules.error
      ) {
        throw Error(
          "Select an available draft version first."
        );
      }

      setPreview(
        buildModule(
          section,
          groups,
          modules.items
        )
      );

    } catch (error) {

      setError(errorText(error));
    }
  };

  async function save() {

    if (busy || !preview) return;

    if (
      !window.confirm(
        "Import " + section +
        " into the selected draft? This will not publish the test."
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");
    setSuccess("");

    try {

      const existing = await loadModules(version);

      const module = buildModule(
        section,
        groups,
        existing
      );

      const result = unwrap(
        await cmsService.bulkImportTest({
          testVersionId: version,
          modules: [module]
        })
      );

      setSuccess(
        "Imported " +
        result.importedQuestions +
        " questions into the draft. Open Test Builder to validate, attach media and publish."
      );

      setPreview(null);
      setGroups([blankGroup(section)]);
      setRefresh(previous => previous + 1);

    } catch (error) {

      setError(errorText(error));
      setPreview(null);
      setRefresh(previous => previous + 1);

    } finally {

      setBusy(false);
    }
  }

  const count = preview?.parts.reduce(
    (total, part) =>
      total +
      part.groups.reduce(
        (sum, group) => sum + group.questions.reduce((n,q)=>n+Number(q.marks||1),0),
        0
      ),
    0
  );

  const blocked = modules.items.some(
    module => module.section === section
  );

  return {
    book,
    setBook,
    test,
    setTest,
    version,
    setVersion,
    section,
    groups,
    setGroups,
    pdf,
    setPdf,
    url,
    error,
    setError,
    success,
    setSuccess,
    preview,
    setPreview,
    busy,
    setBusy,
    setRefresh,
    books,
    tests,
    versions,
    modules,
    objective,
    types,
    update,
    changeSection,
    targetChanged,
    makePreview,
    save,
    count,
    blocked
  };
}
