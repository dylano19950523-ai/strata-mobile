// Metro bundles font/image files as assets; give TypeScript a type for them so
// we can import only the specific weights we use (importing from the font
// package index would drag in every weight + italic).
declare module '*.ttf' {
  const asset: number
  export default asset
}
