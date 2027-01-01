import { forwardRef } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { useBackNavigation } from '@/hooks/useBackNavigation';

const BackLink = forwardRef<HTMLAnchorElement, LinkProps>(({ onClick, ...props }, ref) => {
  const back = useBackNavigation({ fallback: props.to });
  return (
    <Link
      ref={ref}
      {...props}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        back();
      }}
    />
  );
});
BackLink.displayName = 'BackLink';

export default BackLink;
