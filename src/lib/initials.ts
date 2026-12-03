/** The first character of a text, whole also when it is an emoji. */
const first = (text: string) => Array.from(text.trim())[0] ?? "";

/**
 * One or two letters to show in place of a picture: the first of each name,
 * or of the e-mail address when there is no name.
 */
export function initials({
  firstName,
  lastName,
  email,
}: {
  firstName: string;
  lastName: string;
  email: string;
}): string {
  const letters = first(firstName) + first(lastName) || first(email);
  return letters.toLocaleUpperCase();
}
