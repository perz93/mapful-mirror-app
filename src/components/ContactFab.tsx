import { useContext, useState, useEffect } from 'react';
import { PageActiveContext } from '@/hooks/usePageMeta';
import { Phone, Instagram, Facebook, MessageCircle, X, MessageSquare, Mail } from 'lucide-react';
import { emailProviderLabel, mailtoHref } from '@/lib/emailProvider';
import { cn } from '@/lib/utils';
import { webLink, openInApp, openGmail, type SocialPlatform } from '@/lib/contactLinks';
import TikTokIcon from '@/components/icons/TikTokIcon';

interface ContactFabProps {
  contactPhone?: string | null;
  contactWhatsapp?: string | null;
  contactInstagram?: string | null;
  contactFacebook?: string | null;
  contactTiktok?: string | null;
  contactTwitter?: string | null;
  contactEmail?: string | null;
  /** Objet du mail pré-rempli */
  emailSubject?: string;
  /** « pill » : bouton « Contacter » intégré dans une barre (page détails) au lieu du bouton flottant */
  variant?: 'fab' | 'pill';
  label?: string;
  closeLabel?: string;
}

interface ContactItem {
  icon: React.ReactNode;
  href: string;
  /** Réseau social : ouvert dans son application quand c'est possible */
  app?: { platform: SocialPlatform; value: string };
  /** Adresse e-mail : ouverte dans Gmail */
  email?: string;
  bgColor: string;
  label: string;
}

const ContactFab = ({
  contactPhone,
  contactWhatsapp,
  contactInstagram,
  contactFacebook,
  contactTiktok,
  contactTwitter,
  contactEmail,
  emailSubject,
  variant = 'fab',
  label = 'Contacter',
  closeLabel = 'Fermer',
}: ContactFabProps) => {
  const active = useContext(PageActiveContext);
  const [isOpen, setIsOpen] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);

  // Contacts ouverts : le bouton « carte » flottant se cache (il se mélangeait aux contacts)
  useEffect(() => {
    if (!active) return;
    document.documentElement.classList.toggle('contact-menu-open', isOpen);
    return () => document.documentElement.classList.remove('contact-menu-open');
  }, [isOpen, active]);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      // Wait one frame so initial closed transform is committed before animating
      const raf = requestAnimationFrame(() => {
        requestAnimationFrame(() => setAnimateIn(true));
      });
      return () => cancelAnimationFrame(raf);
    } else {
      setAnimateIn(false);
      const timeout = setTimeout(() => setShouldRender(false), 600);
      return () => clearTimeout(timeout);
    }
  }, [isOpen]);

  // Build contact items array
  const contacts: ContactItem[] = [];
  
  if (contactPhone) {
    contacts.push({
      icon: <Phone className="w-5 h-5 text-white" />,
      href: `tel:${contactPhone}`,
      bgColor: 'bg-ink',
      label: 'Téléphone'
    });
  }
  
  if (contactWhatsapp) {
    contacts.push({
      icon: <MessageCircle className="w-5 h-5 text-white" />,
      href: webLink('whatsapp', contactWhatsapp),
      app: { platform: 'whatsapp', value: contactWhatsapp },
      bgColor: 'bg-ink',
      label: 'WhatsApp'
    });
  }
  
  if (contactInstagram) {
    contacts.push({
      icon: <Instagram className="w-5 h-5 text-white" />,
      href: webLink('instagram', contactInstagram),
      app: { platform: 'instagram', value: contactInstagram },
      bgColor: 'bg-ink',
      label: 'Instagram'
    });
  }

  if (contactFacebook) {
    contacts.push({
      icon: <Facebook className="w-5 h-5 text-white" />,
      href: webLink('facebook', contactFacebook),
      app: { platform: 'facebook', value: contactFacebook },
      bgColor: 'bg-ink',
      label: 'Facebook'
    });
  }

  if (contactTiktok) {
    contacts.push({
      icon: <TikTokIcon className="w-5 h-5 text-white" />,
      href: webLink('tiktok', contactTiktok),
      app: { platform: 'tiktok', value: contactTiktok },
      bgColor: 'bg-ink',
      label: 'TikTok'
    });
  }

  if (contactTwitter) {
    contacts.push({
      icon: <span className="text-white font-bold text-base">𝕏</span>,
      href: webLink('twitter', contactTwitter),
      app: { platform: 'twitter', value: contactTwitter },
      bgColor: 'bg-ink',
      label: 'X'
    });
  }

  if (contactEmail) {
    contacts.push({
      icon: <Mail className="w-5 h-5 text-white" />,
      href: mailtoHref(contactEmail, emailSubject),
      email: contactEmail,
      bgColor: 'bg-ink',
      label: emailProviderLabel(contactEmail)
    });
  }

  const hasContacts = contacts.length > 0;

  // Colonne verticale au-dessus du bouton principal, alignée sur son axe
  // (bouton 56 px, contacts 48 px → décalage de 4 px pour centrer)
  const getPosition = (index: number) =>
    variant === 'pill'
      ? { x: -6, y: -(70 + index * 58) } // aligné sur le bord droit du bouton « Contacter »
      : { x: -4, y: -(72 + index * 60) };

  if (!hasContacts) {
    return null;
  }

  return (
    <div className={variant === 'pill' ? 'relative' : 'fixed bottom-24 right-6 z-50'}>
      {/* Contacts empilés verticalement */}
      {shouldRender && contacts.map((contact, index) => {
        const position = getPosition(index);
        const openDelay = index * 0.06;
        const closeDelay = (contacts.length - index - 1) * 0.04;

        return (
          <a
            key={index}
            href={contact.href}
            // tel: et mailto: s'ouvrent sur place (un nouvel onglet laisserait une page blanche)
            target={contact.href.startsWith('http') ? '_blank' : undefined}
            rel="noopener noreferrer"
            onClick={(e) => {
              e.stopPropagation();
              if (contact.app && openInApp(contact.app.platform, contact.app.value)) e.preventDefault();
              else if (contact.email && openGmail(contact.email, emailSubject)) e.preventDefault();
              setIsOpen(false);
            }}
            className={cn(
"absolute w-12 h-12 rounded-full flex items-center justify-center shadow-lg z-10",
              contact.bgColor
            )}
            style={{
              transform: animateIn
                ? `translate(${position.x}px, ${position.y}px) scale(1)`
                : `translate(${position.x}px, -24px) scale(0.6)`,
              opacity: animateIn ? 1 : 0,
              pointerEvents: animateIn ? 'auto' : 'none',
              transition: `transform 0.4s cubic-bezier(0.16, 1, 0.3, 1) ${animateIn ? openDelay : closeDelay}s, opacity 0.25s ease ${animateIn ? openDelay : closeDelay}s`,
              bottom: 0,
              right: 0
            }}
            title={contact.label}
            aria-label={contact.label}
          >
            {contact.icon}
            {/* Libellé à gauche de l'icône */}
            <span className="pointer-events-none absolute right-full mr-3 whitespace-nowrap rounded-full bg-white px-3 py-1.5 text-xs font-medium text-ink shadow-lg">
              {contact.label}
            </span>
          </a>
        );
      })}

      {/* Main FAB button */}
      {variant === 'pill' ? (
        <button
          onClick={() => {
            if ('vibrate' in navigator) navigator.vibrate(10);
            setIsOpen(!isOpen);
          }}
          aria-expanded={isOpen}
          className={cn(
            'inline-flex h-12 items-center gap-2 rounded-full px-5 text-[15px] font-medium transition-colors duration-300 active:scale-[0.97]',
            isOpen ? 'bg-parchment text-ink' : 'bg-lime text-ink hover:bg-lime-deep'
          )}
        >
          {isOpen ? <X className="h-4 w-4" strokeWidth={2} /> : <MessageSquare className="h-4 w-4" strokeWidth={1.75} />}
          {isOpen ? closeLabel : label}
        </button>
      ) : (
      <button
        onClick={() => {
          // Haptic feedback on mobile
          if ('vibrate' in navigator) {
            navigator.vibrate(10);
          }
          setIsOpen(!isOpen);
        }}
        className={cn(
"w-14 h-14 rounded-full flex items-center justify-center shadow-xl transition-all duration-300",
          isOpen 
            ? "bg-ink rotate-180" 
            : "bg-primary hover:bg-primary/90"
        )}
        style={{
          animation: 'pulse-subtle 2s ease-in-out infinite'
        }}
      >
        {isOpen ? (
          <X className="w-6 h-6 text-parchment transition-transform duration-300" strokeWidth={1.75} />
        ) : (
          <MessageSquare className="w-6 h-6 text-ink transition-transform duration-300" strokeWidth={1.75} />
        )}
      </button>
      )}

      {/* Backdrop when open */}
      {shouldRender && (
        <div 
          className={cn(
"fixed inset-0 bg-ink/30 backdrop-blur-sm -z-10 transition-opacity duration-300",
            isOpen ? "opacity-100" : "opacity-0"
          )}
          onClick={() => setIsOpen(false)}
        />
      )}

      <style>{`
        @keyframes pulse-subtle {
          0%, 100% {
            box-shadow: 0 4px 15px rgba(0, 0, 0, 0.2);
          }
          50% {
            box-shadow: 0 4px 25px rgba(0, 0, 0, 0.35);
          }
        }
      `}</style>
    </div>
  );
};

export default ContactFab;
