/**
 * Version allégée d'une image stockée sur Supabase (redimensionnée côté
 * serveur, WebP sur iPhone). Les affiches d'origine peuvent peser plusieurs
 * Mo : les afficher en entier ralentit l'ouverture et le retour arrière.
 * Les autres adresses (Unsplash, icônes locales…) restent inchangées.
 */
export const sizedImage = (url: string, width: number): string => {
  if (!url.includes('/storage/v1/object/public/')) return url;
  const [base] = url.split('?');
  return `${base.replace('/storage/v1/object/public/', '/storage/v1/render/image/public/')}?width=${width}&quality=70&resize=contain`;
};
