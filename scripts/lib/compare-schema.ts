interface OpenApiShape {
  info?: { version?: string };
  paths?: Record<string, unknown>;
  definitions?: Record<
    string,
    {
      description?: string;
      properties?: Record<string, { type?: string; format?: string }>;
    }
  >;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asShape(value: unknown, label: string): OpenApiShape {
  if (
    !isObject(value) ||
    !isObject(value.info) ||
    !isObject(value.paths) ||
    !isObject(value.definitions)
  ) {
    throw new TypeError(`Neočekávaný tvar OpenAPI dokumentu (${label}).`);
  }
  return value as OpenApiShape;
}

/**
 * Porovná bezpečnostně relevantní část OpenAPI: verzi, endpointy a definice polí.
 * Ostatní metadata (tagy, pořadí, generované příklady) záměrně ignoruje.
 */
export function compareOpenApi(snapshot: unknown, live: unknown): string[] {
  const expected = asShape(snapshot, "snapshot");
  const actual = asShape(live, "live");
  const differences: string[] = [];

  if (expected.info?.version !== actual.info?.version) {
    differences.push(
      `info.version: snapshot=${String(expected.info?.version)} live=${String(actual.info?.version)}`
    );
  }

  const expectedPaths = Object.keys(expected.paths ?? {}).sort();
  const actualPaths = Object.keys(actual.paths ?? {}).sort();
  for (const path of expectedPaths.filter((item) => !actualPaths.includes(item))) {
    differences.push(`paths: chybí ${path}`);
  }
  for (const path of actualPaths.filter((item) => !expectedPaths.includes(item))) {
    differences.push(`paths: nový endpoint ${path}`);
  }

  const expectedDefinitions = expected.definitions ?? {};
  const actualDefinitions = actual.definitions ?? {};
  for (const dataset of Object.keys(expectedDefinitions).sort()) {
    const before = expectedDefinitions[dataset];
    const after = actualDefinitions[dataset];
    if (!before || !after) {
      differences.push(
        !before
          ? `definitions.${dataset}: chybí ve snapshotu`
          : `definitions.${dataset}: chybí v živém schématu`
      );
      continue;
    }
    if (before.description !== after.description) {
      differences.push(
        `definitions.${dataset}.description: snapshot=${before.description ?? ""} live=${after.description ?? ""}`
      );
    }
    const beforeFields = before.properties ?? {};
    const afterFields = after.properties ?? {};
    for (const field of Object.keys(beforeFields).sort()) {
      if (!(field in afterFields)) {
        differences.push(`definitions.${dataset}.${field}: pole zmizelo`);
      } else if (
        beforeFields[field]?.type !== afterFields[field]?.type ||
        beforeFields[field]?.format !== afterFields[field]?.format
      ) {
        differences.push(
          `definitions.${dataset}.${field}: typ ${beforeFields[field]?.type ?? ""}/${beforeFields[field]?.format ?? ""} -> ${afterFields[field]?.type ?? ""}/${afterFields[field]?.format ?? ""}`
        );
      }
    }
    for (const field of Object.keys(afterFields).sort()) {
      if (!(field in beforeFields)) {
        differences.push(`definitions.${dataset}.${field}: nové pole`);
      }
    }
  }
  for (const dataset of Object.keys(actualDefinitions).sort()) {
    if (!(dataset in expectedDefinitions)) {
      differences.push(`definitions.${dataset}: nová definice`);
    }
  }

  return differences;
}
