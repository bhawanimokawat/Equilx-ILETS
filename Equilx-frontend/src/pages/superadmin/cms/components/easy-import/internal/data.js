import { useEffect, useState } from "react";
import cmsService from "../../../../../../services/super-admin/cmsService";

export function unwrap(response) {
  return response?.data ?? response;
}

export function list(response, key) {
  const data = unwrap(response);

  return Array.isArray(data)
    ? data
    : data?.[key] || data?.book?.[key] || data?.test?.[key] || data?.items || [];
}

export function errorText(error) {
  return (
    error?.response?.data?.error?.message ||
    error?.message ||
    "Request failed."
  );
}

export async function booksAll() {
  let page = 1;
  const all = [];

  while (true) {

    const data = unwrap(
      await cmsService.getBooks({
        page,
        limit: 100
      })
    );

    all.push(...list(data, "books"));

    if (page >= (data.pagination?.totalPages || 1)) {
      return all;
    }

    page++;
  }
}

export const loadTests = async id =>
  list(await cmsService.getBookById(id), "tests");

export const loadVersions = async id =>
  list(await cmsService.getTestById(id), "versions")
    .filter(item => item.status === "DRAFT");

export const loadModules = async id =>
  list(await cmsService.getModulesByVersion(id), "modules");

export function useList(key, load) {

  const [state, setState] = useState({
    key: null,
    items: [],
    error: "",
    loading: false
  });

  useEffect(() => {

    let alive = true;

    if (!key) return;

    setState({
      key,
      items: [],
      error: "",
      loading: true
    });

    Promise.resolve()
      .then(() => load(key))
      .then(items => {

        if (alive) {
          setState({
            key,
            items,
            error: "",
            loading: false
          });
        }
      })
      .catch(error => {

        if (alive) {
          setState({
            key,
            items: [],
            error: errorText(error),
            loading: false
          });
        }
      });

    return () => {
      alive = false;
    };

  }, [key, load]);

  return state.key === key
    ? state
    : {
        items: [],
        error: "",
        loading: !!key
      };
}

