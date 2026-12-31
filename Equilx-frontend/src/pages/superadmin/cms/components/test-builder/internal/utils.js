

export function unwrap(response) {
    let result = response?.data ?? response;

    if (result?.data !== undefined) {
        result = result.data;
    }

    return result;
}

export function getError(error) {
    return (
        error?.response?.data?.message ||
        error?.message ||
        "Something went wrong."
    );
}

export function getModules(response) {
    const result = unwrap(response);

    if (Array.isArray(result)) return result;

    return (
        result?.modules ||
        result?.items ||
        result?.results ||
        result?.data?.modules ||
        []
    );
}

export function formatStatus(status) {
    if (!status) return "UNKNOWN";

    return String(status)
        .replaceAll("_", " ")
        .toLowerCase()
        .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

