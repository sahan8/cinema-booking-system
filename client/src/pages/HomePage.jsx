import { useState } from 'react';
import { Link } from 'react-router-dom';
import Poster from '../components/Poster';
import { ErrorMessage, Loading } from '../components/Status';
import { useFetch } from '../hooks/useFetch';
import { formatDuration } from '../utils/format';

export default function HomePage() {
  const [genre, setGenre] = useState('');
  // The full list is loaded once to build the genre buttons;
  // filtering is done by the API (?genre=)
  const all = useFetch('/movies');
  const filtered = useFetch(genre ? `/movies?genre=${encodeURIComponent(genre)}` : '/movies');

  const genres = [...new Set((all.data?.movies || []).flatMap((m) => m.genres))].sort();
  const movies = filtered.data?.movies;

  return (
    <section>
      <h1>Now showing</h1>

      {genres.length > 0 && (
        <div className="chips" role="group" aria-label="Filter by genre">
          <button type="button" className={`chip ${genre === '' ? 'chip-on' : ''}`} aria-pressed={genre === ''} onClick={() => setGenre('')}>
            All
          </button>
          {genres.map((g) => (
            <button type="button" key={g} className={`chip ${genre === g ? 'chip-on' : ''}`} aria-pressed={genre === g} onClick={() => setGenre(g)}>
              {g}
            </button>
          ))}
        </div>
      )}

      {filtered.error && <ErrorMessage message={filtered.error} />}
      {filtered.loading && !movies && <Loading text="Loading movies..." />}
      {movies && movies.length === 0 && <p className="muted">No movies to show right now.</p>}

      {movies && movies.length > 0 && (
        <ul className="movie-grid">
          {movies.map((movie) => (
            <li key={movie._id}>
              <Link to={`/movies/${movie._id}`} className="movie-card">
                <Poster movie={movie} />
                <h2>{movie.title}</h2>
                <p className="muted small">{movie.genres.join(' · ')} · {formatDuration(movie.durationMins)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
