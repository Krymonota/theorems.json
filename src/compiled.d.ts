declare module "index-validator" {
  interface SchemaCheck {
    (value: unknown): boolean;
    errors?: { instancePath: string; message: string; params: Record<string, string> }[] | null;
  }
  const check: SchemaCheck;
  export default check;
}

declare const PACKAGE_VERSION: string;
