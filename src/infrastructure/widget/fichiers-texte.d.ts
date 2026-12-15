// esbuild inclut ces fichiers comme des chaînes
declare module "*.html" {
  const contenu: string;
  export default contenu;
}
declare module "*.css" {
  const contenu: string;
  export default contenu;
}
