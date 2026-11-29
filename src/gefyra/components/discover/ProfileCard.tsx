import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { cx } from '../../lib/utils';
import type { Profile, SwipeDecision } from '../../types';
import { Icon } from '../Icon';
import { Photo } from '../Photo';

const SWIPE_THRESHOLD = 110;

export interface ProfileCardProps {
  profile: Profile;
  /** Set by the parent to animate the card out after a decision. */
  exiting?: SwipeDecision | null;
  /** Called when a drag passes the threshold. Buttons are the accessible alternative. */
  onSwipe?: (decision: SwipeDecision) => void;
  /** Only the top card is draggable. */
  interactive?: boolean;
  /** Άνοιγμα του πλήρους προφίλ (πάτημα στο όνομα: δουλεύει και με πληκτρολόγιο/screen reader). */
  onOpen?: () => void;
}

export function ProfileCard({ profile, exiting = null, onSwipe, interactive = true, onOpen }: ProfileCardProps) {
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startX = useRef<number | null>(null);

  function onPointerDown(e: PointerEvent<HTMLElement>) {
    if (!interactive || exiting) return;
    startX.current = e.clientX;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent<HTMLElement>) {
    if (startX.current === null) return;
    setDx(e.clientX - startX.current);
  }

  function onPointerEnd() {
    if (startX.current === null) return;
    startX.current = null;
    setDragging(false);
    if (dx > SWIPE_THRESHOLD) onSwipe?.('like');
    else if (dx < -SWIPE_THRESHOLD) onSwipe?.('pass');
    else setDx(0);
  }

  let transform = `translateX(${dx}px) rotate(${dx / 20}deg)`;
  if (exiting === 'like') transform = 'translateX(140%) rotate(18deg)';
  if (exiting === 'pass') transform = 'translateX(-140%) rotate(-18deg)';
  if (exiting === 'hello') transform = 'translateY(-120%)';

  const likeOpacity = exiting === 'like' ? 1 : Math.min(Math.max(dx / SWIPE_THRESHOLD, 0), 1);
  const passOpacity = exiting === 'pass' ? 1 : Math.min(Math.max(-dx / SWIPE_THRESHOLD, 0), 1);
  const photoCount = Math.max(profile.photos.length, profile.photoCount ?? 1);

  return (
    <article
      className={cx('gf-profile', dragging && 'gf-profile--dragging')}
      style={{ transform }}
      aria-label={`${profile.name}, ${profile.age}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      <div className="gf-profile__media">
        <Photo
          src={profile.photos[0]}
          alt={profile.photoAlt || `Φωτογραφία προφίλ: ${profile.name}`}
          tone="profile"
          people={1}
          personSize={210}
          captionPosition="bottom"
        />
        {photoCount > 1 && (
          <div className="gf-progress" aria-hidden="true">
            {Array.from({ length: photoCount }, (_, i) => (
              <span key={i} data-active={i === 0} />
            ))}
          </div>
        )}
        {profile.photoIsAi && profile.photos.length > 0 && (
          <span className="gf-verified" style={{ top: 'auto', bottom: 12, right: 'auto', left: 12 }}>
            <span>Εικόνα AI · φανταστικό πρόσωπο</span>
          </span>
        )}
        {profile.verified && (
          <span className="gf-verified">
            <Icon name="shieldCheck" size={15} strokeWidth={2.5} />
            <span>Επαληθευμένο προφίλ</span>
          </span>
        )}
        <span className="gf-stamp gf-stamp--like" style={{ '--o': likeOpacity } as CSSProperties} aria-hidden="true">
          Μου αρέσει
        </span>
        <span className="gf-stamp gf-stamp--pass" style={{ '--o': passOpacity } as CSSProperties} aria-hidden="true">
          Πάσο
        </span>
      </div>

      <div className="gf-profile__info">
        <div>
          <h2 className="gf-profile__name">
            {onOpen ? (
              <button
                type="button"
                onClick={onOpen}
                onPointerDown={(e) => e.stopPropagation()}
                style={{ all: 'unset', cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 4 }}
              >
                {profile.name}, {profile.age}
                <span className="gf-sr-only">: δες το προφίλ</span>
              </button>
            ) : (
              <>
                {profile.name}, {profile.age}
              </>
            )}
          </h2>
          <p className="gf-profile__meta">
            {profile.city}
            {profile.distance ? ` · ${profile.distance}` : ''}
          </p>
        </div>
        {profile.quote && (
          <p className="gf-profile__meta">
            <span style={{ fontWeight: 800 }}>{profile.quote.prompt}</span> {profile.quote.text}
          </p>
        )}
        {profile.tags.length > 0 && (
          <ul className="gf-tags" aria-label="Για μένα">
            {profile.tags.map((tag) => (
              <li key={tag.label} className="gf-tag">
                {tag.icon && <Icon name={tag.icon} size={16} />}
                <span>{tag.label}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
