// Identificador público del cliente OAuth web de Buen Origen. Vite y Docker permiten sustituirlo por entorno.
export const googleClientId =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ??
  '556406561417-egha5fn9pr7rfkrf15v052bpsd0a32m6.apps.googleusercontent.com';
