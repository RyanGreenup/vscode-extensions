// The Standard Schema interface, copied from https://standardschema.dev as
// its authors intend, so this package needs no runtime dependency. zod (v4,
// including zod/mini), valibot and arktype schemas all implement it.

/** A schema that any Standard Schema library can provide. */
export interface StandardSchemaV1<Input = unknown, Output = Input> {
  readonly "~standard": StandardSchemaV1.Props<Input, Output>;
}

// oxlint-disable-next-line typescript/no-namespace
export declare namespace StandardSchemaV1 {
  /** The properties every schema carries under "~standard". */
  export interface Props<Input = unknown, Output = Input> {
    readonly version: 1;
    readonly vendor: string;
    readonly validate: (
      value: unknown,
    ) => Promise<Result<Output>> | Result<Output>;
    readonly types?: Types<Input, Output> | undefined;
  }

  /** The outcome of a validation. */
  export type Result<Output> = FailureResult | SuccessResult<Output>;

  /** A value that passed validation. */
  export interface SuccessResult<Output> {
    readonly value: Output;
    readonly issues?: undefined;
  }

  /** A value that failed validation. */
  export interface FailureResult {
    readonly issues: readonly Issue[];
  }

  /** One reason a value failed. */
  export interface Issue {
    readonly message: string;
    readonly path?: readonly (PathSegment | PropertyKey)[] | undefined;
  }

  /** A step in the path to the failing value. */
  export interface PathSegment {
    readonly key: PropertyKey;
  }

  /** Carries the input and output types for inference only. */
  export interface Types<Input = unknown, Output = Input> {
    readonly input: Input;
    readonly output: Output;
  }

  /** The type a schema accepts. */
  export type InferInput<Schema extends StandardSchemaV1> = NonNullable<
    Schema["~standard"]["types"]
  >["input"];

  /** The type a schema produces. */
  export type InferOutput<Schema extends StandardSchemaV1> = NonNullable<
    Schema["~standard"]["types"]
  >["output"];
}
