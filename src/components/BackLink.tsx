import { forwardRef } from 'react';
import { Link, useNavigate, type LinkProps } from 'react-router-dom';

/**
 * Bouton retour : se comporte comme le glissement depuis le bord (retour dans
 * l'historique), donc la page précédente réapparaît telle qu'on l'avait
 * laissée, sans animation ni retour en haut. Si on est arrivé directement sur
 * la page (lien partagé), on va vers `to`.
 */
const BackLink = forwardRef<HTMLAnchorElement, LinkProps>(({ onClick, ...props }, ref) => {
  const navigate = useNavigate();
  return (
    <Link
      ref={ref}
      {...props}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented) return;
        if ((window.history.state?.idx ?? 0) > 0) {
          e.preventDefault();
          navigate(-1);
        }
      }}
    />
  );
});
BackLink.displayName = 'BackLink';

export default BackLink;
