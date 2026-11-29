import type { Contact } from '../../types';
import { Avatar } from '../Avatar';
import { IconButton } from '../Button';

export interface ChatHeaderProps {
  /** Omit name/initial for an unknown sender. */
  contact: Partial<Contact> & { name: string };
  onBack?: () => void;
}

export function ChatHeader({ contact, onBack }: ChatHeaderProps) {
  return (
    <header className="gf-chat-header">
      <IconButton label="Πίσω" icon="back" iconSize={26} onClick={onBack} />
      <Avatar initial={contact.initial} src={contact.avatarUrl} size={48} />
      <div className="gf-chat-header__text">
        <h1 className="gf-chat-header__name">{contact.name}</h1>
        {contact.modes && <p className="gf-chat-header__sub">{contact.modes}</p>}
      </div>
    </header>
  );
}
