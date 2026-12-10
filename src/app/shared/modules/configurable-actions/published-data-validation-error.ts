interface MetadataValidationError {
  instancePath: string;
  keyword: string;
  message: string;
  params?: { missingProperty?: string; additionalProperty?: string };
}

/** Format the AJV errors returned by the publication API, not generic HTTP errors. */
export function formatPublishedDataValidationError(
  body: unknown,
): string | undefined {
  const errors = Array.isArray(body)
    ? body
    : body && typeof body === "object" && "message" in body
      ? body.message
      : undefined;
  if (
    !Array.isArray(errors) ||
    errors.length === 0 ||
    !errors.every(
      (error): error is MetadataValidationError =>
        error !== null &&
        typeof error === "object" &&
        typeof error.instancePath === "string" &&
        typeof error.keyword === "string" &&
        typeof error.message === "string",
    )
  ) {
    return undefined;
  }

  const details = errors.map((error) => {
    const path = error.instancePath
      .split("/")
      .slice(1)
      .map((part) => part.replace(/~1/g, "/").replace(/~0/g, "~"));
    const property =
      error.keyword === "required"
        ? error.params?.missingProperty
        : error.keyword === "additionalProperties"
          ? error.params?.additionalProperty
          : undefined;
    if (property) path.push(property);
    const label = path.reduce(
      (result, part) =>
        /^\d+$/.test(part) ? `${result}[${part}]` : `${result}.${part}`,
      "metadata",
    );
    return `${label}: ${error.message}`;
  });
  return `Invalid metadata rejected: ${[...new Set(details)].join("; ")}`;
}
