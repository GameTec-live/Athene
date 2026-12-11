import * as v from "valibot";

const MAX_REPOSITORY_ID = 2_147_483_647;

const decimalRepositoryIdSchema = v.pipe(
    v.string(),
    v.minLength(1),
    v.check((value) =>
        [...value].every((digit) => digit >= "0" && digit <= "9"),
    ),
    v.transform(Number),
);

export const repositoryIdSchema = v.pipe(
    v.union([v.number(), decimalRepositoryIdSchema]),
    v.safeInteger(),
    v.minValue(1),
    v.maxValue(MAX_REPOSITORY_ID),
);
