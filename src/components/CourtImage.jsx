import fallback from './court-image-placeholder.svg';

const courtPhotos = {
  S01: '/court-images/S01-new.png',
  S02: '/court-images/S02-new.png',
  S03: '/court-images/S03-new.png',
  S04: '/court-images/S04-new.png',
};

export function CourtImage({ src, alt, code }) {
  const photo = courtPhotos[code];
  const api = new URL(import.meta.env.VITE_API_URL || '/api', window.location.origin);
  let image = src;
  if (api.protocol === 'https:' && src?.startsWith('http://' + api.host + '/storage/courts/')) {
    image = 'https:' + src.slice(5);
  }
  return (
    <img
      key={JSON.stringify([image, code])}
      src={photo || image || fallback}
      alt={alt}
      onError={({ currentTarget }) => {
        const failed = currentTarget.getAttribute('src');
        if (failed !== fallback) {
          currentTarget.src = failed === photo && image && image !== photo ? image : fallback;
        }
      }}
    />
  );
}
