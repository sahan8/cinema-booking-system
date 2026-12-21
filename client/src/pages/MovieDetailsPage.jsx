import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Poster from '../components/Poster';
import { ErrorMessage, Loading } from '../components/Status';
import { useFetch } from '../hooks/useFetch';
import { formatDuration, formatPrice, formatTime, groupByDay } from '../utils/format';

export default function MovieDetailsPage() {
  const { id } = useParams();
  const movieReq = useFetch(`/movies/${id}`);
  const showtimesReq = useFetch(`/showtimes?movieId=${id}`);
  const [chosenDay, setChosenDay] = useState(null);

  if (movieReq.error) {
    return (
      <section>
        <ErrorMessage message={movieReq.error} />
        <p><Link to="/">Back to movies</Link></p>
      </section>
    );
  }
  if (!movieReq.data) return <Loading />;

  const { movie } = movieReq.data;
  const days = groupByDay(showtimesReq.data?.showtimes || []);
  const day = days.find((d) => d.key === chosenDay) || days[0];

  return (
    <section>
      <Link to="/" className="muted small">← All movies</Link>

      <div className="movie-hero">
        <Poster movie={movie} size="large" />
        <div>
          <h1>{movie.title}</h1>
          <p className="muted">{movie.genres.join(' · ')} · {formatDuration(movie.durationMins)}</p>
          {movie.description && <p>{movie.description}</p>}
        </div>
      </div>

      <h2>Showtimes</h2>
      {showtimesReq.error && <ErrorMessage message={showtimesReq.error} />}
      {showtimesReq.loading && <Loading text="Loading showtimes..." />}
      {showtimesReq.data && days.length === 0 && <p className="muted">No upcoming showtimes for this movie.</p>}

      {day && (
        <>
          <div className="chips" role="tablist" aria-label="Choose a day">
            {days.map((d) => (
              <button
                type="button"
                role="tab"
                key={d.key}
                aria-selected={d.key === day.key}
                className={`chip ${d.key === day.key ? 'chip-on' : ''}`}
                onClick={() => setChosenDay(d.key)}
              >
                {d.label}
              </button>
            ))}
          </div>

          <ul className="showtime-list" role="tabpanel">
            {day.showtimes.map((s) => (
              <li key={s._id}>
                <Link to={`/showtimes/${s._id}`} className="showtime">
                  <strong>{formatTime(s.startTime)}</strong>
                  <span className="muted">{s.hall.name}</span>
                  <span>{formatPrice(s.price)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
