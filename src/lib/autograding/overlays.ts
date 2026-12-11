export function parseOverlayQuery(query: string) {
    const value = query.trim();
    const separator = value.lastIndexOf("@");
    return {
        search: (separator < 0 ? value : value.slice(0, separator)).trim(),
        branch:
            separator < 0
                ? undefined
                : value.slice(separator + 1).trim() || undefined,
    };
}

export function repositoryOverlayUrl(
    repository: { url: string; defaultBranch: string },
    branch?: string,
) {
    return `${repository.url.replace(/\/+$/, "")}@${branch || repository.defaultBranch}`;
}
