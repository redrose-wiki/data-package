const PLURAL_ES = /(ss|x|z|ch|sh)es$/;

/**
 * Convert a `snake_case` or `kebab-case` identifier to PascalCase.
 */
export function pascalCase(value: string): string {
  return value
    .split(/[^a-zA-Z0-9]+/)
    .filter((part) => part.length > 0)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

/**
 * Strip the plural suffix off an identifier.
 *
 * Handles the shapes that occur in the dumped data; it is not a general
 * English inflector.
 */
export function singularize(value: string): string {
  if (value.length > 3 && value.endsWith('ies')) return `${value.slice(0, -3)}y`;
  if (PLURAL_ES.test(value)) return value.slice(0, -2);
  if (value.length > 1 && value.endsWith('s') && !value.endsWith('ss')) return value.slice(0, -1);

  return value;
}
