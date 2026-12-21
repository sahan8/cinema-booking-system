// Shows the movie poster, or a coloured card with the title when there is none
function hue(text) {
  let total = 0;
  for (const ch of text) total = (total * 31 + ch.charCodeAt(0)) % 360;
  return total;
}

export default function Poster({ movie, size = 'normal' }) {
  if (movie.posterUrl) {
    return <img className={`poster poster-${size}`} src={movie.posterUrl} alt={`${movie.title} poster`} />;
  }
  const h = hue(movie.title);
  return (
    <div
      className={`poster poster-${size} poster-placeholder`}
      style={{ background: `linear-gradient(160deg, hsl(${h} 55% 35%), hsl(${(h + 40) % 360} 60% 15%))` }}
      role="img"
      aria-label={`${movie.title} poster`}
    >
      <span>{movie.title}</span>
    </div>
  );
}
