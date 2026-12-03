import { describe, expect, it } from "vitest";

import { fieldErrorsOf, signInSchema, signUpSchema } from "./auth-forms";

const account = {
  firstName: "Ola",
  lastName: "Nordmann",
  email: "ola@example.test",
  password: "taskbuddy1",
};

function signUpErrors(changes: Partial<typeof account>) {
  const { error } = signUpSchema.safeParse({ ...account, ...changes });
  return error ? fieldErrorsOf(error) : {};
}

function signInErrors(changes: { email?: string; password?: string }) {
  const { error } = signInSchema.safeParse({
    email: account.email,
    password: "x",
    ...changes,
  });
  return error ? fieldErrorsOf(error) : {};
}

describe("sign-up", () => {
  it("trims the names and the e-mail, and leaves the password alone", () => {
    expect(
      signUpSchema.parse({
        firstName: " Ola ",
        lastName: "\tNordmann ",
        email: " ola@example.test ",
        password: " taskbuddy1 ",
      }),
    ).toEqual({ ...account, password: " taskbuddy1 " });
  });

  it.each([
    "taskbudd1",
    "1234567a",
    "æøåæøåæ1",
    "пароль12",
    "correct horse 1",
    // 72 bytes.
    `1${"a".repeat(71)}`,
    `1a${"æ".repeat(35)}`,
  ])("accepts the password %j", (password) => {
    expect(signUpErrors({ password })).toEqual({});
  });

  it.each([
    ["", "passwordTooShort"],
    ["abcdef1", "passwordTooShort"],
    // Seven characters, though more to a computer.
    ["abcde1😀", "passwordTooShort"],
    // Too short and without a digit: the first rule is the one to show.
    ["abc", "passwordTooShort"],
    ["abcdefgh", "passwordTooSimple"],
    ["12345678", "passwordTooSimple"],
    ["        ", "passwordTooSimple"],
    // 73 bytes, the second with 37 characters.
    [`1${"a".repeat(72)}`, "passwordTooLong"],
    [`1${"æ".repeat(36)}`, "passwordTooLong"],
  ])("refuses the password %j", (password, code) => {
    expect(signUpErrors({ password })).toEqual({ password: code });
  });

  it("wants both names, no longer than the API stores", () => {
    expect(signUpErrors({ firstName: "", lastName: "  " })).toEqual({
      firstName: "firstNameRequired",
      lastName: "lastNameRequired",
    });
    expect(signUpErrors({ firstName: "n".repeat(255) })).toEqual({});
    expect(signUpErrors({ lastName: "n".repeat(256) })).toEqual({
      lastName: "nameTooLong",
    });
  });

  it.each(["<b>Ola</b>", "Ola <3", "a > b", ">", "Ola<"])(
    "refuses the name %j",
    (name) => {
      expect(signUpErrors({ firstName: name })).toEqual({
        firstName: "nameHasBrackets",
      });
      expect(signUpErrors({ lastName: name })).toEqual({
        lastName: "nameHasBrackets",
      });
    },
  );

  it.each([
    "O'Brien",
    "Åse-Marie",
    "Jr.",
    "李",
    "Ní Dhomhnaill",
    "D’Arcy & Co",
  ])("accepts the name %j", (name) => {
    expect(signUpErrors({ firstName: name, lastName: name })).toEqual({});
  });
});

describe("sign-in", () => {
  it("accepts any password that is not empty", () => {
    expect(signInErrors({ password: "x" })).toEqual({});
    expect(signInErrors({ password: " " })).toEqual({});
    expect(signInErrors({ password: "x".repeat(200) })).toEqual({});
    expect(signInErrors({ password: "" })).toEqual({
      password: "passwordRequired",
    });
  });
});

describe("the e-mail, in both", () => {
  it.each([
    "",
    " ",
    "ola",
    "ola@",
    "ola@example",
    "ola nordmann@example.test",
    `${"o".repeat(242)}@example.test`,
  ])("refuses %j", (email) => {
    expect(signUpErrors({ email })).toEqual({ email: "emailInvalid" });
    expect(signInErrors({ email })).toEqual({ email: "emailInvalid" });
  });
});
